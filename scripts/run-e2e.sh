#!/usr/bin/env bash
# Start the CI E2E stack, run Cypress, then remove this run's containers/volume.
set -Eeuo pipefail

usage() {
  printf '%s\n' \
    "Usage: $0 [-o] [-t SPEC] [-l LOG_FILE] [-h]" \
    "" \
    "  -o            Open the interactive Cypress interface instead of running headless." \
    "  -t SPEC       Select a spec by basename or repository-relative/absolute path." \
    "                Example: published-data.cy.js" \
    "  -l LOG_FILE   Write combined startup, Cypress, backend and cleanup logs here." \
    "                The file is overwritten; output is also shown in the terminal." \
    "  -h            Show this help." \
    "" \
    "Run npm ci first. Requires Docker Compose v2 with --wait support." \
    "Ports 3000, 4200, 27017 and 8080 must be free." \
    "Export DOI_USERNAME and DOI_PASSWORD for DOI registration tests." \
    "The isolated test database is deleted on exit, including after a failure."
}

open=false
spec_input=""
log_file=""
while getopts ':ot:l:h' option; do
  case "$option" in
    o) open=true ;;
    t) spec_input="$OPTARG" ;;
    l) log_file="$OPTARG" ;;
    h) usage; exit 0 ;;
    :) printf 'Missing argument for -%s\n' "$OPTARG" >&2; exit 2 ;;
    \?) printf 'Unknown option: -%s\n' "$OPTARG" >&2; usage >&2; exit 2 ;;
  esac
done
shift $((OPTIND - 1))
if (($#)); then
  printf 'Unexpected argument: %s\n' "$1" >&2
  usage >&2
  exit 2
fi

# Resolve paths before changing directory so -l is relative to the caller.
repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
caller_directory="$PWD"
if [[ -n "$log_file" ]]; then
  [[ "$log_file" = /* ]] || log_file="$caller_directory/$log_file"
  mkdir -p -- "$(dirname -- "$log_file")"
  : > "$log_file"
  exec > >(tee -- "$log_file") 2>&1
  printf 'Logging to %s\n' "$log_file"
fi
cd -- "$repo_root"

for tool in docker npm node curl; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    printf 'Required command is missing: %s\n' "$tool" >&2
    exit 1
  fi
done
docker compose version >/dev/null
docker info >/dev/null
if [[ ! -x node_modules/.bin/cypress ]]; then
  printf 'Cypress dependencies are missing. Run npm ci in %s first.\n' "$repo_root" >&2
  exit 1
fi

spec=""
if [[ -n "$spec_input" ]]; then
  if [[ -f "$caller_directory/$spec_input" ]]; then
    spec="$caller_directory/$spec_input"
  elif [[ -f "$spec_input" ]]; then
    spec="$spec_input"
  else
    matches=()
    while IFS= read -r -d '' candidate; do
      [[ "${candidate##*/}" == "$spec_input" ]] && matches+=("$candidate")
    done < <(find "$repo_root/cypress/e2e" -type f -print0)
    if ((${#matches[@]} != 1)); then
      printf 'Expected one spec matching %s, found %s. Use an explicit file path.\n' \
        "$spec_input" "${#matches[@]}" >&2
      exit 2
    fi
    spec="${matches[0]}"
  fi
  spec="$(cd -- "$(dirname -- "$spec")" && pwd)/$(basename -- "$spec")"
  case "$spec" in
    "$repo_root"/cypress/e2e/*.cy.js|"$repo_root"/cypress/e2e/*.cy.jsx|\
    "$repo_root"/cypress/e2e/*.cy.ts|"$repo_root"/cypress/e2e/*.cy.tsx) ;;
    *) printf 'Not a Cypress E2E spec under cypress/e2e: %s\n' "$spec" >&2; exit 2 ;;
  esac
  spec="${spec#"$repo_root"/}"
fi

# Check availability without stopping any existing services or containers.
node <<'NODE'
const net = require("node:net");
(async () => {
  for (const port of [3000, 4200, 27017, 8080]) {
    await new Promise((resolve, reject) => {
      const server = net.createServer();
      server.once("error", () => reject(new Error(
        `Port ${port} is unavailable. Stop the service using it before running E2E tests.`,
      )));
      server.listen(port, "0.0.0.0", () => server.close(resolve));
    });
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
NODE

if [[ -z "${DOI_USERNAME:-}" || -z "${DOI_PASSWORD:-}" ]]; then
  printf 'WARNING: DOI test credentials are missing; external DOI registration tests may fail.\n'
fi

# A unique project prevents cleanup from touching an existing Compose stack.
project="scicat-e2e-$(id -u)-$$"
compose=(docker compose --project-directory "$repo_root" -p "$project"
  -f "$repo_root/CI/e2e/docker-compose.e2e.yaml")
stack_started=false
log_pid=""
cleanup() {
  result=$?
  trap - EXIT INT TERM
  set +e
  if [[ -n "$log_pid" ]]; then
    kill "$log_pid" 2>/dev/null
    wait "$log_pid" 2>/dev/null
  fi
  if [[ "$stack_started" == true ]]; then
    if ((result != 0)); then
      printf '\nE2E failed or was interrupted (exit %s). Container log tail:\n' "$result"
      "${compose[@]}" logs --no-color --tail=100
    fi
    printf '\nRemoving isolated E2E stack %s and its test database...\n' "$project"
    "${compose[@]}" down --volumes --remove-orphans
    cleanup_result=$?
    if ((cleanup_result != 0)); then
      printf 'Cleanup failed. Retry: docker compose -p %s -f CI/e2e/docker-compose.e2e.yaml --project-directory %q down -v\n' \
        "$project" "$repo_root" >&2
      ((result != 0)) || result=$cleanup_result
    fi
  fi
  exit "$result"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

printf 'Starting E2E stack %s...\n' "$project"
"${compose[@]}" pull backend mongodb reverse-proxy
stack_started=true
"${compose[@]}" up -d --build --wait --wait-timeout 300
"${compose[@]}" logs --no-color --follow &
log_pid=$!

# Compose checks backend/MongoDB health; frontend has no healthcheck, so poll it too.
wait_for_url() {
  local url="$1"
  local deadline=$((SECONDS + 120))
  until curl --fail --silent --max-time 5 "$url" >/dev/null; do
    if ((SECONDS >= deadline)); then
      printf 'Timed out waiting for %s\n' "$url" >&2
      return 1
    fi
    sleep 2
  done
}
wait_for_url http://localhost:3000/api/v3/health
wait_for_url http://localhost:4200

if [[ "$open" == true ]]; then
  args=(npm run cypress:open -- --e2e)
  # Cypress open has no --spec option; limit discovery with specPattern instead.
  [[ -z "$spec" ]] || args+=(--config "specPattern=$spec")
else
  args=(npm run cypress:run --)
  [[ -z "$spec" ]] || args+=(--spec "$spec")
fi
printf '\nLaunching Cypress%s...\n' "${spec:+ for $spec}"
"${args[@]}"

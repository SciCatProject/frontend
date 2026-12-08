# Run frontend E2E tests locally

From the repository root, install frontend dependencies with `npm ci`, then run:

```bash
# Run all specs headlessly (Cypress defaults to Electron).
./scripts/run-e2e.sh

# Run a single spec; basenames must be unique under cypress/e2e.
./scripts/run-e2e.sh -t published-data.cy.js

# Open Cypress with a single spec available.
./scripts/run-e2e.sh -o -t published-data.cy.js

# Capture startup, Cypress, container and cleanup output while displaying it.
./scripts/run-e2e.sh -t published-data.cy.js -l /tmp/scicat-e2e.log
```

Options can be combined in any order. `-t` also accepts an explicit spec path,
for example `cypress/e2e/published-data/published-data.cy.js`. Log paths are
relative to the directory you invoke the script from; existing logs are
overwritten. Logs may contain application data, so review them before sharing.

## Requirements

- Docker with Compose v2 supporting `up --wait` and `--wait-timeout`.
- Node.js/npm, curl, and installed frontend dependencies.
- Free ports **3000**, **4200**, **27017**, and **8080**. Stop your development
  frontend/backend and local MongoDB container first. The script does not stop
  existing services automatically.
- A graphical desktop for `-o` and Cypress's usual Linux system dependencies.
- Export `DOI_USERNAME` and `DOI_PASSWORD` with **test-service** credentials for
  tests that perform external DOI registration. The script warns if absent.

The script uses `CI/e2e/docker-compose.e2e.yaml` directly, pulls its backend and
infrastructure images, builds the frontend, waits for readiness, and launches
Cypress. It does not overwrite your root `docker-compose.yaml` or backend `.env`.
The backend image uses `latest`, so its version can change between runs.

Each invocation has a unique Compose project and test database volume. On normal
exit, test failure, or Ctrl+C, the script removes its own containers and volume.
It preserves Cypress's exit status, or returns a failure if startup/cleanup fails.
It does not restart development services that you stopped manually. Force-killing
the script or shutting down the machine can prevent cleanup; use the project name
printed at startup to identify any remaining containers.

Run the complete published-data spec rather than an individual test within it:
several tests depend on records created by earlier tests in that spec.

# Plan: independent legacy and configurable published-data actions

## Scope and acceptance criteria

- Move published-data configurable actions out of the Publication Status card
  into a right-aligned, page-local action row below breadcrumbs and above the
  page content, matching the datasets list's placement.
- Do not introduce view-mode toggles or an empty placeholder for them.
- Restore the original Publish, Register and Amend buttons in the Publication
  Status card, retaining their previous login/status rules and registration
  confirmation.
- Integrate the existing optional `publishedDataLegacyActionsEnabled` setting
  from PR #2703, including its schema, documentation and tests. It controls only
  the legacy buttons and their container.
- Keep `publishedDataActionsEnabled` and `publishedDataActions` exclusively
  responsible for configurable actions. Neither flag implicitly changes the other.
- Support legacy only, configurable only, both, and neither. Both enabled is a
  supported intentional configuration, even if an operator configures duplicate
  publication transitions.
- Keep record information and existing editing/copy/metadata utilities unchanged.
- Test legacy controls and configurable controls in separate Cypress specs, plus
  a small coexistence matrix. Preserve real-backend integration coverage.

## Implementation progress

Implementation is on `published-data-actions-integration` in small commits:

- Integrated #2703 feature/test commits, including the renamed admin test and
  fresh-store HTTP round trip; restored legacy component handlers.
- Moved configurable actions into a right-aligned page-local row below
  breadcrumbs, without view-mode toggles or shared layout changes.
- Adopted independent defaults: legacy enabled, configurable disabled. Updated
  built-in configurable definitions to match legacy login/status visibility.
- Added separate legacy-only, configurable-only, coexistence and real-backend
  rejection Cypress specs. Corrected the Publish icon/text selector and extended
  admin round trips to both flag values and an explicit empty action list.
- Validation: 285 focused unit/integration tests passed; the full unit suite
  passed 2,058 tests with 16 skipped. Separate Chrome runs passed all 47 targeted
  Cypress cases: 24 legacy, 14 configurable, 7 coexistence and 2 real-backend
  invalid-metadata rejection tests. The final Docker frontend build and healthy
  stack startup passed. Formatting passed; targeted lint had no errors (13
  existing warnings).
- Validation limitations: the unrelated full Cypress suite has not been completed.
  A multi-spec Chrome 158 run hit Cypress's `* is not a valid URL` runner error;
  the targeted suites passed when launched separately. External DOI registration
  was not tested because test-service credentials are unavailable. Existing
  `published-data.cy.js` retains its historical inter-test dependencies; new
  backend validation scenarios are isolated and clean up their own records.
- Browser runs found and fixed test-fixture issues: the responsive header hides
  its desktop user menu; legacy Register/Amend refetches need updated GET stubs;
  CI requires the archive-manager account for record deletion.
- E2E infrastructure correction: the current backend image lacks curl, so the
  backend healthcheck now uses Node's built-in HTTP client.
- PR updates, pushing and closing superseded PRs remain manual follow-up.

The upstream inspection below records the starting point before integration.

## 1. Reuse PR #2703 selectively

### Refreshed upstream snapshot

Inspected against `new-publisheddata-actions-pr` at `2e663ae8c`:

- PR #2703 is open. Its latest inspected remote head is
  `629e56e35cc36a097e3caddabae620c175d56403`; its base revision is
  `35ac7861cd5834318a4627d02db07d39a6bb1fd2`.
- This branch still has configurable actions but no legacy buttons or component
  handlers. The original NgRx workflow actions/effects still exist.
- A fresh non-working-tree merge preview still reports one textual conflict, in
  `publisheddata-details.component.html`. The incoming diff now spans 63 files
  because the remote branch also includes newer master commits. A clean textual
  merge elsewhere does not establish semantic compatibility.
- Since the previous snapshot (`675eb775f`), the PR has added the renamed admin
  component test and the HTTP round-trip integration test: two changed files,
  129 insertions and one deletion. These fixes are now remote, not local-only.
- Sourcery's sole inline concern, "Reload test never reloads saved config", now
  explicitly reports it addressed in `629e56e35`. Preserve the fix rather than
  reimplementing it or treating it as outstanding.
- At inspection, build, lint, unit tests and Sourcery checks passed for the new
  head; E2E was still running. This is a snapshot, not evidence that the combined
  implementation or the latest upstream E2E run has passed. Recheck before merging.

### Work already implemented upstream

- Optional legacy flag in the config interface, shipped default `true`, and
  General Settings admin boolean schema/control.
- Status-card legacy visibility gate, preserving omitted/true behavior and
  hiding the entire container for false. Original handlers remain on that branch.
- Config-loading coverage for omitted/true/false from backend and local sources;
  legacy component visibility/handler coverage and operator documentation.
- Renamed admin component test that accurately states it checks dispatch and
  initialization, without claiming backend persistence.
- `published-data-workflow-config.integration.spec.ts`: real component, NgRx
  store/effects/reducer and SDK HTTP client; checks the PUT, discards the store
  and editor, then GETs the mocked saved config into fresh instances and verifies
  false survives. Persistence is modeled at the HTTP boundary, not tested against
  a real backend/database. It also clears leftover MockStore selector overrides.
- A 24-case Cypress legacy-button spec with mocked config/records, real app
  bootstrap/login, existing POST handlers, confirmation/cancellation and
  authenticated headers. It neither creates publication records nor contacts DOI
  services; it is not a replacement for real publication transition integration.
- E2E MongoDB volume/healthcheck/port/image changes.

### Integration approach

**Recommendation:** integrate the feature commits rather than blindly merging
its complete branch:

1. Reuse/adapt `1ced32b67` (flag, schema, documentation and tests).
2. Reuse/adapt `f375496ac` (legacy Cypress coverage and E2E MongoDB changes).
3. Include `88dcccd03` (renamed admin test and HTTP round-trip test), now reachable
   from the remote PR head. Do not drop these files while resolving conflicts.
4. Resolve the template conflict by retaining _both_ independent control sets,
   moving only configurable rendering to the page-local action row.
5. Explicitly restore `onPublishClick`, `onRegisterClick`, and `onAmendClick`, and
   their action imports. The upstream feature commit assumes these handlers
   already exist; resolving the template alone is insufficient on this branch.
6. Preserve this branch's configured-action error formatter, confirmation flow,
   DOI/base-URL handling and dataset-details wiring fix. Review automatically
   merged Cypress/schema/config files for mixed legacy/configurable assumptions.
7. Review the MongoDB changes independently: volume target `/data/db`, `mongo:8.0`,
   explicit ping exit status and localhost-only binding. Verify compatibility
   with the selected backend image and a fresh isolated database.
8. After validation, update PR #2659 with the combined scope and explain that it
   supersedes #2703. Close #2703 only after its work has been retained and verified.

A full merge is technically possible, but should follow an intentional update
from master and review of its unrelated incoming changes. Do not mix that update
silently into the feature work. Recheck both PR heads before implementation.

## 2. Establish independent configuration semantics

### Adopted defaults

Prefer the legacy UI for installations with no publication-action configuration:

- `publishedDataLegacyActionsEnabled`: omitted means `true`.
- `publishedDataActionsEnabled`: omitted means `false`.
- Preserve explicitly supplied flags, custom action lists, and empty arrays.
- Keep `buildDefaultPublishedDataActions()` as the built-in replacement action
  list when the list is absent; the configurable-action flag still decides
  whether it is rendered. Do not synthesize defaults over an explicit `[]`.
- Ship the asset defaults with legacy enabled and configurable actions disabled.
  Built-in replacement definitions may remain available without being displayed.

This changes the current branch's missing configurable-enable flag from `true`
to `false`. Legacy buttons now provide the upgrade compatibility that previously
required automatically enabled configurable defaults. Existing deployments
explicitly enabling configurable actions must explicitly disable legacy buttons
if they want replacement mode. Document this migration and duplicate-control
possibility rather than coupling the flags.

| Legacy flag | Configurable flag | Result                             |
| ----------- | ----------------- | ---------------------------------- |
| true        | false             | Legacy buttons in status card only |
| false       | true              | Configured toolbar actions only    |
| true        | true              | Both control sets                  |
| false       | false             | Neither control set                |

An empty action list produces no toolbar actions even when enabled. Omitted
flags use the adopted defaults above. False must never be replaced with a
schema or configuration-loading default.

Retain #2703's existing General Settings legacy flag control; expose both flags
and the action list with descriptions of legacy mode, replacement mode and
coexistence. Extend its existing editor HTTP round-trip test to cover the
independent configurable flag, both legacy values and an explicit empty action
list. Keep explicit-false preservation checks; do not describe mocked HTTP
persistence as a real backend/database test.

The legacy flag's default and scope are unchanged from #2703. Changing the
configurable flag's omitted default, coexistence behavior and the action-row
placement are new combined-PR work, not features already delivered by #2703.

## 3. Match the datasets page's action placement

The datasets list renders its action row inside the routed dashboard, below the
shared breadcrumbs and above its main content. Follow that placement for published
data rather than placing actions beside breadcrumbs.

```text
Application header
Breadcrumbs
                               Configurable actions
Publication Status / remaining page content
  Legacy Publish / Register / Amend, when enabled
```

Recommended approach:

1. Add a page-local action row at the top of the published-data details template,
   within the valid-record branch and before the existing page content.
2. Right-align `<configurable-actions>` with the page content using a flex
   container, matching the datasets page's visual placement. Do not copy its
   filter-column spacer, view-mode toggles, selection button or dashboard-specific
   component; those serve dataset-list concerns only.
3. Move the existing action context, button styling and completion callback with
   the component so successful actions still refresh the displayed record.
4. Leave `AppMainLayoutComponent`, the breadcrumb component and the application
   header unchanged. No shared toolbar service, portal or outlet is needed.
5. Hide the entire action row when disabled, empty, loading without a current
   record, or showing a missing/inaccessible record. Never expose the previous
   DOI's actions while a new route is loading; avoid an empty toolbar gap.
6. Keep context fresh when changing DOI/user and let normal component destruction
   remove the actions when navigating to the dashboard, edit page or another
   feature. Test these transitions explicitly.
7. On narrow screens, allow buttons to wrap without overlap or horizontal
   overflow. Keep normal keyboard order and accessible action labels.
8. Add a stable `published-data-configurable-actions` selector for the new row.
   Preserve #2703's legacy `data-cy="publishedDataWorkflowActions"` container and
   `publishButton`, `registerButton`, `amendButton` selectors, unless deliberately
   migrating every dependent test. Do not select buttons by icon ligature text.

No duplicate configurable-action instance should remain in the status card, and
no view-mode toggles should be introduced anywhere on the published-data page.

## 4. Restore the legacy workflow independently

- Restore the original status-card buttons using the existing NgRx handlers:
  private -> Publish; public -> Register; registered -> Amend.
- Gate the legacy container with
  `publishedDataLegacyActionsEnabled !== false` and the existing login check.
- Preserve the original registration warning and cancellation behavior.
- Retain the existing NgRx API, loading, completion and error-handling paths; do
  not route legacy clicks through configurable actions or rewrite backend policy.
- Keep configurable requests using their existing configuration-driven path.
  Replacement mode must be achievable using configuration alone.
- UI flags are not authorization controls; backend permissions remain authoritative.

## 5. Separate the tests

### Unit and integration tests

- Configuration defaults, independent flags, explicit false/empty/custom values,
  schema fields and real admin update/fetch round trips.
- Legacy visibility matrix over private/public/registered/unsupported statuses,
  logged-in/anonymous states and omitted/true/false legacy flag.
- Configurable action-row visibility, bindings, completion refresh, and cleanup;
  verify removal from the status card and no stale actions during navigation.
- Layout tests: action row below breadcrumbs, above content and right-aligned;
  no empty row or view-mode toggles. Shared layout remains unchanged.
- Lifecycle tests: DOI changes, missing record, logout and route departure.
  Include change-detection stability.

### Cypress: legacy-only spec

Start from #2703's existing 24-case
`published-data-workflow-buttons.cy.js`; keep it as the dedicated legacy spec or
rename it consistently. Extend rather than duplicate its coverage.

- Explicitly set `publishedDataActionsEnabled: false` in `visitRecord()` before
  intercepting config. Upstream currently spreads the E2E base config and only
  changes the legacy flag; it does not isolate configurable actions. This matters
  because the current combined branch's E2E config explicitly enables them.
- Retain omitted/true/false legacy setting, logged-in/anonymous states,
  private/public/registered records, unsupported status and unchanged utilities.
- Retain the encoded-DOI POST, bearer-header, one-request and confirmation/cancel
  assertions using the existing stable legacy selectors.
- Extend action stubs to return the next state and serve that state on subsequent
  GETs. Upstream currently replies with the original status, so it checks the click
  path but does not establish successful transition/status-refresh parity.
- Assert the page-local configurable action row is absent. Keep these tests free
  of real record creation and external DOI calls; test integration separately.

### Cypress: configurable-only spec

Add a dedicated configurable-action spec. Explicitly disable legacy buttons and
provide a known action configuration in every case.

- Verify right-aligned placement below breadcrumbs and above content, independent
  enablement, empty list, custom actions and the absence of the legacy container.
- Assert no view-mode toggles are introduced.
- Verify status/user conditions, backend base URL, encoded DOI, authentication,
  successful refresh, registration confirmation/cancellation and request errors.
- Verify invalid metadata returns HTTP 400 and displays an error beginning with
  `Invalid metadata rejected:` followed by property details.
- Verify navigation cleanup, DOI changes and a narrow viewport.
- Correct the current `/^Publish$/` button selector: Material icon ligature text
  is included in the button text. Prefer stable identifiers; do not make exact
  full-button text matches that accidentally include icon text.

### Cypress: independence/coexistence spec

Use a small four-combination matrix for the two flags. Enabling or disabling one
must not alter the other. When both are enabled, scope each click to its container
and assert only one request is sent. Cover explicitly empty configurable actions.

### Deterministic fixtures versus real integration

- Use intercepted config and record responses for the broad visibility/interaction
  matrices. Explicitly override both flags in each scenario and register intercepts
  before visiting. Do not rely on the developer's backend configuration.
- Retain real-backend workflow coverage separately for legacy-only and
  configurable-only modes, creating isolated records per test or scenario.
- Extract shared creation/cleanup helpers instead of relying on earlier `it`
  blocks. Use unique titles/DOIs, clean up only records created by the tests, and
  avoid calling the external DOI service in mocked tests.
- Keep external registration integration identifiable, with documented test-service
  credentials and explicit reporting when unavailable.
- Wait for requests and assert meaningful status codes; do not compensate for
  failures with longer sleeps or `.click({ force: true })`.

## 6. Validation and delivery

1. Recheck remote PR heads and the final E2E result for `629e56e35`, confirm default
   semantics and use a clean implementation branch/worktree; preserve the
   currently untracked E2E runner, documentation and this plan.
2. Integrate #2703's feature commits including `88dcccd03`; verify the renamed
   component test and fresh-store HTTP round-trip test survive. Then implement
   independent defaults, restore legacy handlers and extend focused coverage.
3. Move configurable rendering into a page-local action row below breadcrumbs,
   with lifecycle and layout tests; do not introduce view-mode toggles.
4. Split Cypress suites, introduce isolated helpers and correct selectors.
5. Run formatting, lint, TypeScript/Angular compilation, focused unit/integration
   tests, and both publication Cypress modes on the CI-configured isolated stack.
6. Run the full Cypress suite and report any remaining failures with evidence;
   distinguish mocked coverage, real backend coverage and external DOI coverage.
7. Update user/operator docs with the matrix, migration defaults, replacement
   recipe, coexistence behavior and the new action location. Update PR description
   and request fresh reviews, especially on backward compatibility.

## 7. Explicit configuration replicating the legacy workflow buttons

Use this configuration for configurable-only replacement mode. It reproduces
legacy login/status visibility and the registration warning; the buttons render
in the new action row rather than inside the status card.

```json
{
  "publishedDataLegacyActionsEnabled": false,
  "publishedDataActionsEnabled": true,
  "publishedDataActions": [
    {
      "id": "9a67e562-2f08-4637-a8e4-a36cd6cfe6a1",
      "label": "Publish",
      "description": "Publish published data",
      "order": 1,
      "type": "xhr",
      "mat_icon": "publish",
      "method": "POST",
      "url": "{{ @baseUrl }}/api/v4/publisheddata/{{ @encodedDoi }}/publish",
      "authorization": [],
      "headers": { "Authorization": "#tokenBearer" },
      "variables": {
        "baseUrl": "#apiBaseUrl",
        "encodedDoi": "#encodedDoi",
        "status": "#PublishedData[0]Field[status]"
      },
      "hidden": "!#userIsLoggedIn || @status !== 'private'",
      "enabled": "#userIsLoggedIn && @status === 'private'"
    },
    {
      "id": "5d6f59b4-11c4-4a52-b21c-92fc5834c2ed",
      "label": "Register",
      "description": "Register published data",
      "order": 2,
      "type": "dialog",
      "mat_icon": "app_registration",
      "onSuccess": "xhr",
      "dialog": {
        "title": "Register published data",
        "description": "Are you sure you want to register this published data? Keep in mind that no further changes can be made after this action.",
        "fields": []
      },
      "method": "POST",
      "url": "{{ @baseUrl }}/api/v4/publisheddata/{{ @encodedDoi }}/register",
      "authorization": [],
      "headers": { "Authorization": "#tokenBearer" },
      "variables": {
        "baseUrl": "#apiBaseUrl",
        "encodedDoi": "#encodedDoi",
        "status": "#PublishedData[0]Field[status]"
      },
      "hidden": "!#userIsLoggedIn || @status !== 'public'",
      "enabled": "#userIsLoggedIn && @status === 'public'"
    },
    {
      "id": "b3a11f37-aed5-466a-87b4-4e66dd488621",
      "label": "Amend",
      "description": "Amend published data",
      "order": 3,
      "type": "xhr",
      "mat_icon": "edit",
      "method": "POST",
      "url": "{{ @baseUrl }}/api/v4/publisheddata/{{ @encodedDoi }}/amend",
      "authorization": [],
      "headers": { "Authorization": "#tokenBearer" },
      "variables": {
        "baseUrl": "#apiBaseUrl",
        "encodedDoi": "#encodedDoi",
        "status": "#PublishedData[0]Field[status]"
      },
      "hidden": "!#userIsLoggedIn || @status !== 'registered'",
      "enabled": "#userIsLoggedIn && @status === 'registered'"
    }
  ]
}
```

### Parity requirements and implementation notes

- Anonymous users see none of these actions. Logged-in users see only Publish
  for `private`, Register for `public`, or Amend for `registered`. Unsupported
  statuses show none. Use status-dependent `hidden` expressions, not merely
  `enabled`: displaying three buttons with two disabled does not replicate the
  legacy UI.
- There is intentionally no creator/admin-only condition in this recipe: the
  legacy UI uses login/status rules, while backend permissions authorize requests.
  Adding `#publishedDataOwner` or `#userIsAdmin` would be a different UI policy.
- Register opens the configured confirmation dialog. Confirming sends the POST;
  cancelling sends no request. This preserves the warning and behavior, although
  the dialog is Material rather than the legacy browser-native `confirm()`.
- `#apiBaseUrl` uses the configured backend base path; `#encodedDoi` safely
  encodes DOI path segments. Do not hardcode a host or interpolate the raw DOI.
- Keep the existing successful-action refresh handler. Publish transitions to
  public, Register to registered, and Amend follows the backend's transition;
  subsequent button visibility must follow the refreshed record.
- No Private action is included because it is not one of the original three
  buttons. No publication metadata or status-changing payload is needed for
  these transition endpoints.
- Update `buildDefaultPublishedDataActions()` to match this recipe, including
  status-dependent visibility. Its current login-only hidden condition and
  status-based disabled condition are not exact legacy visibility parity.
- Set `publishedDataLegacyActionsEnabled` to `true` to exercise coexistence
  without changing any configurable action definitions. To exercise legacy-only
  mode, set it to `true` and `publishedDataActionsEnabled` to `false`.
- Use this explicit list as a shared configurable-only Cypress fixture, and test
  the same login/status matrix against legacy-only mode in a separate spec.
  Assert matching available transitions, requests, confirmation cancellation and
  refreshed status; do not require identical button styling or error wording.

With the adopted defaults, omitting `publishedDataActions` uses the updated
built-in replacement list. Supply a custom list to customize behavior or an
explicit empty array to render no configurable controls.

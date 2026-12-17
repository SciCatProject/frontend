# Published-data actions

Published-data details use `publishedDataActionsEnabled` and `publishedDataActions`
from the frontend configuration (whether supplied by the backend or local files).

## Upgrade defaults

The original Publish/Register/Amend buttons remain in the Publication Status card.
`publishedDataLegacyActionsEnabled` defaults to `true` when omitted.

Configurable actions are independently controlled by `publishedDataActionsEnabled`,
which defaults to `false` when omitted. They appear in a right-aligned row below
breadcrumbs and above page content, without dataset view-mode toggles.

If the action list is missing, SciCat supplies built-in Publish, Register, and
Amend definitions. They are displayed only when configurable actions are enabled,
and match legacy login/status visibility. Register requires confirmation.
The backend remains responsible for authorization.

| Legacy enabled | Configurable enabled | Result                        |
| -------------- | -------------------- | ----------------------------- |
| true           | false                | Legacy buttons only (default) |
| false          | true                 | Configurable replacement only |
| true           | true                 | Both control sets             |
| false          | false                | Neither control set           |

For replacement mode using the built-in definitions:

```json
{
  "publishedDataLegacyActionsEnabled": false,
  "publishedDataActionsEnabled": true
}
```

Existing configurations explicitly enabling configurable actions should disable
legacy buttons if duplicates are unwanted. Neither flag implicitly changes the
other. Both are available in the admin editor; reload after changing settings.

An explicit `publishedDataActionsEnabled: false` disables only configurable controls. An explicit
`publishedDataActions: []` leaves no buttons. Custom action lists are used as-is,
not merged with the built-in actions. The bundled example configuration also
includes an optional Private action and restricts its actions to creators/admins.

## Published-data context

| Token                                          | Meaning                                                                                                                                 |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `#encodedDoi`                                  | Current record's DOI encoded with `encodeURIComponent`; use this in URL path segments, not the raw DOI.                                 |
| `#PublishedData[n]Field[x]`                    | Field `x` of record `n` (zero-based), e.g. `#PublishedData[0]Field[status]`. Field names are simple property names, not nested paths.   |
| `#PublishedData0Doi` / `#PublishedData0Status` | Raw DOI / status of the first record.                                                                                                   |
| `#publishedDataOwner`                          | Condition token: a record's `createdBy` matches the current user's `username`. This is creator ownership, not dataset group membership. |
| `#userIsAdmin` / `#userIsLoggedIn`             | Condition tokens for administrator / login state.                                                                                       |
| `#apiBaseUrl`                                  | Configured SDK backend base URL (`lbBaseURL`), with trailing slashes removed.                                                           |

Visibility and enablement are UI conveniences, not security boundaries. Backend
permissions must still be enforced. Use `hidden: "!#userIsLoggedIn"` to hide
controls from anonymous users and `enabled` for status/ownership conditions.

## Register example

```json
{
  "publishedDataActionsEnabled": true,
  "publishedDataActions": [
    {
      "id": "register-published-data",
      "order": 1,
      "label": "Register",
      "type": "dialog",
      "onSuccess": "xhr",
      "method": "POST",
      "url": "{{ @baseUrl }}/api/v4/publisheddata/{{ @encodedDoi }}/register",
      "authorization": [],
      "hidden": "!#userIsLoggedIn",
      "enabled": "(#publishedDataOwner || #userIsAdmin) && @status === 'public'",
      "variables": {
        "baseUrl": "#apiBaseUrl",
        "encodedDoi": "#encodedDoi",
        "status": "#PublishedData[0]Field[status]"
      },
      "headers": { "Authorization": "#tokenBearer" },
      "dialog": {
        "title": "Register published data",
        "description": "Registration is irreversible. Continue?",
        "fields": []
      }
    }
  ]
}
```

`type: "dialog"` shows the warning; `onSuccess: "xhr"` sends the request only
after confirmation. Cancel sends no request. Successful requests refresh the
record. XHR actions accept empty successful responses or valid JSON; malformed
non-empty JSON responses are reported as failures.

## Transition safety and recovery

Legacy and configurable controls share a page-scoped transition lock. Starting
an XHR action (including a confirmation dialog followed by XHR) disables both
control sets. Cancelling confirmation releases the lock without sending a request.
After a sent action succeeds or fails, the frontend refreshes the record before
allowing another transition. No failed mutation is automatically retried.

Configurable XHR actions have a 60-second timeout covering both the connection
and response body. A timeout aborts the browser request and displays a failure
notification. This does **not** guarantee that the backend cancelled the action:
a lost response, invalid JSON, or timeout may follow a committed transition.
The frontend therefore reconciles the displayed state with the server even after
failure. If the refresh fails, controls stay locked and an **outcome unknown**
message offers **Refresh record** to recover safely.

Navigating away aborts the configurable request in the browser and suppresses
stale completion notifications. Always verify server state before repeating an
irreversible operation after a disconnect or navigation.

Publish and Amend use POST requests to the same record URL with `/publish` and
`/amend`, enabled for `private` and `registered` records respectively. A Private
action can PATCH the encoded record URL with `payload: "{\"status\":\"private\"}"`.
Do not use a fixed localhost URL: use the configured API base as above.

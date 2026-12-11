# Published-data workflow buttons

`publishedDataLegacyActionsEnabled` controls the existing **Publish**, **Register**, and **Amend** buttons on the published-data details page as a group.

| Configuration value | Behavior                                                                  |
| ------------------- | ------------------------------------------------------------------------- |
| Omitted             | Existing behavior is preserved                                            |
| `true`              | Existing buttons are available under their normal login/status conditions |
| `false`             | All three buttons and their actions container are hidden                  |

The shipped `src/assets/config.json` sets this option to `true`. Existing installations need no configuration migration.

## Examples

Keep the current workflow buttons:

```json
{
  "publishedDataLegacyActionsEnabled": true
}
```

Hide the current workflow buttons:

```json
{
  "publishedDataLegacyActionsEnabled": false
}
```

Set this property in the effective configuration for your installation, then reload the frontend. If configuration comes from `/api/v3/admin/config`, update the backend-managed configuration rather than only editing the local asset file. The admin configuration editor exposes this option as **Published-data workflow buttons** under **General Settings**. Local configurations continue to follow the normal override/additional-config precedence rules.

To restore the buttons, set the property to `true` or remove it.

## Scope

When the group is enabled, the existing rules still apply:

- Users must be logged in.
- Private records offer **Publish**.
- Public records offer **Register**, with the existing confirmation prompt.
- Registered records offer **Amend**.

This option does not change endpoints, publication transitions, confirmation behavior, or backend permissions. It is a UI visibility setting, not an authorization mechanism.

Record information, publication status, Create, Edit, edit dataset list, Delete (where otherwise available), copy DOI, and Selection actions are unaffected. Disabling the group does not supply replacement buttons. Configurable replacement actions and job-based registration are separate work and are not introduced by this setting.

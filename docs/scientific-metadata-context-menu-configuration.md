# Scientific Metadata Context Menu Configuration

The scientific metadata context menu is available for each metadata entry in the dataset details view. It provides actions for copying metadata values and, when enabled, adding a metadata entry as a dataset table column.

## Admin configuration page

The settings are available at:

**Admin → Configuration → Scientific Metadata Context Menu**

The available settings are:

- **Enable Context Menu**
- **Enable "Copy Name"**
- **Enable "Copy Machine Name"**
- **Enable "Copy Value"**
- **Enable "Copy full value"**
- **Enable "Copy Full Entry"**
- **Enable "Add as Column"**

Save the configuration after changing the settings. The changes apply when the frontend configuration is loaded again.

## Configuration structure

The same settings can be supplied in the frontend configuration using the `scientificMetadataContextMenu` object:

```json
{
  "scientificMetadataContextMenu": {
    "enabled": true,
    "copyName": true,
    "copyMachineName": true,
    "copyValue": true,
    "copyFullValue": true,
    "copyFullEntry": true,
    "addAsColumn": true
  }
}
```

Depending on the deployment, frontend configuration can be provided through the local frontend configuration file or by the backend configuration endpoint. The local configuration file is:

```text
src/assets/config.json
```

## Defaults and disabling options

All context-menu settings are optional. If a setting is omitted, it defaults to disabled. Set a setting to `true` to enable it.

To hide the complete menu, set `enabled` to `false`:

```json
{
  "scientificMetadataContextMenu": {
    "enabled": false
  }
}
```

Individual actions can be disabled independently. For example, the following configuration leaves only value-copy actions available:

```json
{
  "scientificMetadataContextMenu": {
    "enabled": true,
    "copyName": false,
    "copyMachineName": false,
    "copyValue": true,
    "copyFullValue": true,
    "copyFullEntry": false
  }
}
```

The context-menu trigger is hidden when the complete menu is disabled or no actions are enabled.

## Migrating existing configurations

The legacy `addScientificMetadataKeysAsColumn` setting has been replaced and is no longer read. There is no automatic migration: deployments that previously enabled it must update their frontend configuration, including configurations served by the backend.

Replace:

```json
{
  "addScientificMetadataKeysAsColumn": true
}
```

with:

```json
{
  "scientificMetadataContextMenu": {
    "enabled": true,
    "addAsColumn": true
  }
}
```

This preserves Add as column without enabling any copy actions. Remove the old key and reload the frontend after saving. Leaving the new configuration absent intentionally disables the menu; an explicit `enabled: false` also disables it regardless of individual action flags.

## Add as column

The **Add as column** action is controlled by `scientificMetadataContextMenu.addAsColumn`. The complete menu must also be enabled:

```json
{
  "scientificMetadataContextMenu": {
    "enabled": true,
    "addAsColumn": true
  }
}
```

The same action configuration is used by the scientific metadata table and tree views.

## Action behavior

| Setting | Clipboard value or behavior |
| --- | --- |
| `copyName` | Copies the human-readable metadata name, falling back to the machine name. |
| `copyMachineName` | Copies the metadata key. |
| `copyValue` | Copies the raw metadata value. |
| `copyFullValue` | Copies the value together with its unit when a unit is present. |
| `copyFullEntry` | Copies the complete original metadata entry. |
| `addAsColumn` | Adds the metadata entry as a column in the dataset table. |

Object values are copied as JSON. Scalar values are copied as text.

## Examples

### Disable the complete context menu

```json
{
  "scientificMetadataContextMenu": {
    "enabled": false
  }
}
```

### Show only basic value copying

```json
{
  "scientificMetadataContextMenu": {
    "enabled": true,
    "copyName": false,
    "copyMachineName": false,
    "copyValue": true,
    "copyFullValue": false,
    "copyFullEntry": false,
    "addAsColumn": false
  }
}
```

### Enable all actions, including Add as column

```json
{
  "scientificMetadataContextMenu": {
    "enabled": true,
    "copyName": true,
    "copyMachineName": true,
    "copyValue": true,
    "copyFullValue": true,
    "copyFullEntry": true,
    "addAsColumn": true
  }
}
```

## Test coverage

The configuration and menu behavior are covered by the Cypress test:

```text
cypress/e2e/datasets/datasets-scientific-metadata-copy.cy.js
```

The test verifies that configured actions are shown or hidden, that the contextual menu is present, that **Add as column** is available when enabled, and that configured copy actions produce the expected clipboard value.

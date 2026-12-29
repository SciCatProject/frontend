# Configurable Action Component – Configuration Reference

This document details configuration options for use with the ESS **ConfigurableActionComponent**. This component is designed to generate action buttons for user workflows (such as Download, Publish, etc.) in a flexible and extensible way.

---

## Overview

Each action button is configured by an object, usually placed in a list. This object controls logic, UI, access, and integration for the action.

---

## Configuration Fields

Below are supported configuration properties, their types, and descriptions.

### 1. `id`
- **Type:** `string`
- **Description:** Unique identifier for the action.

### 2. `order`
- **Type:** `number`
- **Description:** Determines the UI order (lower first).

### 3. `label`
- **Type:** `string`
- **Description:** Display name for the action button.

### 4. `description`
- **Type:** `string`
- **Description:** *Optional*. Additional details shown in tooltips or documentation.

### 5. `type`
- **Type:** `string`
- **Accepted values:** `form`, `link`, `json-download`, `xhr`, `dialog`
- **Description:** Action execution mode:
    - `form`: Submits a hidden HTML form to `url`.
    - `link`: Opens URL in new tab/window.
    - `json-download`: Fetches data and starts file download.
    - `xhr`: Makes an XHR/fetch API call, optionally updating local state.
    - `dialog`: Opens a configurable dialog before running a follow-up action.

### 6. `method`
- **Type:** `string`
- **Possible values:** HTTP verbs (`GET`, `POST`, `PATCH`, etc.)
- **Default:** `"POST"` if used
- **Description:** HTTP method used (for `form`, `xhr`, `json-download`).

### 7. `url`
- **Type:** `string`
- **Description:** Destination URL for the action (may use template variables, e.g. `{{ @pid }}`).

### 8. `target`
- **Type:** `string`
- **Default:** `"_self"`
- **Description:** Target browser window/tab (`_blank`, `_self`, etc.).

### 9. `icon`
- **Type:** `string`
- **Description:** *Optional*. Path to an icon image for the button.

### 10. `mat_icon`
- **Type:** `string`
- **Description:** *Optional*. Material icon name for Angular Material `mat-icon`.

### 11. `files`
- **Type:** `"all"` | `"selected"` | `<string>`
- **Description:** Indicates file context. Common values are `all` or `selected`.

### 12. `enabled`
- **Type:** `string`
- **Description:** *Optional*. JS-style boolean expression for enabling the action. Example: `#Length(@files) && #MaxDownloadableSize(@totalSize)`

### 13. `disabled`
- **Type:** `string`
- **Description:** *Optional*. Expression that disables the action.

### 14. `hidden`
- **Type:** `string`
- **Description:** *Optional*. JS-style boolean expression for hiding the action.

**Condition keywords available in `enabled`, `disabled` and `hidden`:**
- `#userIsLoggedIn`: `true` if the user is logged in. Prefix with `!` to negate, e.g. `!#userIsLoggedIn` (also works for `#userIsAdmin`).
- `#userIsAdmin`: `true` if the user is an admin.
- `#datasetOwner`: `true` if the user belongs to a dataset's owner group.
- `#publishedDataOwner` (obsolete, still works): `true` if a published-data record's `createdBy` matches the current user's `username`. Preferred form: `"variables": { "createdBy": "#publisheddata[0].createdBy", "username": "#user.username" }` with `"enabled": "(@createdBy === @username || #userIsAdmin) && ..."`.
- `#encodedDoi`: current published-data DOI encoded for use in a URL path segment.
- `#publisheddata[n].field`: any field of published-data record `n` (zero-based), e.g. `#publisheddata[0].status`, resolved via the generic dynamic-variable handler.

See the [published-data action guide](../../../../../../docs/user/published_data_actions.md) for compatibility defaults and a registration-confirmation example.
- `#isPublished` / `#!isPublished`: publication state of the current dataset.
- `#Length(@variable)`: number of elements in a variable.
- `#MaxDownloadableSize(@variable)`: `true` if the value is within the `maxDirectDownloadSize` limit.

### 15. `authorization`
- **Type:** `string[]`
- **Description:** List of expressions; action is available only if these pass (e.g. `["#datasetOwner && !@isPublished"]`).

### 16. `variables`
- **Type:** `object`
- **Format:** `{ key: selector | expression }`
- **Description:** Defines per-action variables, computed via selectors or expressions. Use with `@key` in templating.

    **Selector Examples:**
    - `#datasets[0].pid`: Primary dataset PID
    - `#datasets[0].files`: File array of the first dataset
    - See selector details below.

### 17. `inputs`
- **Type:** `object`
- **Format:** `{ inputName: valueSelector | template }`
- **Description:** (For `"form"` actions) HTML input values sent with the form.

    - Names ending in `[]` create multiple inputs from an array value.
    - Values can use selectors, variables, or static values.

### 18. `headers`
- **Type:** `object`
- **Format:** `{ headerName: valueSelector | template }`
- **Description:** (For `xhr`/`json-download`) HTTP headers for the request.

### 19. `payload`
- **Type:** `string`
- **Special:** `"#dump"` = all variables as JSON, `"#empty"` = empty body
- **Description:** Body for request (`xhr`/`json-download`). Templating with `{{ @pid }}`, `{{ #jwt }}` etc. supported.

### 20. `filename`
- **Type:** `string`
- **Description:** *(json-download only)*. Name for downloaded file (can use template, eg: `{{ #uuid }}.ipynb`).

### 21. `onSuccess`
- **Type:** `object` (ActionConfig)
- **Description:** *(dialog only)*. A nested, secondary execution action object evaluated immediately after the dialog closes with valid user inputs.
- **Safety Interceptor:** If the child configuration contains an unsupported or unmapped action execution type (e.g., misspelled), the engine handles the issue via an explicit `default` fallback catch to prevent sequential pipeline stalls.

### 22. `dialog`
- **Type:** `object`
- **Description:** *(dialog only)* Defines dialog UI properties.
  
  **Supported Properties:**
  - `title`: Dialog modal header title (Defaults to `"Confirm"`).
  - `description`: Secondary instruction text or question.
  - `width`: Structural modal width (e.g., `"450px"`).
  - `fields`: Array of form field definitions (`key`, `label`, `type`, `required`, `options[]`).
    - *Note on `options`*: Supports both primitive flat string arrays and complex metadata option objects containing optional helper configurations:
      ```json
      { 
        "option": "value", 
        "tooltip": "Optional contextual helper tip", 
        "thumbnail": "/path/to/img.png" 
      }
      ```

### 23. `actionFinished`
- **Type:** `EventEmitter<unknown>`
- **Description:** Component Output Event. Dispatched instantly when a running action completes its terminal step or downstream `onSuccess` pipeline loop to allow parent wrappers to refresh views.

---

## Supported Selectors in `variables`

**Canonical record access (generic dynamic path):** `#<collection>[n].<field>`, where the collection is any key of `actionItems` — `datasets`, `publisheddata`, `instruments`, `user` — plus the built-ins below. An exact `#<collection>` returns the whole array/object.
- `#datasets[n].field`: Any field of dataset `n` (e.g. `#datasets[0].pid`, `#datasets[0].sourceFolder`, `#datasets[0].files[j].path`)
- `#publisheddata[n].field`: Any field of published-data record `n` (e.g. `#publisheddata[0].status`)
- `#instruments[n].field`: Any field of instrument `n`
- `#user.field`: Current user profile (e.g. `#user.username`)
- `#apiBaseUrl`, `#encodedDoi`, `#currentArchViewMode`: Backend base URL, encoded DOI of the current published-data record, dataset-list archive view mode

**Dataset aggregate tokens (plural forms, supported):**
- `#DatasetsPid`: Array of PIDs, all datasets
- `#DatasetsFilesPath`: All file paths, all datasets
- `#DatasetsFilesTotalSize`: Total size of all datasets' files
- `#DatasetsSourceFolder`: Source folders for all datasets
- `#DatasetsSelectedFilesPath`: All selected file paths (all datasets)
- `#DatasetsSelectedFilesCount`: Total number selected files
- `#DatasetsSelectedFilesTotalSize`: Total selected files size
- `#DatasetsField[fieldName]`: Array; `fieldName` in all datasets
- `#Instruments[n]Field[fieldName]`: Arbitrary field `fieldName` from instrument[n]
- `#date_format(value, format)`: Formatted date string using format template
- `#DatasetsPidEmptyFilesMap`: JSON string with all dataset PIDs and empty files arrays
- `#DatasetsTotalSize`: Sum of `size` across all datasets
- `#DatasetsTotalPackedSize`: Sum of `packedSize` across all datasets

**Deprecated notations (still work, do not use in new configs):**
- `#Dataset[n]Field[fieldName]` → use `#datasets[n].fieldName`
- `#Dataset0Pid` → `#datasets[0].pid`
- `#Dataset0SourceFolder` → `#datasets[0].sourceFolder`
- `#Dataset0FilesPath` → `#datasets[0].files` (array of file objects; `#datasets[0].files[j].path` for one file)
- `#Dataset0FilesTotalSize` → `#DatasetsTotalSize` (identical when a single dataset is passed)
- `#Dataset0SelectedFilesPath` → `#DatasetsSelectedFilesPath`
- `#Dataset0SelectedFilesCount` → `#DatasetsSelectedFilesCount`
- `#Dataset0SelectedFilesTotalSize` → `#DatasetsSelectedFilesTotalSize`

**Other runtime keywords:**
- `#token`, `#tokenSimple`, `#tokenBearer`, `#jwt`, `#uuid`: Various tokens and a random UUID.
- `@<variable>`: Variable defined in `variables` mapping.
- Condition keywords (`enabled`/`hidden`/`authorization` only): `#datasetOwner`, `#userIsAdmin`, `#userIsLoggedIn`, `#isPublished` / `#!isPublished`, `#Length(expr)`, `#MaxDownloadableSize(expr)`. (`#publishedDataOwner` is obsolete — express it via `#publisheddata[0].createdBy` + `#user.username` variables, see the deprecation list above.)
- `payload` keywords: `#dump` (all variables as JSON), `#empty` (`{}`).
- See the [selector reference](../../../../../../docs/contributors/configurable_actions_technical.md#selector-reference) for the full inventory.

### Variable Dependency Engine Constraints
Variables support multi-tier evaluation chains via cross-reference pointers (e.g., `"first": "@files[0]"`). Before evaluation begins, the engine passes configurations through a dedicated topological sorter (`buildDependenciesGraph`) to evaluate keys in sequential dependency order.

* **Circular Reference Guard:** If an infinite circular reference path is identified (e.g., `a` references `@b` while `b` references `@a`), the execution engine breaks out of the loop instantly to avoid browser thread lockups, logs a clear `Cyclic dependency detected` trace to the console, and alerts the UI with an error message boundary.

---

## Expression and Templating

- Expressions in `enabled`, `disabled`, `hidden`, `authorization` are JavaScript-like.
- Variables referenced as `@name` and selectors as `#SelectorName`.
- Templates in `url`, `payload`, `filename` use `{{  ... }}` to interpolate values (e.g. `{{ @pid }}`).

---

## Example Configuration

```json
{
  "id": "eed8efec-4354-11ef-a3b5-d75573a5d37f",
  "description": "Lets users download all files",
  "order": 1,
  "label": "Download All",
  "files": "all",
  "mat_icon": "download",
  "type": "form",
  "url": "https://zip.scicatproject.org/download/all",
  "target": "_blank",
  "variables": {
    "pid": "#datasets[0].pid",
    "files": "#datasets[0].files",
    "totalSize": "#DatasetsTotalSize",
    "folder": "#datasets[0].sourceFolder"
  },
  "enabled": "#MaxDownloadableSize(@totalSize)",
  "inputs": {
    "dataset[]": "@pid",
    "directory[]": "@folder",
    "files[]": "@files"
  },
  "authorization": ["#datasetAccess", "#datasetPublic"]
}
```

---
> **Note:** This document has been generated with the help of AI using Neutro, the ESS dedicated AI app.
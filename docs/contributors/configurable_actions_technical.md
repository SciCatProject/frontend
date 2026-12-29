---
title: Configurable Actions
audience: Technical
created_by: Max Novelli
created_on: 2024/07/29
---

# Configurable Actions: Technical Documentation

## Overview

**Configurable actions** are a flexible framework for defining and integrating user actions (like downloads, data transfers, or remote calls) into the SciCat FE. Actions are defined as JSON objects in the configuration file and rendered by the corresponding Angular components, allowing site administrators to tailor functionality without changing core FE application code.

Configurable actions can:
- Trigger file downloads (all or selected files from a dataset)
- Submit data to remote services (e.g., prepare and download a Jupyter notebook)
- Change the publication status of datasets
- Redirect users to custom links

For published-data controls, upgrade defaults, DOI encoding, and confirmation
examples, see [Published-data actions](../user/published_data_actions.md).

## Concepts

### 1. Action Object

Each configurable action is represented by an object with a well-defined schema. Key properties include:
- `id`: Unique identifier
- `label`: The button or menu text
- `description`: Text explaining the action (for tooltips or help)
- `type`: Kind of action (`form`, `xhr`, `link`, `json-download`, etc.)
- `order`: Display order
- `url`: Destination or API endpoint
- `enabled`: Logic condition for availability
- `authorization`: Logic conditions controlling access (Not implemented yet)
- `variables`: Key-value pairs mapping action logic to dataset/user context
- `payload`/`inputs`/`headers`: Parameters required by the action

### 2. Action Types

- **form**: Submits data via HTTP form POST/GET to a given endpoint (`url`), optionally opening new tabs/windows.
- **xhr**: Sends AJAX (XHR) requests (e.g., PATCH/POST) for more complex workflows. This type of action can be used to configure a call to the BE.
- **link**: Simple redirect to a URL.
- **json-download**: Executes a call to a remote URL and expects a JSON payload that can be downloaded by the user through the browser. The action allows to define the name of the file to be downloaded.

### 3. Variable and Input Substitution

Variables (defined in the `variables` object) are user-defined values which use placeholders referencing runtime data, such as:
- Record attributes via the generic dynamic path (e.g., `#datasets[0].pid`, `#datasets[0].files`, `#publisheddata[0].status`)
- File lists or counts
- System information, like user authentication token (`#jwt`, `#tokenBearer`) or auto generated uuid and more.

Entries under the `inputs` field define the form fields that are dynamically created on the form that it is than submitted when the action is triggered.
The `payload` field contains what is sent as body of the POST request when an XHR or json-download action is triggered. 
User defined variables can be injected in the inputs and payload by including the variable name enclosed in double curly braces `{{ ... }}`.
__Example__:
Given the following configuration:
```json
{
  "variables" : {
    "pid" : "#datasets[0].pid"
  },
  "payload" : '{"datasetPid" : "{{ @pid }}}',
}
```

When the action is triggered by a click on the button, the action's engine extract the pid of the first dataset listed and saves it in the internal variable named _pid_, than takes the payload string and substitute the string `{{ @pid }}` with the actual pid of the dataset contained in the `pid` variable. Than the payload is sent with the request.

### 4. Enable and Authorization Conditions

The `enabled` or `disabled` fields are the expression that evaluates whether the action should be enabled or disabled. Only one of them is needed, if both are present, `disabled` takes the precedence. This field supports logical operators and variable references (e.g., `#Length(@files) && #MaxDownloadableSize(@totalSize)`).

The `authorization` field restricts actions based on user or dataset properties (e.g., requiring the user to be the dataset owner).

Both configuration support logical operators and variables injection. More information on all the options can be found in the (reference section)[configuration_options_reference] below

## Example Configuration

```json
{
  "id": "example-action-id",
  "label": "Download All",
  "description": "Download all files using the zip service",
  "order": 1,
  "type": "form",
  "url": "https://zip.scicatproject.org/download/all",
  "target": "_blank",
  "mat_icon": "download",
  "variables": {
    "pid": "#datasets[0].pid",
    "files": "#datasets[0].files",
    "totalSize": "#DatasetsTotalSize",
    "folder": "#datasets[0].sourceFolder"
  },
  "inputs": {
    "item[]": "@pid",
    "directory[]": "@folder",
    "files[]": "@files"
  },
  "enabled": "#MaxDownloadableSize(@totalSize)",
  "authorization": ["#datasetAccess", "#datasetPublic"]
}
```

This example action configures a button with label "Download All" and icon mat-icon `download`. The action is of type `form` which by default will submit a form with method POST. Internally, it defines 4 variables with name `pid`, `files`, `totalSize`, and `folder` with their values depending from the dataset fields. The variables are used to define the fields of the form.  
When the user clicks the button, the FE creates a form with the listed fields and submits it to the specified URL as a POST, then shows the reply in a new browser tab.

## Configuration Options Reference

| Field         | Description                                            | Example                                      |
|---------------|--------------------------------------------------------|----------------------------------------------|
| id            | Unique action identifier                               | `"eed8efec-4354-11ef-a3b5-d75573a5d37f"`     |
| label         | Button or menu label shown to users                    | `"Download All"`                             |
| description   | Tooltip/help text for the action                       | `"Download all files using the zip service"` |
| order         | Integer controlling sort order                         | `1`                                          |
| type          | Type of action (`form`, `xhr`, `link`, etc)            | `"form"`                                     |
| url           | Destination URL or API endpoint                        | `"https://.../download/all"`                 |
| target        | Browser target (`_blank`, etc)                         | `"_blank"`                                   |
| mat_icon      | (Optional) Material icon name                          | `"download"`                                 |
| icon          | (Optional) Path or URL to custom icon                  | `"/icons/jupyter_logo.png"`                  |
| variables     | Key-value pairs for variable substitution              | `{...}`                                      |
| inputs        | Key-value pairs for form submissions                   | `{...}`                                      |
| payload       | Data payload for XHR or json-download actions          | `"{...}"`                                    |
| filename      | Filename pattern for downloads                         | `"{{ #uuid }}.ipynb"`                        |
| method        | HTTP method for XHR actions                            | `"PATCH"`                                    |
| headers       | HTTP headers object for XHR                            | `{...}`                                      |
| enabled       | Condition expression to enable/disable action          | `"#Length(@files) > 0"`                      |
| authorization | List or string with conditions required to access the action| `["#datasetOwner"]`                         |

## Selector reference

All selectors start with `#`. Where they are valid depends on the category: **variables/interpolation** (`variables` values, `{{ ... }}` in `url`/`payload`/`filename`/`inputs`), **conditions** (`enabled`/`hidden`/`authorization` expressions), or **headers/payload** (auth tokens).

### Record access (canonical, variables/interpolation)

The generic dynamic path addresses any record in `actionItems`: `#<collection>[i].<field>`, e.g. `#datasets[0].pid`, `#datasets[0].files[2].path`, `#publisheddata[0].status`, `#instruments[0].name`, `#user.username`. An exact `#<collection>` (no path) returns the whole array/object.

| Selector | Type | Meaning |
|----------|------|---------|
| `#datasets[i].field` | any | Field of the `i`-th dataset passed to the action |
| `#publisheddata[i].field` | any | Field of the `i`-th published-data record (published-data details page) |
| `#instruments[i].field` | any | Field of the `i`-th instrument |
| `#user.field` | any | Field of the current user profile (e.g. `#user.username`, `#user.email`) |
| `#apiBaseUrl` | string | Configured SDK backend base URL, trailing slashes removed |
| `#encodedDoi` | string | Current published-data DOI, `encodeURIComponent`-encoded for URL path segments |
| `#currentArchViewMode` | string | Archive view mode of the dataset list page (`archivable`/`retrievable`); absent in the cart |

### Condition keywords (conditions only)

| Selector | Type | Meaning |
|----------|------|---------|
| `#datasetOwner` | boolean | User belongs to a dataset's owner group (maps to `context.isDatasetOwner`; `context.isOwner` still works as a deprecated alias) |
| `#publishedDataOwner` (obsolete) | boolean | Record's `createdBy` matches the current user's `username`. Still works, but prefer the explicit variables in the deprecation table below |
| `#userIsAdmin` | boolean | User is an admin |
| `#userIsLoggedIn` | boolean | User is logged in (negate with `!`, e.g. `!#userIsLoggedIn`) |
| `#isPublished` / `#!isPublished` | boolean | Publication state of the first dataset |
| `#Length( expr )` | integer | Number of elements of the value (e.g. `#Length(@pids) > 0`) |
| `#MaxDownloadableSize( expr )` | boolean | Value is within the `maxDirectDownloadSize` limit |

### Auth and utility tokens (headers/payload)

| Selector | Type | Meaning |
|----------|------|---------|
| `#jwt` | string | JWT of the current session |
| `#token` / `#tokenSimple` | string | Access token id |
| `#tokenBearer` | string | `Bearer <token>` header value |
| `#uuid` | string | A v4 uuid generated on the fly |

### Dataset aggregate tokens (variables/interpolation; plural forms remain supported)

| Selector | Type | Meaning |
|----------|------|---------|
| `#DatasetsPid` / `#DatasetsSourceFolder` / `#DatasetsFilesPath` | array | pids / source folders / file paths of all passed datasets |
| `#DatasetsFilesTotalSize` / `#DatasetsTotalSize` / `#DatasetsTotalPackedSize` | integer | File-size totals over all passed datasets |
| `#DatasetsSelectedFilesPath` / `#DatasetsSelectedFilesCount` / `#DatasetsSelectedFilesTotalSize` | array / integer | Selected-file paths, count and total size over all passed datasets |
| `#DatasetsField[f]` | array | Values of field `f` of all passed datasets |
| `#DatasetsPidEmptyFilesMap` | string | JSON map `[{pid, files: []}]` for job payloads |

### Variable syntax and special keywords

| Syntax | Meaning |
|--------|---------|
| `@variable` | Value of a configured variable (in `variables`, `inputs`, conditions) |
| `{{ @var }}` / `{{ @var[] }}` / `{{ #token }}` | Interpolation in `url`, `payload`, `filename`, `headers` (`[]` JSON-encodes an array) |
| `#date_format( date, format )` | Format a date inside a variable value |
| `#dump` / `#empty` | `payload` keywords: dump all variables as JSON / send `{}` |

### Deprecated selectors

The singular `#Dataset[i]Field[f]` and `#Dataset0Xxx` notations still work but are **deprecated**; use the canonical replacement:

| Deprecated | Use instead |
|------------|-------------|
| `#Dataset[i]Field[f]` | `#datasets[i].f` |
| `#Dataset0Pid` | `#datasets[0].pid` |
| `#Dataset0SourceFolder` | `#datasets[0].sourceFolder` |
| `#Dataset0FilesPath` | `#datasets[0].files` (array of file objects; `#datasets[0].files[j].path` for one file) |
| `#Dataset0FilesTotalSize` | `#DatasetsTotalSize` (identical when a single dataset is passed) |
| `#Dataset0SelectedFilesPath` | `#DatasetsSelectedFilesPath` |
| `#Dataset0SelectedFilesCount` | `#DatasetsSelectedFilesCount` |
| `#Dataset0SelectedFilesTotalSize` | `#DatasetsSelectedFilesTotalSize` |
| `#publishedDataOwner` | Creator-ownership condition expressed with variables: `variables: { createdBy: "#publisheddata[0].createdBy", username: "#user.username" }` + `enabled: "(@createdBy === @username || #userIsAdmin) && @status === 'private'"` |

## Migration notes

- **Dataset details actions config key changed (via #2633):** the dataset details page reads `datasetDetailsActionsEnabled` / `datasetDetailsActions`. Configurations still using the old `datasetActions` key (with `datafilesActionsEnabled` gating) must rename the key, otherwise the buttons disappear. The old key is not read anymore.
- **`context.isOwner` is deprecated but still works:** in `enabled`/`hidden` expressions the context key was renamed to `context.isDatasetOwner` (the `#datasetOwner` keyword selector points to it). Hand-written expressions using the literal `context.isOwner` keep working through a deprecated alias; prefer `#datasetOwner` or `context.isDatasetOwner` in new configs.

## How to Configure

1. **Identify Use Case**: Determine what user action you want to implement (e.g., file download, notebook generation, external call or BE call).
2. **Describe Action**: Define the label, description, and type.
3. **Set Variables/Inputs**: List all the dynamic values referenced in `payload`, `inputs`, or `url`.
4. **Authorization/Enablement**: Write logical conditions so only the right users see or can use this action.
5. **Test**: Deploy the configuration and verify the new action appears and behaves as expected in the UI.

## Practical Guidance

- **Variables** should match keys provided by the front end for dataset, user, or file properties.
- **Always test** conditions for `enabled` and `authorization` to ensure correct visibility for intended users/roles.
- For complex enabled/authorization expressions, coordinate with the front-end development team for the latest available operators and syntax.
- Update action definitions via the appropriate system configuration (file, database, or admin interface per deployment).


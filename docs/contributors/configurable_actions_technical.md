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
- Provide administrator-defined actions on the datasets list
- Run built-in local operations, such as adding selected datasets to the selection/cart

## Datasets-list actions

Datasets-list actions are rendered in the action row above the datasets table. They are configured with two top-level frontend configuration properties:

```json
{
  "datasetsListActionsEnabled": true,
  "datasetsListActions": []
}
```

`datasetsListActionsEnabled` controls whether the configurable-action row is rendered. When it is `false`, no datasets-list configurable actions are displayed. An explicitly empty `datasetsListActions` array is supported and intentionally displays no actions; it is different from omitting the configuration when an application default is applied.

Actions are sorted by ascending `order`. They use the same visibility, enabled/disabled, authorization, variable, and context-resolution rules as actions on the datafiles page.

### Datasets-list action context

The action context contains:

- `datasets`: the datasets currently selected in the table
- `user`: the current user profile
- `currentArchViewMode`: the current archive view mode
- `shoppingCartEnabled`: whether the selection/cart feature is enabled

For example, `#DatasetsPid` resolves to the PIDs of all selected datasets and `#Dataset0Pid` resolves to the first selected dataset PID.

### Local Add to Selection action

The former hard-coded Add to Selection button is represented by the local action type `local-add-to-selection`:

```json
{
  "id": "add-to-selection",
  "description": "Add the selected datasets to the selection",
  "order": 1,
  "label": "Add to Selection",
  "mat_icon": "library_add",
  "type": "local-add-to-selection",
  "hidden": "#!shoppingCartEnabled",
  "authorization": []
}
```

This action does not require a `url`. It is disabled while no datasets are selected. When activated, it dispatches the normal `addToBatchAction` and then clears the table selection. Existing datasets in the selection/cart are preserved. Newly added datasets record the current configured view ID from `currentArchViewMode` as their `addedFrom` provenance; callers without a view context do not invent one. Network-oriented action types (`form`, `xhr`, `link`, `json-download`, and `dialog`) are unchanged.

### Dataset-detail migration

`datasetsListActions` is reserved for the datasets list. Dynamic dataset-detail actions use `datasetDetailsActions` and `datasetDetailsActionsEnabled`:

```json
{
  "datasetDetailsActionsEnabled": true,
  "datasetDetailsActions": []
}
```

Deployments that previously used `datasetActions` for dataset-detail actions should rename those properties to the dataset-details pair. Backend configurations are migrated automatically: `datasetActions` becomes `datasetDetailsActions`, and the old detail template's `datafilesActionsEnabled` gate supplies `datasetDetailsActionsEnabled` unless an explicit new value exists. Explicit `false` and empty action arrays remain authoritative. Asset/additional configuration files should use the new names. Legacy detail actions are never migrated to the datasets list.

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
- Dataset attributes (e.g., `#Dataset0Pid`, `#Dataset0FilesPath`)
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
    "pid" : "#Dataset0Pid"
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
    "pid": "#Dataset0Pid",
    "files": "#Dataset0FilesPath",
    "totalSize": "#Dataset0FilesTotalSize",
    "folder": "#Dataset0SourceFolder"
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

## Available operators and system variables
This section list all the default values and operators that are available when configuring the configurable actions.

| Operator | Type | Description | 
|----------|------|-------------|
| #Dataset0Pid | string | The pid of the first dataset passed to the action | 
| #Dataset0FilesPath | [string] | The list of all the path for all the files in the first dataset passed to the action |
| #Dataset0FilesTotalSize | integer | The total size of all the files of the first dataset passed to the action |
| #Dataset0SourceFolder | string | The source folder indicated in the related field of the first dataset passed to the action |
| #Dataset0SelectedFilesPath| [string] | The list of the paths for all the selected files of the first dataset passed to the action |
| #Dataset0SelectedFilesCount | integer | The number of selected files of the first dataset passed to the action |
| #Dataset0SelectedFilesTotalSize | integer | The total size of all the selected files of the first dataset passed to the action |
| #Dataset[i]Field[f] | any | The value of field `f` of the `i`-th dataset passed to the action |
| #DatasetsPid | [string] | The list of pids of the all datasets passed to the action | 
| #DatasetsFilesPath | [string] | The list of all the paths for all the files of all the datasets passed to the action |
| #DatasetsFilesTotalSize | integer | The total size of all the files of all the datasets passed to the action |
| #DatasetsSourceFolder | [string] | The list of source folders indicated in the related field of all the datasets passed to the action |
| #DatasetsSelectedFilesCount | integer | The number of all selected files from all the datasets passed to the action |
| #DatasetsSelectedFilesTotalSize | integer | The total size of all the selected files from all the datasets passed to the action |
| #DatasetsField[f] | [any] | The list of values of field `f` from all the datasets passed to the action |
| #Length( @variable ) | integer | The number of elements in the specified variable |
| #datasetOwner | boolean | True if the user is part of the owner group of the dataset(s) |
| #userIsAdmin | boolean | True if the user is an admin |
| #uuid | string | A v4 uuid generated on the fly |
| @variable | any | replace the string with the valu eof the variable defined in the action variable |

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


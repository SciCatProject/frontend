# Default List Settings (Frontend)

This page explains where to configure default list behavior in the frontend Admin Settings UI. 

Currently it only covers default sorting.

## Where To Find It
Open the user menu and go to **Admin Settings**.

![Admin Settings](admin_settings_menu.png)
_Figure 1: Open Admin Settings from the user menu._

Then open **List settings**

![List settings overview](admin_list_settings_overview.png)
_Figure 2: List settings overview._
## List Settings Structure

There are three sections:

- **Default Datasets List Settings**
- **Default Proposals List Settings**
- **Default Datafiles List Settings**

## Default Sorting

Default sorting is configured at column level with the `sort` property.

Accepted values:
- `asc`
- `desc`

Rules:
- Define `sort` on only one column per list section.
- If `sort` is not defined, the table falls back to `createdAt` in descending order.

![Sort field in columns list](sort_field_columns_list.png)
_Figure 3: Sort field in Default Datasets List Settings._

## Default Values

When nothing is configured, the built-in user settings are empty, so the defaults come from the `defaultDatasetsListSettings` and `defaultProposalsListSettings` entries of the configuration. The `src/assets/config.json` shipped with the frontend defines the following.

### Datasets columns

Visible by default:

| Column | Type | Width |
| --- | --- | --- |
| `select` | standard | 120 |
| `pid` | standard | 130 |
| `datasetName` | standard | 250 |
| `runNumber` | standard | 120 |
| `size` | standard | 150 |
| `creationTime` | date (`yyyy-mm-dd HH:MM`) | 200 |
| `image` | standard | 250 |
| `proposalId` | standard | 200 |

Available but hidden by default: `sourceFolder`, `sourceFolderHost`, `numberOfFiles`, `keywords`, `description`, `type`, `scientificMetadata`, `scientificMetadataSchema`, `scientificMetadataValid`, `owner`, `ownerEmail`, `orcidOfOwner`, `contactEmail`, `proposalIds`, `license`, `isPublished`, `techniques`, `comment`, `dataQualityMetrics`, `principalInvestigator`, `startTime`, `endTime`, `creationLocation`, `sampleIds`, `ownerGroup`, `dataStatus`, `accessGroups`.

Default sorting: `startTime`, descending.

### Proposals columns

Visible by default:

| Column | Type | Width |
| --- | --- | --- |
| `proposalId` | standard | 130 |
| `title` | standard | 250 |
| `abstract` | hoverContent | 150 |
| `startTime` | date (`yyyy-MM-dd`) | 200 |
| `pi_lastname` | standard | 200 |
| `numberOfDatasets` | standard | 150 |

Available but hidden by default: `pi_firstname`, `pi_email`, `firstname`, `lastname`, `email`, `endTime`, `parentProposalId`, `type`.

Default sorting: `startTime`, descending.

### Default Datafiles Columns

The columns of the Datafiles tab are configured under `defaultDatafilesListSettings.columns`. Only the columns are taken into account for this list.

Each column accepts:
- `name` (required): the field of the file, e.g. `path`, `size` or `time`. A `dataFileList.` prefix is accepted and ignored.
- `header`: the column title.
- `enabled`: whether the column is visible. Columns that omit it are visible.
- `width`: the column width.
- `type`: `standard` or `date`.
- `format`: the date format used when `type` is `date`, e.g. `yyyy-MM-dd HH:mm`.
- `pipe`: `date`, `filesize` or `timeduration` (seconds shown as e.g. `1h 2m 5s`).
- `emptyValue`: the text shown when the value is missing.
- `icon`: a Material icon name shown in the column header.

> Users can change the visibility and order of the columns from the table settings, and their choice overrides these defaults.

> If the user settings cannot be loaded, the defaults are shown. 

> If `defaultDatafilesListSettings` is not configured, a built-in default is used (`path`, `size` and `time`).

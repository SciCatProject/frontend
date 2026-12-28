---
title: Published Data Detail Configuration
audience: Admins
created_on: 2026/12/22
---

# Published Data Detail Page Configuration

The published data details page (`/publishedDatasets/<doi>`) is configurable
through the **`publishedDataDetailComponent`** entry of the frontend
configuration. By default it reproduces the classic layout (Publication
Status, General Information, Creator Information, File information, Related
Documents, an actions card, a JSON view card and a thumbnail).

## Where to configure

- `src/assets/config.json` (or `config.override.json` / any URL listed in
  `additionalConfigs`), or
- the Admin Dashboard config editor at `/admin/config-edit`, group
  **"Published Data Detail Component"**.

```json
"publishedDataDetailComponent": {
  "enableCustomizedComponent": true,
  "tileRestrictedIconVisible": false,
  "tileRestrictedIconGroups": ["admin"],
  "customization": [ ...sections... ]
}
```

| Property                   | Type     | Default  | Description                                                                 |
| -------------------------- | -------- | -------- | --------------------------------------------------------------------------- |
| `enableCustomizedComponent`| boolean  | `true`   | `false` restores the legacy static page                                      |
| `tileRestrictedIconVisible`| boolean  | `false`  | show a lock icon on sections with `authorization`                            |
| `tileRestrictedIconGroups` | string[] | `["admin"]` | user groups that see the lock icon                                         |
| `customization`            | array    | built-in default | the sections of the page (see below)                              |

If the whole entry is missing, the built-in default layout is used.

## Sections

Each entry of `customization` is a section:

| Property   | Type    | Description                                                              |
| ---------- | ------- | ------------------------------------------------------------------------ |
| `type`     | string  | `regular`, `actions`, `jsonView` or `thumbnail`                           |
| `label`    | string  | section header text (localizable via `labelsLocalization.publishedData`)  |
| `order`    | number  | sections render in ascending `order`                                      |
| `row`/`col`| number  | grid span on the 10-column grid (the classic page uses `col: 8` + a `col: 2` thumbnail) |
| `icon`     | string  | Material icon name, default `description`                                 |
| `headerColor` | string | theme palette: `primary`, `accent`, `warn`, `header-1` … `header-5`       |
| `visible`  | boolean | default `true`; `false` hides the section                                 |
| `authorization` | string[] | if set, only logged-in users in these groups see the section          |
| `actions`  | string[] | action ids rendered as buttons (`publish`, `register`, `amend`, `edit`, `editDatasetList`) |
| `hideWhenEmpty` | boolean | hide the section when all its fields are empty                         |
| `source`   | string  | for `thumbnail`: dot-path of the image field, e.g. `metadata.thumbnail`   |
| `fields`   | array   | for `regular`: the rows of the section                                    |

### Fields

| Property          | Type    | Description                                                        |
| ----------------- | ------- | ------------------------------------------------------------------ |
| `element`         | string  | `text`, `date`, `linky`, `copy`, `tag`, `internalLink`             |
| `source`          | string  | dot-path on the published data record, e.g. `title`, `metadata.publicationYear`, `datasetPids` |
| `order`           | number  | rows render in ascending `order`                                   |
| `pipe`            | string  | display pipe: `date`, `filesize`, `descriptionTitle`               |
| `hideWhenEmpty`   | boolean | omit the row when empty instead of rendering `-`                   |
| `internalLinkLabel` | string | label field for `internalLink`, default `id`                     |
| `id`, `dataCy`    | string  | attributes of the table row (e.g. `"id": "doiRow"`)                |
| `copyDataCy`      | string  | `data-cy` of the copy button of a `copy` field                     |

Useful computed sources: `landingPageUrl` (the landing page URL, only when
`landingPage` is configured) and `registeredTime` (only shown when the status
is `registered`).

## Examples

### 1. Hide a section and add a custom field

Remove Creator Information; add the publication year next to the title:

```json
"publishedDataDetailComponent": {
  "enableCustomizedComponent": true,
  "customization": [
    {
      "type": "regular",
      "label": "General Information",
      "icon": "description",
      "order": 0,
      "row": 1,
      "col": 10,
      "fields": [
        { "element": "text", "source": "title", "order": 0 },
        { "element": "text", "source": "metadata.publicationYear", "order": 1 },
        { "element": "copy", "source": "doi", "order": 2, "id": "doiRow", "copyDataCy": "copyDoiButton" }
      ]
    },
    {
      "type": "regular",
      "label": "Related Documents",
      "icon": "library_books",
      "order": 1,
      "row": 1,
      "col": 10,
      "fields": [
        { "element": "internalLink", "source": "datasetPids", "order": 0 }
      ]
    }
  ]
}
```

### 2. Restrict a section to a group and restyle a header

```json
{
  "type": "regular",
  "label": "File information",
  "icon": "folder",
  "headerColor": "header-2",
  "order": 3,
  "row": 1,
  "col": 8,
  "authorization": ["admin"],
  "fields": [
    { "element": "linky", "source": "metadata.downloadLink", "order": 0 }
  ]
}
```

### 3. Move the workflow buttons out of the status card

Put Publish/Register/Amend in their own card below the sections:

```json
{
  "type": "actions",
  "label": "Publication actions",
  "icon": "published_with_changes",
  "order": 10,
  "row": 1,
  "col": 8,
  "actions": ["publish", "register", "amend"]
}
```

(and remove `"actions"` from the Publication Status section).

## Fallback behavior

- Missing `publishedDataDetailComponent` → built-in default layout.
- Missing `customization` → default sections.
- Unknown section `type` → rendered through a host template if one exists,
  otherwise nothing is rendered for it; the rest of the page is unaffected.
- Unknown field `element` → a warning placeholder in the row.

## Related documentation

- Technical: `docs/contributors/published-data-detail-custom-view.md`
- User: `docs/user/published-data-detail-view.md`
- [Configurable Details Engine](../contributors/configurable-details-engine.md)

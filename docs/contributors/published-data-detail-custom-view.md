---
title: Published Data Detail Custom View
audience: Technical
created_on: 2026/12/22
---

# Published Data Detail: Custom View

The published data details page (`/publishedDatasets/:id`) renders through the
shared [configurable details engine](configurable-details-engine.md)
(`ConfigurableDetailsComponent`), driven by the dedicated
`publishedDataDetailComponent` configuration entry. By default the entry
reproduces the layout that used to be hardcoded in `PublisheddataDetailsComponent`.

## Architecture

```
route :id
  └── PublisheddataDetailWrapperComponent        (picks dynamic vs legacy)
        └── PublisheddataDetailDynamicComponent  (host: fetch by id, store streams)
              └── <configurable-details>         (shared engine: grid, sections, fields)
                    adapter = PublishedDataDetailsAdapter
```

- `src/app/publisheddata/publisheddata-details/publisheddata-detail-wrapper.component.ts`
  chooses `PublisheddataDetailDynamicComponent` when
  `publishedDataDetailComponent.enableCustomizedComponent` is true (default),
  otherwise the legacy `PublisheddataDetailsComponent` (kept unchanged for
  rollback).
- `publisheddata-detail-dynamic/publisheddata-detail-dynamic.component.*` is the
  host: it fetches the record by route id (`fetchPublishedDataAction`), keeps
  the not-found `error-page` (`data-cy="published-data-not-found"`), and passes
  `sections`, `currentData$`, `user$`, `userGroups$`, `isAdmin$`, the adapter
  and `localization = "publishedData"` to the engine.
- `published-data-details.adapter.ts` implements
  `DetailsEntityAdapter<PublishedDataEntity>`:
  - `getValue` resolves dot-path sources, plus the computed `landingPageUrl`
    (`landingPage` config + encoded DOI, null when `landingPage` is unset) and
    `registeredTime` (only exposed when `status === "registered"`).
  - `formatValue` normalizes `metadata.creators` / `metadata.contributors`
    (arrays of `{ name }`) into a comma-separated name list.
  - `getInternalLinkItems` maps `datasetPids` to `{ id, label }` items;
    `onInternalLink` opens `/datasets/<pid>` in a new tab.
  - `getActions` provides the workflow actions (see below).

## Configuration reference: `publishedDataDetailComponent`

```json
"publishedDataDetailComponent": {
  "enableCustomizedComponent": true,
  "tileRestrictedIconVisible": false,
  "tileRestrictedIconGroups": ["admin"],
  "customization": [ ... ]
}
```

Section types for published data:

| type       | renders                                                            |
| ---------- | ------------------------------------------------------------------ |
| `regular`  | card with header + field table (+ optional `actions` buttons)      |
| `actions`  | standalone card with buttons only                                  |
| `jsonView` | card with a Show/Hide Metadata toggle (`jsonMetadataEnabled`)     |
| `thumbnail`| card with a single image from `source` (e.g. `metadata.thumbnail`) |

Field `element`s: `text`, `date`, `linky`, `copy`, `tag`, `internalLink`.
Optional field properties: `pipe` (`date` | `filesize` | `descriptionTitle`),
`hideWhenEmpty`, `id` / `dataCy` (row attributes), `copyDataCy` (copy button),
`internalLinkLabel`. Section properties: `label`, `order`, `row`, `col`, `icon`,
`headerColor`, `authorization`, `visible`, `actions` (action ids), `hideWhenEmpty`,
`source`.

Labels are localized through `labelsLocalization.publishedData`
(`"publishedData.<source>"` / `"publishedData.<Section Label>"`).

## Actions provided by the adapter

| id              | visible when                            | behavior                                        | selector                    |
| --------------- | --------------------------------------- | ----------------------------------------------- | --------------------------- |
| `publish`       | logged in && `status === "private"`     | dispatch `publishPublishedDataAction`           | `data-cy="publishButton"`   |
| `register`      | logged in && `status === "public"`      | confirm dialog, dispatch `registerPublishedDataAction` | `data-cy="registerButton"` |
| `amend`         | logged in && `status === "registered"`  | dispatch `amendPublishedDataAction`             | —                           |
| `editDatasetList` | `status === "private"`                | dispatch `fetchRelatedDatasetsAndAddToBatchAction` | `data-cy="editDatasetList"` |
| `edit`          | `private` \|\| (`public` && admin)      | navigate to `/publishedDatasets/<doi>/edit`     | `id="editBtn"`              |

## Example

Hide the Creator Information section and add a custom "PID" copy field to
General Information:

```json
"publishedDataDetailComponent": {
  "enableCustomizedComponent": true,
  "customization": [
    {
      "type": "regular",
      "label": "General Information",
      "order": 1,
      "row": 1,
      "col": 8,
      "fields": [
        { "element": "text", "source": "title", "order": 0 },
        { "element": "copy", "source": "doi", "order": 1, "id": "doiRow", "copyDataCy": "copyDoiButton" }
      ]
    },
    {
      "type": "regular",
      "label": "Related Documents",
      "order": 2,
      "row": 1,
      "col": 8,
      "fields": [
        { "element": "internalLink", "source": "datasetPids", "order": 0 }
      ]
    }
  ]
}
```

(Omitting the Creator Information section removes it from the page.)

## Defaults and normalization

- `src/app/publisheddata/published-data-detail-customization.defaults.ts`
  exports `DEFAULT_PUBLISHED_DATA_DETAIL_CUSTOMIZATION` /
  `DEFAULT_PUBLISHED_DATA_DETAIL_COMPONENT` (shipped in `src/assets/config.json`
  and `CI/e2e/frontend.config.e2e.json`).
- `AppConfigService.loadAppConfig()` fills a missing entry with the defaults;
  for a present entry it defaults `enableCustomizedComponent` to `true`,
  `tileRestrictedIconVisible` to `false`, `tileRestrictedIconGroups` to
  `["admin"]` and `customization` to the default layout.

## Tests

- `publisheddata-detail-dynamic.component.spec.ts` — rendering of the default
  layout, action visibility matrix (status × logged-in × admin), `hideWhenEmpty`,
  creator name lists, landing page URL, pipes, internal links, JSON view toggle,
  not-found page.
- `published-data-details.adapter.spec.ts` — value resolution, name-list
  normalization, internal links, actions.
- `app-config.service.spec.ts` — defaults applied when the entry is missing.
- Engine-level behavior is covered by
  `shared/modules/configurable-details/configurable-details.component.spec.ts`.

## Related documentation

- [Configurable Details Engine](configurable-details-engine.md)
- Admin: `docs/admin/published-data-detail-configuration.md`
- User: `docs/user/published-data-detail-view.md`

---
title: Configurable Details Engine
audience: Technical
created_on: 2026/12/22
---

# Configurable Details Engine

The **configurable details engine** is a shared Angular component that renders
a configurable, section-based details view for any entity (dataset, published
data, proposal, ...). It was extracted from `DatasetDetailDynamicComponent`,
which is now a thin host around it.

- Module: `src/app/shared/modules/configurable-details/`
- Component: `ConfigurableDetailsComponent` (selector `configurable-details`)
- Re-exported through `SharedScicatFrontendModule`, so any feature module can
  use it by importing `SharedScicatFrontendModule` (or `ConfigurableDetailsModule`
  directly).

## Concepts

A host component provides:

1. **Sections** — a `DetailsSectionConfig[]` (usually from a config entry such
   as `datasetDetailComponent.customization`).
2. **Streams** — `entity$`, `userGroups$`, `user$`.
3. **An adapter** — a `DetailsEntityAdapter<T>` implementation that resolves
   values and internal links for the entity.
4. **Optional section templates** — `ng-template`s marked with
   `appDetailsSectionTemplate="<type>"` projected into the engine, used for
   entity-specific section types.

```html
<configurable-details
  [sections]="sections"
  [entity$]="dataset$"
  [userGroups$]="userGroups$"
  [user$]="user$"
  [adapter]="adapter"
  [localization]="'dataset'"
  [restrictedIconVisible]="tileRestrictedIconVisible"
  [restrictedIconGroups]="tileRestrictedIconGroups"
>
  <ng-template appDetailsSectionTemplate="attachments" let-section="section" let-header="header">
    <!-- entity-specific section content -->
  </ng-template>
</configurable-details>
```

## What the engine owns

- The grid layout (`cols` columns, `gutterSize` gap, sections placed via
  `row`/`col` spans), sorted by `order`.
- Section headers: label (localized via `| translate: localization`), icon
  (`icon`, default `description`), background/contrast color (`headerColor`,
  default `header-5`), and the restricted-access lock icon
  (`restrictedIconVisible` / `restrictedIconGroups` + section `authorization`).
- Section visibility: `visible` (default `true`) and `authorization` (section
  is only shown to logged-in users whose groups intersect the list).
- Field rendering for the `DetailsFieldType`s: `text`, `date`, `linky`, `copy`,
  `tag`, `internalLink`, plus the `-` fallback for empty values and a warning
  for unsupported types.
- Native section types: `regular` (a card with a field table) and
  `scientificMetadata` (`viewMode`: `table` | `json` | `tree`).
- Copy-to-clipboard with a snackbar confirmation.

## The adapter contract

```ts
interface DetailsEntityAdapter<T> {
  getValue(entity: T | undefined, source: string): unknown;
  getInternalLinkItems(
    entity: T | undefined,
    source: string,
    internalLinkLabel?: string,
  ): { id: string; label: string }[];
  onInternalLink(source: string, id: string): void;
  getScientificMetadata?(entity: T | undefined, source?: string): unknown;
  emptyMetadataTable?(entity: T | undefined): boolean;
  formatValue?(
    entity: T | undefined,
    field: DetailsFieldConfig,
    value: unknown,
  ): string | string[] | InternalLinkItem[];
}
```

- `getValue` resolves a dot-path `source` (e.g.
  `scientificMetadata.run_number.value`) against the entity. The shared helper
  `getNestedValue(obj, path)` in `configurable-details.utils.ts` implements
  the standard dot-path lookup.
- `getInternalLinkItems` normalizes an `internalLink` field value into
  `{ id, label }` items; see `DatasetDetailsAdapter` for the
  relation-lookup pattern (`RELATION_CONFIG`).
- `onInternalLink` navigates when a link is clicked (the dataset adapter opens
  `/datasets|samples|proposals|instruments/<id>` in a new tab).
- `formatValue` optionally overrides the engine's default field formatting.

## Entity-specific section types

Section types the engine does not know are rendered through projected
templates. Mark an `ng-template` with `appDetailsSectionTemplate="<type>"`; the
engine calls it inside the section's grid cell with context
`{ section, header, entity }`, where `header` is the engine's own section
header template (re-render it with
`<ng-container [ngTemplateOutlet]="header" [ngTemplateOutletContext]="{ section: section }">`).

The dataset host uses this for `statusBanner`, `attachments` and
`datasetJsonView`; see `dataset-detail-dynamic.component.html`.

## Models and backward compatibility

The generic models live in `configurable-details.models.ts`
(`DetailsSectionConfig`, `DetailsFieldConfig`, `ComputedDetailsField`,
`ComputedDetailsSection`, `DetailsFieldType`, `InternalLinkType`,
`DetailsComponentConfig`, ...). The previous dataset-specific names
(`CustomizationItem`, `Field`, `ComputedField`, `DatasetViewFieldType`) are
re-exported from `state-management/models` as aliases, so existing imports keep
working. `DatasetDetailComponentConfig` now extends `DetailsComponentConfig`
with its `enableCustomizedComponent` flag.

## Example: adding a new entity

1. Implement `DetailsEntityAdapter<YourEntity>` (start from
   `DatasetDetailsAdapter`).
2. Create a host component that selects the entity streams, reads its
   `yourEntityDetailComponent.customization` config and renders
   `<configurable-details ...>`, projecting templates for entity-specific
   section types.
3. Add the config entry to `AppConfigInterface` in `app-config.service.ts`
   and normalize defaults in `loadAppConfig()`.

## Tests

- `configurable-details.component.spec.ts` — sorting, visibility,
  authorization, restricted icon, field formatting, header colors, template
  dispatch and DOM rendering.
- `dataset-details.adapter.spec.ts` — the dataset adapter's value resolution,
  internal links, navigation and scientific metadata.
- The dataset host spec (`dataset-detail-dynamic.component.spec.ts`) keeps the
  DOM-level regression tests.

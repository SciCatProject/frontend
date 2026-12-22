/**
 * Generic models for the configurable details engine
 * (`ConfigurableDetailsComponent`). These used to live in
 * `state-management/models` under dataset-specific names; the old names are
 * re-exported there as aliases for backward compatibility.
 */

export enum DetailsFieldType {
  TEXT = "text",
  DATE = "date",
  LINKY = "linky",
  COPY = "copy",
  TAG = "tag",
  INTERNALLINK = "internalLink",
}

// Type alias for allowed field types (string form of DetailsFieldType)
export type DetailsFieldTypeValue =
  "text" | "copy" | "linky" | "tag" | "date" | "internalLink";

export enum InternalLinkType {
  DATASETS = "inputDatasets",
  DATASET_PIDS = "datasetPids",
  SAMPLES = "sampleIds",
  INSTRUMENTS = "instrumentIds",
  INSTRUMENTS_NAME = "instrumentName",
  PROPOSALS = "proposalIds",
}

export interface InternalLinkItem {
  id: string;
  label: string;
}

export interface AttachmentOptions {
  limit: number;
  size: "small" | "medium" | "large";
}

export type ViewModeOptions = "table" | "json" | "tree";

export type ThemePalette =
  | "primary"
  | "accent"
  | "warn"
  | "header-1"
  | "header-2"
  | "header-3"
  | "header-4"
  | "header-5";

/**
 * Section types rendered natively by the engine are "regular" and
 * "scientificMetadata"; any other type is rendered through a
 * `detailsSectionTemplate` projected into the engine by the host component.
 */
export type DetailsSectionType = string;

// Display pipes that can be applied to a field's raw value
export type DetailsFieldPipe = "date" | "filesize" | "descriptionTitle";

export interface DetailsFieldConfig {
  element: DetailsFieldTypeValue;
  source: string;
  order: number;
  path?: string;
  internalLinkLabel?: string;
  pipe?: DetailsFieldPipe;
  /** When true, the row is omitted instead of rendering "-" for empty values. */
  hideWhenEmpty?: boolean;
  /** Optional id attribute of the field's table row. */
  id?: string;
  /** Optional data-cy attribute of the field's table row. */
  dataCy?: string;
  /** Optional data-cy attribute of the copy button of a `copy` field. */
  copyDataCy?: string;
}

/** Context passed to `DetailsEntityAdapter.getActions`. */
export interface DetailsActionContext {
  user: unknown;
  userGroups: string[];
  isAdmin: boolean;
}

/**
 * A button rendered in a section's action area. Resolved by the entity
 * adapter via `getActions` and referenced from a section's `actions` list.
 */
export interface DetailsAction {
  id: string;
  label: string;
  icon?: string;
  color?: "primary" | "accent" | "warn";
  buttonStyle?: "raised" | "stroked" | "flat";
  buttonId?: string;
  buttonClass?: string;
  dataCy?: string;
  visible?: boolean;
  handler: () => void;
}

export type ComputedDetailsField = DetailsFieldConfig & {
  value: string | string[] | InternalLinkItem[];
  isEmpty: boolean;
};

export interface DetailsSectionConfig {
  type: DetailsSectionType;
  label: string;
  order: number;
  row: number;
  col: number;
  fields?: DetailsFieldConfig[];
  source?: string;
  options?: AttachmentOptions;
  viewMode?: ViewModeOptions;
  authorization?: string[];
  visible?: boolean;
  restrictedIconVisible?: boolean;
  icon?: string;
  headerColor?: ThemePalette;
  /** Ids of adapter actions rendered as buttons in this section. */
  actions?: string[];
  /** When true and the section has fields, the section is omitted if all fields are empty. */
  hideWhenEmpty?: boolean;
}

export type ComputedDetailsSection = Omit<
  DetailsSectionConfig,
  "fields" | "restrictedIconVisible"
> & {
  restrictedIconVisible: boolean;
  fields?: ComputedDetailsField[];
  sectionActions?: DetailsAction[];
};

/**
 * Base configuration shared by all entity detail components
 * (e.g. `datasetDetailComponent` extends this with its feature flag).
 */
export interface DetailsComponentConfig {
  customization: DetailsSectionConfig[];
  tileRestrictedIconVisible?: boolean;
  tileRestrictedIconGroups?: string[];
}

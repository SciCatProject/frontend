import {
  FilterConfig,
  ConditionConfig,
} from "state-management/state/user.store";
import { IngestorAutodiscovery } from "ingestor/ingestor-page/helper/ingestor.component-helper";
import { FieldSort } from "shared/modules/dynamic-material-table/models/table-field.model";

export interface DateRange {
  begin?: string;
  end?: string;
}

export interface DateRangeFilter {
  $gte?: { $date: string };
  $lte?: { $date: string };
}

export interface FacetCount {
  _id: string;
  label?: string;
  count: number;
}
export interface FacetCounts {
  [field: string]: FacetCount[];
}

export interface Settings {
  tapeCopies: string;
  datasetCount: number;
  jobCount: number;
  darkTheme: false;
  fe_dataset_table_columns?: TableColumn[];
  fe_dataset_table_filters?: FilterConfig[];
  fe_dataset_table_conditions?: ConditionConfig[];
  fe_proposal_table_columns?: TableColumn[];
  fe_proposal_table_filters?: FilterConfig[];
  fe_sample_table_columns?: TableColumn[];
  fe_sample_table_conditions?: ConditionConfig[];
  fe_instrument_table_columns?: TableColumn[];
  fe_file_table_columns?: TableColumn[];
  fe_job_table_columns?: TableColumn[];
  fe_publisheddata_table_columns?: TableColumn[];
  fe_datafiles_table_columns?: TableColumn[];
}

export interface TableColumn {
  name: string;
  header?: string;
  path?: string;
  userAdded?: boolean;
  order: number;
  type: "standard" | "custom" | "date" | "hoverContent" | "editable";
  enabled: boolean;
  format?: string;
  tooltip?: string;
  width?: number;
  sort?: FieldSort;
  emptyValue?: string;
  pipe?: "date" | "filesize" | "timeduration";
  pipeArgs?: unknown[];
}

export interface LabelsLocalization {
  dataset: Record<string, string>;
  proposal: Record<string, string>;
}

export interface DatasetDetailComponentConfig {
  enableCustomizedComponent: boolean;
  customization: CustomizationItem[];
  tileRestrictedIconVisible?: boolean;
  tileRestrictedIconGroups?: string[];
}

export interface IngestorComponentConfig {
  ingestorEnabled: boolean;
  ingestorAutodiscoveryOptions?: IngestorAutodiscovery[];
}

export enum DatasetViewFieldType {
  TEXT = "text",
  DATE = "date",
  LINKY = "linky",
  COPY = "copy",
  TAG = "tag",
  INTERNALLINK = "internalLink",
}

export enum InternalLinkType {
  DATASETS = "inputDatasets",
  SAMPLES = "sampleIds",
  INSTRUMENTS = "instrumentIds",
  INSTRUMENTS_NAME = "instrumentName",
  PROPOSALS = "proposalIds",
}

interface AttachmentOptions {
  limit: number;
  size: "small" | "medium" | "large";
}
type viewModeOptions = "table" | "json" | "tree";

type themePalette =
  | "primary"
  | "accent"
  | "warn"
  | "header-1"
  | "header-2"
  | "header-3"
  | "header-4"
  | "header-5";

export interface CustomizationItem {
  type: CustomizationType;
  label: string;
  order: number;
  row: number;
  col: number;
  fields?: ComputedField[];
  source?: string;
  options?: AttachmentOptions;
  viewMode?: viewModeOptions;
  authorization?: string[];
  visible?: boolean;
  restrictedIconVisible?: boolean;
  icon?: string;
  headerColor?: themePalette;
}

export type ComputedField = Field & {
  value: string | string[] | { id: string; label: string }[];
  isEmpty: boolean;
};

export interface Field {
  element: FieldType;
  source: string;
  order: number;
  path?: string;
  internalLinkLabel?: string;
}

// Type alias for allowed customization types
type CustomizationType =
  | "regular"
  | "scientificMetadata"
  | "datasetJsonView"
  | "attachments"
  | "statusBanner";

// Type alias for allowed field types
type FieldType = "text" | "copy" | "linky" | "tag" | "date" | "internalLink";

export interface ListSettings {
  columns?: TableColumn[];
  filters?: FilterConfig[];
  conditions?: ConditionConfig[];
}

export enum MessageType {
  Success = "success",
  Error = "error",
  Info = "info",
}

export interface Message {
  content: string;
  type: MessageType;
  duration: number;
}

export class Message implements Message {
  constructor(content: string, type: MessageType, duration: number) {
    this.content = content;
    this.type = type;
    this.duration = duration;
  }
}

export enum ArchViewMode {
  all = "all",
  archivable = "archivable",
  retrievable = "retrievable",
  work_in_progress = "work in progress",
  system_error = "system error",
  user_error = "user error",
}

/**
 * A named query preset for the dataset list, configured via
 * `datasetViews.modes`. `id` is stored in the filters (`modeToggle`) and is
 * what batch action `hidden` expressions match `#currentArchViewMode`
 * against, so it should stay stable; `label` is only for display.
 */
export interface DatasetViewMode {
  id: string;
  label: string;
  // Mongo query, as the where of the v4 dataset filter
  where: Record<string, unknown>;
  tooltip?: string;
}

// the dataset list view modes
export interface DatasetViewsConfig {
  modes?: DatasetViewMode[];
}
export enum JobViewMode {
  myJobs = "my jobs",
  allJobs = "all jobs",
}

export type FilterConditionRelation =
  | "EQUAL_TO_NUMERIC"
  | "EQUAL_TO_STRING"
  | "GREATER_THAN"
  | "LESS_THAN"
  | "GREATER_THAN_OR_EQUAL"
  | "LESS_THAN_OR_EQUAL"
  | "RANGE"
  | "EQUAL_TO"
  // dataset fields: the value is any of the given values, or contains the text
  | "IN"
  | "CONTAINS";

/** Where the field of a condition lives, scientific metadata when missing. */
export type ConditionSource = "scientificMetadata" | "dataset";

/**
 * A condition on a scientific metadata key or on a dataset field.
 * `exclude` and `source` are only set when they differ from the default,
 * so conditions saved before they existed keep their meaning.
 */
export interface FilterCondition {
  lhs: string;
  relation: FilterConditionRelation;
  rhs: string | number | (string | number)[];
  unit: string;
  unitsOptions?: string[];
  human_name?: string;
  source?: ConditionSource;
  /** NOT: leaves out what matches the condition. */
  exclude?: boolean;
  /**
   * What a RANGE compares: dates (a date picker) or numbers (min and max). Set only when it is
   * not the default, which is dates for a dataset field and numbers for scientific metadata.
   */
  rangeType?: RangeType;
}

export type RangeType = "date" | "number";

/** The name the old condition filter uses for a condition. */
export type ScientificCondition = FilterCondition;

export interface MetadataKey {
  key: string;
  humanReadableName?: string;
}

export interface GenericFilters {
  sortField: string;
  skip: number;
  limit: number;
}

export interface DatasetFilters extends GenericFilters {
  modeToggle: string;
  text: string;
  ownerGroup: string[];
  type: string[];
  creationTime: DateRangeFilter | null;
  creationLocation: string[];
  keywords: string[];
  mode: Record<string, unknown>;
  scientific: FilterCondition[];
  isPublished: boolean | "";
  pid: string | { $regex: string };
}

export interface SampleFilters extends GenericFilters {
  text: string;
  characteristics: FilterCondition[];
}

export interface LogbookFilters extends GenericFilters {
  textSearch: string;
  showBotMessages: boolean;
  showUserMessages: boolean;
  showImages: boolean;
}

export interface PublishedDataFilters extends GenericFilters {
  text: string;
}

export interface JobFilters extends GenericFilters {
  mode: Record<string, string> | undefined;
  text: string;
}

export type ConditionSettingScope = "dataset" | "sample";

export const SETTINGS_CONFIG = [
  { key: "fe_dataset_table_columns", scope: "dataset", configKey: "columns" },
  {
    key: "fe_dataset_table_conditions",
    scope: "dataset",
    configKey: "conditions",
  },
  { key: "fe_dataset_table_filters", scope: "dataset", configKey: "filters" },
  { key: "fe_proposal_table_columns", scope: "proposal", configKey: "columns" },
  { key: "fe_proposal_table_filters", scope: "proposal", configKey: "filters" },
  { key: "fe_sample_table_columns", scope: "sample", configKey: "columns" },
  {
    key: "fe_sample_table_conditions",
    scope: "sample",
    configKey: "conditions",
  },
  {
    key: "fe_instrument_table_columns",
    scope: "instrument",
    configKey: "columns",
  },
  { key: "fe_file_table_columns", scope: "file", configKey: "columns" },
  { key: "fe_job_table_columns", scope: "job", configKey: "columns" },
  {
    key: "fe_publisheddata_table_columns",
    scope: "publisheddata",
    configKey: "columns",
  },
  {
    key: "fe_datafiles_table_columns",
    scope: "datafiles",
    configKey: "columns",
  },
];

export type SettingScope =
  | "dataset"
  | "proposal"
  | "sample"
  | "instrument"
  | "file"
  | "job"
  | "publisheddata"
  | "datafiles";
export type SettingKind = "columns" | "filters" | "conditions";

export const getSettingKey = (
  scope: SettingScope,
  kind: SettingKind,
): string => {
  const settingKey = SETTINGS_CONFIG.find(
    (s) => s.scope === scope && s.configKey === kind,
  );

  if (!settingKey) {
    throw new Error(`Missing ${scope}:${kind} in SETTINGS_CONFIG`);
  }

  return settingKey.key;
};

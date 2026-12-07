import { FilterConditionRelation, RangeType } from "state-management/models";

export const METADATA_FIELD = "scientificMetadata";

export const METADATA_PREFIX = `${METADATA_FIELD}.`;

export const isMetadataFieldKey = (key: string): boolean =>
  key.length > METADATA_PREFIX.length &&
  key.slice(0, METADATA_PREFIX.length).toLowerCase() ===
    METADATA_PREFIX.toLowerCase();

const isMetadataField = (key: string): boolean =>
  [METADATA_FIELD, METADATA_PREFIX].some(
    (field) => field.toLowerCase() === key.trim().toLowerCase(),
  );

const toMetadataFieldKey = (key: string): string =>
  `${METADATA_PREFIX}${key.slice(METADATA_PREFIX.length)}`;

export type FieldRelation =
  Exclude<FilterConditionRelation, "RANGE"> | "DATE_RANGE" | "NUMBER_RANGE";

const RANGE_TYPES: Partial<Record<FieldRelation, RangeType>> = {
  DATE_RANGE: "date",
  NUMBER_RANGE: "number",
};

export const toConditionRelation = (
  relation: FieldRelation,
): { relation: FilterConditionRelation; rangeType?: RangeType } =>
  RANGE_TYPES[relation]
    ? { relation: "RANGE", rangeType: RANGE_TYPES[relation] }
    : { relation: relation as FilterConditionRelation };

export interface DatasetField {
  key: string;
  label: string;
  relation: FieldRelation;
  value?: string | number | (string | number)[];
  unit?: string;
}

export type FieldType = "text" | "list" | "date" | "number" | "metadata";

export const FIELD_TYPES: Record<FieldType, { icon: string; label: string }> = {
  text: { icon: "text_fields", label: "Contains the text" },
  list: { icon: "data_array", label: "Any of the values, separated by commas" },
  date: { icon: "event", label: "From a date to a date" },
  number: { icon: "pin", label: "From a number to a number" },
  metadata: { icon: "science", label: "Key, operator and value" },
};

export const FIELD_GUIDE: {
  type: FieldType;
  title: string;
  text: string;
  typed: string;
  finds: string;
}[] = [
  {
    type: "text",
    title: "Text",
    text: "Description, Owner and Dataset name contain the text you type, in upper or lower case.",
    typed: "ope",
    finds: "finds OpenBeam and open beam",
  },
  {
    type: "list",
    title: "List",
    text: "Keywords, Type, IDs and the like take values separated by commas, any one of them is enough.",
    typed: "beam, test",
    finds: "finds datasets with the keyword beam or test",
  },
  {
    type: "date",
    title: "Date",
    text: "Creation time, Start time and End time take a start and an end date, either one can be left empty.",
    typed: "2026-01-01 to 2026-02-01",
    finds: "finds datasets created in between",
  },
  {
    type: "number",
    title: "Number",
    text: "Number of files, Size and the like take a minimum and a maximum, either one can be left empty.",
    typed: "10 to 100",
    finds: "finds datasets with 10 to 100 files",
  },
  {
    type: "metadata",
    title: "Scientific metadata",
    text: "Pick a key, an operator and a value, and a unit if the value has one.",
    typed: "temperature ≥ 20 celsius",
    finds: "finds datasets that were at least this warm",
  },
];

const TYPE_OF_RELATION: Partial<Record<FieldRelation, FieldType>> = {
  CONTAINS: "text",
  IN: "list",
  DATE_RANGE: "date",
  NUMBER_RANGE: "number",
};

const METADATA_RELATIONS: FieldRelation[] = [
  "EQUAL_TO",
  "GREATER_THAN",
  "LESS_THAN",
  "GREATER_THAN_OR_EQUAL",
  "LESS_THAN_OR_EQUAL",
  "DATE_RANGE",
  "NUMBER_RANGE",
];

export const DATASET_FIELDS: DatasetField[] = [
  { key: "pid", label: "PID", relation: "IN" },
  { key: "ownerGroup", label: "Group", relation: "IN" },
  { key: "keywords", label: "Keywords", relation: "IN" },
  { key: "proposalIds", label: "Proposal IDs", relation: "IN" },
  { key: "sampleIds", label: "Sample IDs", relation: "IN" },
  { key: "instrumentIds", label: "Instrument IDs", relation: "IN" },
  { key: "type", label: "Type", relation: "IN" },
  { key: "creationTime", label: "Creation time", relation: "DATE_RANGE" },
  { key: "startTime", label: "Start time", relation: "DATE_RANGE" },
  { key: "endTime", label: "End time", relation: "DATE_RANGE" },
  { key: "creationLocation", label: "Location", relation: "CONTAINS" },
  { key: "datasetName", label: "Dataset name", relation: "CONTAINS" },
  { key: "owner", label: "Owner", relation: "CONTAINS" },
  { key: "description", label: "Description", relation: "CONTAINS" },
  { key: "accessGroups", label: "Access groups", relation: "IN" },
  { key: "instrumentGroup", label: "Instrument group", relation: "IN" },
  { key: "inputDatasets", label: "Input datasets", relation: "IN" },
  { key: "sharedWith", label: "Shared with", relation: "IN" },
  { key: "createdAt", label: "Added to the catalogue", relation: "DATE_RANGE" },
  { key: "updatedAt", label: "Last updated", relation: "DATE_RANGE" },
  { key: "runNumber", label: "Run number", relation: "CONTAINS" },
  {
    key: "principalInvestigators",
    label: "Principal investigators",
    relation: "CONTAINS",
  },
  { key: "techniques.name", label: "Techniques", relation: "CONTAINS" },
  { key: "sourceFolder", label: "Source folder", relation: "CONTAINS" },
  { key: "sourceFolderHost", label: "Source host", relation: "CONTAINS" },
  { key: "ownerEmail", label: "Email of the owner", relation: "CONTAINS" },
  { key: "orcidOfOwner", label: "ORCID of the owner", relation: "CONTAINS" },
  { key: "contactEmail", label: "Contact email", relation: "CONTAINS" },
  { key: "comment", label: "Comment", relation: "CONTAINS" },
  { key: "dataFormat", label: "Data format", relation: "CONTAINS" },
  { key: "usedSoftware", label: "Used software", relation: "CONTAINS" },
  { key: "license", label: "License", relation: "CONTAINS" },
  { key: "classification", label: "Classification", relation: "CONTAINS" },
  { key: "validationStatus", label: "Validation", relation: "CONTAINS" },
  { key: "version", label: "API version", relation: "CONTAINS" },
  { key: "createdBy", label: "Created by", relation: "CONTAINS" },
  { key: "updatedBy", label: "Updated by", relation: "CONTAINS" },
  { key: "jobLogData", label: "Job log", relation: "CONTAINS" },
  { key: "size", label: "Size in bytes", relation: "NUMBER_RANGE" },
  {
    key: "packedSize",
    label: "Packed size in bytes",
    relation: "NUMBER_RANGE",
  },
  { key: "numberOfFiles", label: "Number of files", relation: "NUMBER_RANGE" },
  {
    key: "numberOfFilesArchived",
    label: "Number of archived files",
    relation: "NUMBER_RANGE",
  },
  {
    key: "dataQualityMetrics",
    label: "Data quality",
    relation: "NUMBER_RANGE",
  },
];

const isEmptyValue = (value: DatasetField["value"]): boolean =>
  (Array.isArray(value) ? value : [value]).every(
    (item) => !String(item ?? "").trim(),
  );

const toFieldValue = (
  relation: FieldRelation,
  value: DatasetField["value"],
): DatasetField["value"] =>
  !!RANGE_TYPES[relation] &&
  (typeof value === "string" || typeof value === "number")
    ? [0, 1].map((index) => String(value).split(",")[index]?.trim() ?? "")
    : value;

let datasetFields = DATASET_FIELDS;
let prefilledFields: DatasetField[] = [];

/** Config fields are the first rows, all other fields can still be picked. */
export function setDatasetFields(
  fields?: Partial<DatasetField>[] | null,
  labels?: Record<string, string> | null,
): void {
  const valid = (Array.isArray(fields) ? fields : []).flatMap((field) => {
    if (!field?.key) return [];
    if (isMetadataField(field.key)) {
      return [{ key: METADATA_FIELD, relation: "EQUAL_TO" as FieldRelation }];
    }
    const metadata = isMetadataFieldKey(field.key);
    if ((field.relation as string) === "RANGE") {
      console.warn(
        `advancedSearchFields: "${field.key}" uses RANGE, use DATE_RANGE or NUMBER_RANGE`,
      );
      return [];
    }
    const relation = metadata
      ? METADATA_RELATIONS.includes(field.relation)
        ? field.relation
        : "EQUAL_TO"
      : field.relation;
    // "toString" is in every object
    if (!metadata && !Object.keys(TYPE_OF_RELATION).includes(relation)) {
      return [];
    }
    const { unit } = field;
    const key = metadata ? toMetadataFieldKey(field.key) : field.key;
    return [
      {
        key,
        relation,
        value: isEmptyValue(field.value)
          ? undefined
          : toFieldValue(relation, field.value),
        unit,
      },
    ];
  });
  const labelOf = (key: string): string =>
    labels?.[key] ??
    (isMetadataFieldKey(key)
      ? (labels?.[`${key}.value`] ?? key.slice(METADATA_PREFIX.length))
      : DATASET_FIELDS.find((field) => field.key === key)?.label) ??
    key;

  const withLabel = ({
    key,
    relation,
    value,
    unit,
  }: Partial<DatasetField>): DatasetField => ({
    key,
    relation,
    label: labelOf(key),
    ...(value !== undefined && { value }),
    ...(unit && { unit }),
  });

  prefilledFields = valid.map(withLabel);
  datasetFields = [...prefilledFields, ...DATASET_FIELDS.map(withLabel)].filter(
    ({ key }, index, all) =>
      key !== METADATA_FIELD &&
      all.findIndex((field) => field.key === key) === index,
  );
}

export const getDatasetFields = (): DatasetField[] => datasetFields;

export const getDatasetField = (key: string): DatasetField | undefined =>
  datasetFields.find((field) => field.key === key);

export const getPrefilledFields = (): DatasetField[] => prefilledFields;

export interface FieldOption {
  value: string;
  label: string;
  type: FieldType;
  dataCy: string;
}

export const getFieldOptions = (
  datasetFields: DatasetField[],
): FieldOption[] => [
  ...datasetFields
    .filter(({ key }) => !isMetadataFieldKey(key))
    .map(({ key, label, relation }) => ({
      value: key,
      label,
      type: TYPE_OF_RELATION[relation],
      dataCy: "condition-field-dataset",
    })),
  {
    value: METADATA_FIELD,
    label: "Scientific metadata",
    type: "metadata" as FieldType,
    dataCy: "condition-field-metadata",
  },
];

import { escapeRegExp } from "lodash-es";
import * as Math from "mathjs";
import {
  FilterCondition,
  FilterConditionRelation,
  RangeType,
} from "state-management/models";
import { ConditionConfig } from "state-management/state/user.store";
import {
  DatasetField,
  METADATA_FIELD,
  METADATA_PREFIX,
  getDatasetField,
  getPrefilledFields,
  isMetadataFieldKey,
  toConditionRelation,
} from "./advanced-search.fields";

export interface RelationOption {
  value: FilterConditionRelation;
  label: string;
  symbol: string;
}

export const RELATION_OPTIONS: RelationOption[] = [
  { value: "EQUAL_TO", label: "Equals", symbol: "=" },
  { value: "GREATER_THAN", label: "Greater than", symbol: ">" },
  { value: "LESS_THAN", label: "Less than", symbol: "<" },
  {
    value: "GREATER_THAN_OR_EQUAL",
    label: "Greater than or equal to",
    symbol: "≥",
  },
  {
    value: "LESS_THAN_OR_EQUAL",
    label: "Less than or equal to",
    symbol: "≤",
  },
  { value: "RANGE", label: "Between", symbol: "↔" },
];

const EQUALITY_RELATIONS: FilterConditionRelation[] = [
  "EQUAL_TO",
  "EQUAL_TO_NUMERIC",
  "EQUAL_TO_STRING",
];

// Number(" ") is 0
const isBlank = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "");

// Infinity becomes null in JSON
const isNumeric = (value: unknown): boolean =>
  !isBlank(value) && Number.isFinite(Number(value));

const COMPARISON_RELATIONS: FilterConditionRelation[] = [
  "GREATER_THAN",
  "LESS_THAN",
  "GREATER_THAN_OR_EQUAL",
  "LESS_THAN_OR_EQUAL",
];

export const needsNumber = (condition: FilterCondition): boolean =>
  condition.source !== "dataset" &&
  COMPARISON_RELATIONS.includes(condition.relation);

export const getBounds = (rhs: FilterCondition["rhs"]): (string | number)[] =>
  Array.isArray(rhs) ? rhs : [];

export const isDatasetCondition = (condition: FilterCondition): boolean =>
  condition.source === "dataset";

export const getRangeType = (condition: FilterCondition): RangeType =>
  condition.rangeType ?? (isDatasetCondition(condition) ? "date" : "number");

export const isDateRange = (condition: FilterCondition): boolean =>
  condition.relation === "RANGE" && getRangeType(condition) === "date";

const isValidBound = (condition: FilterCondition, bound: unknown): boolean =>
  !isBlank(bound) &&
  (getRangeType(condition) === "date"
    ? !!startOfDay(String(bound).trim())
    : isNumeric(bound));

export const getText = (rhs: FilterCondition["rhs"]): string =>
  Array.isArray(rhs) ? rhs.join(", ") : String(rhs ?? "");

export function splitValues(rhs: FilterCondition["rhs"]): string[] {
  return (Array.isArray(rhs) ? rhs : getText(rhs).split(","))
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);
}

export function getRelationOption(
  relation: FilterConditionRelation,
): RelationOption {
  const uiRelation = EQUALITY_RELATIONS.includes(relation)
    ? "EQUAL_TO"
    : relation;
  return (
    RELATION_OPTIONS.find((option) => option.value === uiRelation) ??
    RELATION_OPTIONS[0]
  );
}

/** Only older settings have filters that are off. */
export function withoutSwitchedOff(
  configs: ConditionConfig[],
): ConditionConfig[] {
  return configs.filter(({ enabled }) => enabled !== false);
}

export function withoutUnusedFields(
  configs: ConditionConfig[],
): ConditionConfig[] {
  return configs.filter(
    ({ condition }) =>
      !isDatasetCondition(condition) ||
      splitValues(condition.rhs).length > 0 ||
      (condition.lhs !== METADATA_FIELD &&
        getPrefilledFields().some(({ key }) => key === condition.lhs)),
  );
}

const isActive = (config: ConditionConfig): boolean =>
  config.enabled !== false && isConditionComplete(config.condition);

export function getActiveConfigs(
  configs: ConditionConfig[],
): ConditionConfig[] {
  return configs.filter(isActive);
}

export function isConditionComplete(condition: FilterCondition): boolean {
  if (!condition.lhs) return false;
  if (condition.relation === "RANGE") {
    return (
      Array.isArray(condition.rhs) &&
      condition.rhs.some((bound) => isValidBound(condition, bound))
    );
  }
  if (isDatasetCondition(condition)) {
    return condition.relation === "IN"
      ? splitValues(condition.rhs).length > 0
      : getText(condition.rhs).trim() !== "";
  }
  return needsNumber(condition)
    ? isNumeric(condition.rhs)
    : !isBlank(condition.rhs);
}

/** Keeps old and new saved filters the same. */
function withoutDefaults({
  source,
  exclude,
  rangeType,
  ...condition
}: FilterCondition): FilterCondition {
  const isDefault =
    condition.relation !== "RANGE" ||
    rangeType === undefined ||
    rangeType === (source === "dataset" ? "date" : "number");
  return {
    ...condition,
    ...(source === "dataset" && { source }),
    ...(exclude && { exclude }),
    ...(!isDefault && { rangeType }),
  };
}

export function normalizeCondition(
  condition: FilterCondition,
): FilterCondition {
  return withoutDefaults(normalizeValue(condition));
}

function normalizeValue(condition: FilterCondition): FilterCondition {
  const isDataset = isDatasetCondition(condition);
  const unit = isDataset ? "" : condition.unit || "";

  if (condition.relation === "RANGE") {
    const isDate = getRangeType(condition) === "date";
    const convert = isDate ? (bound: unknown) => String(bound).trim() : Number;
    const [min, max] = getBounds(condition.rhs);
    return {
      ...condition,
      rhs: [
        isValidBound(condition, min) ? convert(min) : undefined,
        isValidBound(condition, max) ? convert(max) : undefined,
      ],
      unit: isDate ? "" : unit,
    };
  }

  if (isDataset) {
    return {
      ...condition,
      rhs:
        condition.relation === "IN"
          ? splitValues(condition.rhs)
          : getText(condition.rhs).trim(),
      unit,
    };
  }

  const numeric = isNumeric(condition.rhs);
  const rhs = numeric ? Number(condition.rhs) : condition.rhs;

  if (EQUALITY_RELATIONS.includes(condition.relation)) {
    return {
      ...condition,
      rhs,
      relation: numeric ? "EQUAL_TO_NUMERIC" : "EQUAL_TO_STRING",
      unit: numeric ? unit : "",
    };
  }

  return { ...condition, rhs, unit };
}

export function toActiveConditions(
  configs: ConditionConfig[] = [],
): FilterCondition[] {
  return getActiveConfigs(configs).map(({ condition }) =>
    normalizeCondition(condition),
  );
}

function toConditionValue(
  relation: FilterConditionRelation,
  value: DatasetField["value"],
): FilterCondition["rhs"] {
  const [first = "", second = ""] = value ?? [];
  if (relation === "RANGE") return [first, second];
  return relation === "IN" ? (value ?? "") : first;
}

export function fieldToCondition({
  key,
  relation: fieldRelation,
  value,
  unit,
}: DatasetField): FilterCondition {
  const metadata = key === METADATA_FIELD || isMetadataFieldKey(key);
  const { relation, rangeType } = toConditionRelation(fieldRelation);
  return {
    lhs: metadata ? key.slice(METADATA_PREFIX.length) : key,
    relation,
    rhs: toConditionValue(relation, value),
    unit: unit ?? "",
    source: metadata ? "scientificMetadata" : "dataset",
    ...(rangeType && { rangeType }),
  };
}

export function getConfiguredConditions(): ConditionConfig[] {
  const fields = getPrefilledFields();
  if (!fields.some(({ value }) => value !== undefined)) {
    return [];
  }

  return fields.map((field) => ({ condition: fieldToCondition(field) }));
}

export function describeCondition(condition: FilterCondition): string {
  const description = describeValue(condition);
  return condition.exclude ? `not ${description}` : description;
}

function describeValue(condition: FilterCondition): string {
  const isDataset = isDatasetCondition(condition);
  const label = isDataset
    ? (getDatasetField(condition.lhs)?.label ?? condition.lhs)
    : condition.lhs;
  const unit = !isDataset && condition.unit ? ` ${condition.unit}` : "";

  if (condition.relation === "RANGE") {
    const [min, max] = getBounds(condition.rhs);
    return `${label}: ${isBlank(min) ? "…" : min} – ${isBlank(max) ? "…" : max}${unit}`;
  }

  if (isDataset) {
    return condition.relation === "IN"
      ? `${label}: ${splitValues(condition.rhs).join(", ")}`
      : `${label} contains "${getText(condition.rhs).trim()}"`;
  }

  const { symbol } = getRelationOption(condition.relation);
  return `${condition.lhs} ${symbol} ${condition.rhs}${unit}`;
}

/** The backend stores keys URL-encoded. */
export const metadataPath = (key: string): string =>
  `scientificMetadata.${key.split(".").map(encodeURIComponent).join(".")}`;

export function convertToSIUnit(
  lhs: string,
  rhs: number,
  unit: string,
): { value: number; siUnit: string } {
  try {
    // same as in the backend
    const source = unit.normalize("NFC").replace("Å", "angstrom");
    const si = Math.unit(rhs, source)
      .to(Math.unit(source).toSI().toJSON().unit)
      .toJSON();

    return { value: Number(si.value), siUnit: si.unit };
  } catch (error) {
    console.warn(
      `Could not convert unit "${unit}" for parameter "${lhs}": ${error}`,
    );
    return { value: rhs, siUnit: unit };
  }
}

const MONGO_OPERATORS: Partial<Record<FilterConditionRelation, string>> = {
  EQUAL_TO: "$eq",
  EQUAL_TO_NUMERIC: "$eq",
  EQUAL_TO_STRING: "$eq",
  GREATER_THAN: "$gt",
  LESS_THAN: "$lt",
  GREATER_THAN_OR_EQUAL: "$gte",
  LESS_THAN_OR_EQUAL: "$lte",
};

export function conditionToMongoQuery(
  condition: FilterCondition,
): Record<string, any> {
  const { lhs, rhs, relation, unit } = condition;

  if (!lhs || rhs === null || rhs === undefined) {
    return {};
  }

  const query: Record<string, any> = {};
  const valuePath = unit
    ? `${metadataPath(lhs)}.valueSI`
    : `${metadataPath(lhs)}.value`;

  let queryValue = rhs;
  let queryUnit = unit;

  // text has no SI value
  if (unit && relation !== "RANGE" && isNumeric(rhs)) {
    const converted = convertToSIUnit(lhs, Number(rhs), unit);
    queryValue = converted.value;
    queryUnit = converted.siUnit;
  }

  const operator = MONGO_OPERATORS[relation];

  if (operator) {
    query[valuePath] = { [operator]: queryValue };
  } else if (relation !== "RANGE") {
    console.warn(`Unknown relation type: ${relation}`);
  } else if (Array.isArray(rhs) && rhs.length === 2) {
    const [min, max] = rhs;
    let convertedMin = min;
    let convertedMax = max;

    if (unit) {
      const toSI = (bound: string | number | undefined) =>
        isBlank(bound)
          ? bound
          : convertToSIUnit(lhs, bound as number, unit).value;
      convertedMin = toSI(min);
      convertedMax = toSI(max);
      queryUnit = convertToSIUnit(
        lhs,
        (isBlank(min) ? max : min) as number,
        unit,
      ).siUnit;
    }

    if (!isBlank(convertedMin)) {
      query[valuePath] = { ...query[valuePath], $gte: convertedMin };
    }
    if (!isBlank(convertedMax)) {
      query[valuePath] = { ...query[valuePath], $lte: convertedMax };
    }
  }

  if (queryUnit && query[valuePath]) {
    query[`${metadataPath(lhs)}.unitSI`] = { $eq: queryUnit };
  }
  return query;
}

function datasetConditionToQuery(
  condition: FilterCondition,
): Record<string, unknown> {
  const { lhs, relation, rhs } = condition;
  // $ would be a query operator
  if (!lhs || lhs.startsWith("$")) {
    return {};
  }
  if (relation === "RANGE" && !isDateRange(condition)) {
    return numberRangeToQuery(lhs, condition);
  }
  if (relation === "RANGE") {
    const [from, to] = getBounds(rhs);
    const start = isBlank(from) ? undefined : startOfDay(String(from));
    // includes the end day
    const end = isBlank(to) ? undefined : startOfDay(String(to), 1);
    const range = {
      ...(start && { $gte: { $date: start } }),
      ...(end && { $lt: { $date: end } }),
    };
    return Object.keys(range).length ? { [lhs]: range } : {};
  }

  if (relation === "IN") {
    return { [lhs]: { $in: splitValues(rhs) } };
  }
  return relation === "CONTAINS"
    ? {
        [lhs]: {
          $regex: escapeRegExp(getText(rhs).trim()),
          $options: "i",
        },
      }
    : {};
}

function numberRangeToQuery(
  path: string,
  condition: FilterCondition,
): Record<string, unknown> {
  const [from, to] = getBounds(condition.rhs);
  const range = {
    ...(isNumeric(from) && { $gte: Number(from) }),
    ...(isNumeric(to) && { $lte: Number(to) }),
  };
  return Object.keys(range).length ? { [path]: range } : {};
}

/** Metadata dates are stored as text. */
function metadataDateRangeToQuery(
  condition: FilterCondition,
): Record<string, unknown> {
  const [from, to] = getBounds(condition.rhs);
  const day = (date: unknown, addDays = 0) => {
    if (isBlank(date) || !startOfDay(String(date).trim())) return undefined;
    const [year, month, dayOfMonth] = String(date)
      .trim()
      .split("-")
      .map(Number);
    return new Date(Date.UTC(year, month - 1, dayOfMonth + addDays))
      .toISOString()
      .slice(0, 10);
  };
  const start = day(from);
  const end = day(to, 1);
  const range = {
    ...(start && { $gte: start }),
    ...(end && { $lt: end }),
  };
  return Object.keys(range).length
    ? { [`${metadataPath(condition.lhs)}.value`]: range }
    : {};
}

function startOfDay(date: string, addDays = 0): string | undefined {
  // Date reads the year 26 as 1926
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(date.slice(0, 4)) < 1000) {
    return undefined;
  }
  const [year, month, day] = date.split("-").map(Number);
  const given = new Date(year, month - 1, day);
  // 2026-02-31 would become March 3
  if (given.getMonth() !== month - 1 || given.getDate() !== day) {
    return undefined;
  }
  return new Date(year, month - 1, day + addDays).toISOString();
}

function conditionToExpression(
  condition: FilterCondition,
): Record<string, unknown> {
  const expression = isDatasetCondition(condition)
    ? datasetConditionToQuery(condition)
    : isDateRange(condition)
      ? metadataDateRangeToQuery(condition)
      : conditionToMongoQuery(condition);

  return condition.exclude && Object.keys(expression).length
    ? { $nor: [expression] }
    : expression;
}

export function conditionsToQuery(
  conditions: FilterCondition[],
): Record<string, unknown> {
  const expressions = conditions
    .map(conditionToExpression)
    .filter((expression) => Object.keys(expression).length);

  return expressions.length > 1
    ? { $and: expressions }
    : (expressions[0] ?? {});
}

/** The count fails on `{ $date: x }`. */
export function withPlainDates<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(withPlainDates) as T;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 1 && entries[0][0] === "$date") {
      return entries[0][1] as T;
    }
    return Object.fromEntries(
      entries.map(([key, item]) => [key, withPlainDates(item)]),
    ) as T;
  }
  return value;
}

/** The facets can't exclude and need both bounds of a range. */
export function isPlainConditionList(conditions: FilterCondition[]): boolean {
  return conditions.every(
    (condition) =>
      !isDatasetCondition(condition) &&
      !condition.exclude &&
      condition.relation !== "RANGE",
  );
}

export function toFacetConditions(
  conditions: FilterCondition[],
): Pick<FilterCondition, "lhs" | "relation" | "rhs" | "unit">[] {
  return conditions.map(({ lhs, relation, rhs, unit }) => ({
    lhs,
    relation,
    rhs,
    unit,
  }));
}

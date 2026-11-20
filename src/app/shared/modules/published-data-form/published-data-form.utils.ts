import type { JsonSchema, UISchemaElement } from "@jsonforms/core";
import type { ErrorObject } from "ajv";
import { startCase } from "lodash-es";

export interface SchemaInfo {
  properties: Record<string, JsonSchema>;
  required: string[];
}

export interface MetadataSection {
  index: number;
  keys: string[];
  label: string;
  required: boolean;
}

export interface ReadinessItem {
  label: string;
  done: boolean;
  hint?: string;
}

type LayoutLike = UISchemaElement & {
  scope?: string;
  label?: unknown;
  elements?: UISchemaElement[];
};

// collects top-level properties and required keys, also from allOf parts
export const getSchemaInfo = (schema: JsonSchema | undefined): SchemaInfo => {
  const info: SchemaInfo = { properties: {}, required: [] };

  const visit = (node: JsonSchema | undefined) => {
    if (!node || typeof node !== "object") {
      return;
    }
    Object.assign(info.properties, node.properties ?? {});
    (node.required ?? []).forEach((key) => {
      if (!info.required.includes(key)) {
        info.required.push(key);
      }
    });
    (node.allOf ?? []).forEach(visit);
  };

  visit(schema);
  return info;
};

export const getTopLevelKey = (scope: unknown): string | undefined =>
  typeof scope === "string"
    ? scope.match(/^#\/properties\/([^/]+)/)?.[1]
    : undefined;

const collectKeys = (element: LayoutLike): string[] => {
  const keys = new Set<string>();

  const visit = (el: LayoutLike) => {
    const key = getTopLevelKey(el?.scope);
    if (key) {
      keys.add(key);
      return;
    }
    (el?.elements ?? []).forEach(visit);
  };

  visit(element);
  return [...keys];
};

export const getKeyLabel = (key: string, info: SchemaInfo): string =>
  info.properties[key]?.title || startCase(key);

// one section per root uiSchema element, null when the root has no elements
export const getSections = (
  schema: JsonSchema | undefined,
  uiSchema: UISchemaElement | undefined,
): MetadataSection[] | null => {
  const elements = (uiSchema as LayoutLike | undefined)?.elements;
  if (!Array.isArray(elements)) {
    return null;
  }

  const info = getSchemaInfo(schema);

  return elements.map((element: LayoutLike, index) => {
    const keys = collectKeys(element);
    const label =
      typeof element.label === "string" && element.label
        ? element.label
        : keys.length
          ? getKeyLabel(keys[0], info)
          : "";

    return {
      index,
      keys,
      label,
      required: keys.some((key) => info.required.includes(key)),
    };
  });
};

export const hasData = (value: unknown): boolean => {
  if (value === undefined || value === null || value === "") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === "object") {
    return Object.values(value).some(hasData);
  }
  return true;
};

export const isSectionShown = (
  section: MetadataSection,
  shownKeys: Set<string>,
): boolean =>
  section.keys.length === 0 || section.keys.some((key) => shownKeys.has(key));

export const filterUiSchema = (
  uiSchema: UISchemaElement,
  sections: MetadataSection[],
  shownKeys: Set<string>,
): UISchemaElement => {
  const layout = uiSchema as LayoutLike;

  return {
    ...layout,
    elements: layout.elements.filter((_, index) =>
      isSectionShown(sections[index], shownKeys),
    ),
  } as UISchemaElement;
};

// top-level metadata property an ajv error belongs to
export const getErrorKey = (error: ErrorObject): string | undefined => {
  const fromPath = (error.instancePath ?? "").split("/")[1];
  if (fromPath) {
    return fromPath;
  }
  const missing = error.params?.["missingProperty"];
  return typeof missing === "string" ? missing : undefined;
};

const getHint = (
  schema: JsonSchema | undefined,
  value: unknown,
  errors: ErrorObject[],
): string => {
  if (!hasData(value)) {
    return schema?.type === "array" ? "Add at least one" : "Not filled in";
  }

  const fields = new Set(
    errors.map(
      (error) =>
        `${error.instancePath}/${error.params?.["missingProperty"] ?? ""}`,
    ),
  ).size;

  return fields === 1 ? "1 field left" : `${fields} fields left`;
};

export const getReadiness = (input: {
  title?: string;
  abstract?: string;
  schema?: JsonSchema;
  metadata?: Record<string, unknown>;
  errors?: ErrorObject[];
}): ReadinessItem[] => {
  const info = getSchemaInfo(input.schema);
  const metadata = input.metadata ?? {};
  const byKey = new Map<string, ErrorObject[]>();
  const unassigned: ErrorObject[] = [];

  (input.errors ?? []).forEach((error) => {
    const key = getErrorKey(error);
    if (!key) {
      unassigned.push(error);
      return;
    }
    byKey.set(key, [...(byKey.get(key) ?? []), error]);
  });

  const items: ReadinessItem[] = [
    { label: "Title", done: !!input.title?.trim() },
    { label: "Abstract", done: !!input.abstract?.trim() },
  ];

  // required keys first, then any other key that has errors
  const keys = [
    ...info.required,
    ...[...byKey.keys()].filter((key) => !info.required.includes(key)),
  ];

  keys.forEach((key) => {
    const errors = byKey.get(key) ?? [];
    items.push({
      label: getKeyLabel(key, info),
      done: errors.length === 0,
      hint: errors.length
        ? getHint(info.properties[key], metadata[key], errors)
        : undefined,
    });
  });

  if (unassigned.length) {
    items.push({
      label: "Metadata",
      done: false,
      hint: unassigned[0].message,
    });
  }

  return items.map((item) =>
    item.done || item.hint ? item : { ...item, hint: "Not filled in" },
  );
};

// picked from the DataCite definition of each property
const SECTION_ICONS: Record<string, string> = {
  creators: "groups",
  contributors: "handshake",
  publisher: "account_balance",
  subjects: "sell",
  dates: "event",
  language: "translate",
  alternateIdentifiers: "fingerprint",
  relatedIdentifiers: "link",
  sizes: "straighten",
  formats: "insert_drive_file",
  rightsList: "copyright",
  descriptions: "subject",
  geoLocations: "place",
  fundingReferences: "payments",
  relatedItems: "hub",
  titles: "title",
  nameIdentifiers: "badge",
  affiliation: "apartment",
};

// icon shown next to a section title
export const getSectionIcon = (key: string | undefined): string =>
  (key && SECTION_ICONS[key]) || "list_alt";

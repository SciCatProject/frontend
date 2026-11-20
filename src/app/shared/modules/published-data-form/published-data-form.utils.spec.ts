import type { JsonSchema, UISchemaElement } from "@jsonforms/core";
import type { ErrorObject } from "ajv";
import {
  filterUiSchema,
  getErrorKey,
  getReadiness,
  getSchemaInfo,
  getSections,
  hasData,
} from "./published-data-form.utils";

const schema: JsonSchema = {
  allOf: [
    {},
    {
      type: "object",
      required: ["creators", "publisher"],
      properties: {
        creators: { type: "array", title: "Creators" },
        publisher: { type: "object", title: "Publisher" },
        contributors: { type: "array" },
        language: { type: "string", title: "Language" },
      },
    },
  ],
};

const uiSchema = {
  type: "VerticalLayout",
  elements: [
    {
      type: "AccordionArrayLayout",
      scope: "#/properties/creators",
      options: {
        detail: {
          type: "VerticalLayout",
          elements: [{ type: "Control", scope: "#/properties/name" }],
        },
      },
    },
    { type: "Control", scope: "#/properties/publisher" },
    { type: "AccordionArrayLayout", scope: "#/properties/contributors" },
    { type: "Control", scope: "#/properties/language" },
    { type: "Label", text: "Note" },
  ],
} as unknown as UISchemaElement;

const error = (instancePath: string, missingProperty?: string) =>
  ({
    instancePath,
    keyword: missingProperty ? "required" : "type",
    params: missingProperty ? { missingProperty } : {},
    schemaPath: "#",
    message: "is invalid",
  }) as ErrorObject;

describe("published-data-form utils", () => {
  describe("getSchemaInfo", () => {
    it("should collect properties and required keys from allOf parts", () => {
      const info = getSchemaInfo(schema);

      expect(info.required).toEqual(["creators", "publisher"]);
      expect(Object.keys(info.properties)).toEqual([
        "creators",
        "publisher",
        "contributors",
        "language",
      ]);
    });

    it("should return empty info for an undefined schema", () => {
      expect(getSchemaInfo(undefined)).toEqual({
        properties: {},
        required: [],
      });
    });
  });

  describe("getSections", () => {
    it("should build one section per root element", () => {
      const sections = getSections(schema, uiSchema);

      expect(sections.map((section) => section.label)).toEqual([
        "Creators",
        "Publisher",
        "Contributors",
        "Language",
        "",
      ]);
      expect(sections.map((section) => section.required)).toEqual([
        true,
        true,
        false,
        false,
        false,
      ]);
    });

    it("should not read scopes from the detail of a control", () => {
      expect(getSections(schema, uiSchema)[0].keys).toEqual(["creators"]);
    });

    it("should return null when the root has no elements", () => {
      const control = {
        type: "Control",
        scope: "#/properties/creators",
      } as unknown as UISchemaElement;

      expect(getSections(schema, control)).toBeNull();
      expect(getSections(schema, undefined)).toBeNull();
    });
  });

  describe("hasData", () => {
    it("should treat empty values as no data", () => {
      [undefined, null, "", [], {}, { name: "" }].forEach((value) =>
        expect(hasData(value)).toBeFalse(),
      );
    });

    it("should treat filled values as data", () => {
      [0, false, "x", [{}], { name: "x" }].forEach((value) =>
        expect(hasData(value)).toBeTrue(),
      );
    });
  });

  describe("filterUiSchema", () => {
    it("should keep shown sections and elements without a scope", () => {
      const sections = getSections(schema, uiSchema);

      const filtered = filterUiSchema(
        uiSchema,
        sections,
        new Set(["creators", "language"]),
      ) as unknown as { elements: { scope?: string; type: string }[] };

      expect(
        filtered.elements.map((element) => element.scope ?? element.type),
      ).toEqual(["#/properties/creators", "#/properties/language", "Label"]);
    });
  });

  describe("getErrorKey", () => {
    it("should use the first segment of the instance path", () => {
      expect(getErrorKey(error("/creators/0/name"))).toEqual("creators");
    });

    it("should use the missing property for root level errors", () => {
      expect(getErrorKey(error("", "publisher"))).toEqual("publisher");
    });

    it("should return undefined for other root level errors", () => {
      expect(getErrorKey(error(""))).toBeUndefined();
    });
  });

  describe("getReadiness", () => {
    it("should list title, abstract and required metadata", () => {
      const items = getReadiness({
        title: "Title",
        abstract: " ",
        schema,
        metadata: { publisher: { publisherIdentifier: "x" } },
        errors: [error("", "creators"), error("/publisher", "name")],
      });

      expect(items).toEqual([
        { label: "Title", done: true },
        { label: "Abstract", done: false, hint: "Not filled in" },
        { label: "Creators", done: false, hint: "Add at least one" },
        { label: "Publisher", done: false, hint: "1 field left" },
      ]);
    });

    it("should mark required metadata as done when it has no errors", () => {
      const items = getReadiness({
        title: "Title",
        abstract: "Abstract",
        schema,
        metadata: {},
        errors: [],
      });

      expect(items.every((item) => item.done)).toBeTrue();
    });

    it("should list optional metadata that has errors", () => {
      const items = getReadiness({
        title: "Title",
        abstract: "Abstract",
        schema,
        metadata: { contributors: [{}] },
        errors: [
          error("/contributors/0", "name"),
          error("/contributors/0", "contributorType"),
        ],
      });

      expect(items[items.length - 1]).toEqual({
        label: "Contributors",
        done: false,
        hint: "2 fields left",
      });
    });

    it("should only list title and abstract without a schema", () => {
      const items = getReadiness({ title: "", abstract: "" });

      expect(items.map((item) => item.label)).toEqual(["Title", "Abstract"]);
    });
  });
});

import { formatPublishedDataValidationError } from "./published-data-validation-error";

describe("formatPublishedDataValidationError", () => {
  const errors = [
    {
      instancePath: "",
      keyword: "required",
      params: { missingProperty: "publisher" },
      message: "must have required property 'publisher'",
    },
    {
      instancePath: "/creators/0/name",
      keyword: "type",
      message: "must be string",
    },
    {
      instancePath: "/publicationYear",
      keyword: "minimum",
      message: "must be >= 1900",
    },
  ];
  const expected =
    "Invalid metadata rejected: metadata.publisher: must have required property 'publisher'; metadata.creators[0].name: must be string; metadata.publicationYear: must be >= 1900";

  it("lists missing, nested and invalid-valued properties from raw AJV errors", () => {
    expect(formatPublishedDataValidationError(errors)).toBe(expected);
  });

  it("supports errors wrapped in a NestJS message", () => {
    expect(
      formatPublishedDataValidationError({ statusCode: 400, message: errors }),
    ).toBe(expected);
  });

  it("includes nested missing properties and unexpected properties", () => {
    expect(
      formatPublishedDataValidationError([
        {
          ...errors[0],
          instancePath: "/publisher",
          params: { missingProperty: "name" },
          message: "must have required property 'name'",
        },
        {
          instancePath: "/publisher",
          keyword: "additionalProperties",
          params: { additionalProperty: "unknown" },
          message: "must NOT have additional properties",
        },
      ]),
    ).toBe(
      "Invalid metadata rejected: metadata.publisher.name: must have required property 'name'; metadata.publisher.unknown: must NOT have additional properties",
    );
  });

  it("decodes JSON pointer escapes and removes duplicate details", () => {
    const error = {
      instancePath: "/a~1b~0c",
      keyword: "type",
      message: "must be string",
    };
    expect(formatPublishedDataValidationError([error, error])).toBe(
      "Invalid metadata rejected: metadata.a/b~c: must be string",
    );
  });

  it("labels errors applying to the entire metadata object", () => {
    expect(
      formatPublishedDataValidationError([
        { instancePath: "", keyword: "type", message: "must be object" },
      ]),
    ).toBe("Invalid metadata rejected: metadata: must be object");
  });

  for (const body of [
    null,
    [],
    { message: "Forbidden" },
    { message: "SESSION_EXPIRED" },
    { message: ["title must be a string"] },
    [null],
    [{ property: "title" }],
  ]) {
    it(`does not reclassify non-AJV errors: ${JSON.stringify(body)}`, () => {
      expect(formatPublishedDataValidationError(body)).toBeUndefined();
    });
  }
});

import {
  DATASET_FIELDS,
  FIELD_TYPES,
  METADATA_FIELD,
  getDatasetField,
  getDatasetFields,
  getFieldOptions,
  getPrefilledFields,
  isMetadataFieldKey,
  setDatasetFields,
} from "./advanced-search.fields";

describe("condition filter fields", () => {
  it("should give every dataset field a unique key and a label", () => {
    const keys = DATASET_FIELDS.map(({ key }) => key);

    expect(new Set(keys).size).toBe(keys.length);
    expect(DATASET_FIELDS.every(({ label }) => !!label)).toBeTrue();
  });

  it("should have the fields of the old filter without the group, and the run number", () => {
    expect(DATASET_FIELDS.map(({ label }) => label)).toEqual([
      "Location",
      "PID",
      "Type",
      "Keywords",
      "Creation time",
      "Run number",
    ]);
  });

  it("should find a dataset field by its key", () => {
    expect(getDatasetField("creationTime").relation).toBe("DATE_RANGE");
    expect(getDatasetField("unknown")).toBeUndefined();
  });

  it("should list all fields in their order, with scientific metadata last", () => {
    const options = getFieldOptions(DATASET_FIELDS);

    expect(options.length).toBe(DATASET_FIELDS.length + 1);
    expect(options.map(({ value }) => value)).toEqual([
      ...DATASET_FIELDS.map(({ key }) => key),
      METADATA_FIELD,
    ]);
  });

  it("should keep the order of the config", () => {
    setDatasetFields([
      { key: "runNumber", relation: "CONTAINS" },
      { key: "creationTime", relation: "DATE_RANGE" },
      { key: "keywords", relation: "IN" },
    ]);

    expect(
      getFieldOptions(getDatasetFields())
        .map(({ value }) => value)
        .slice(0, 3),
    ).toEqual(["runNumber", "creationTime", "keywords"]);
    setDatasetFields();
  });

  it("should give every field one of the kinds of filter, each with an icon", () => {
    const options = getFieldOptions(DATASET_FIELDS);
    const kinds = new Set(options.map(({ type }) => type));

    expect(kinds).toEqual(new Set(["text", "list", "date", "metadata"]));
    expect(
      Object.values(FIELD_TYPES).every(({ icon, label }) => icon && label),
    ).toBeTrue();
    expect(options.find(({ value }) => value === "keywords").type).toBe("list");
    expect(options.find(({ value }) => value === "runNumber").type).toBe(
      "text",
    );
    expect(options.find(({ value }) => value === "creationTime").type).toBe(
      "date",
    );
    expect(options.find(({ value }) => value === METADATA_FIELD).type).toBe(
      "metadata",
    );
  });

  describe("fields of the config", () => {
    afterEach(() => setDatasetFields());

    it("should only decide the rows, all fields can still be picked", () => {
      setDatasetFields([
        { key: "ownField", relation: "CONTAINS" },
        { key: "pid", relation: "CONTAINS" },
        { key: "pid", relation: "CONTAINS" },
      ]);

      const keys = getDatasetFields().map(({ key }) => key);

      expect(keys.slice(0, 2)).toEqual(["ownField", "pid"]);
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys.length).toBe(DATASET_FIELDS.length + 1);
      expect(getDatasetField("pid").relation).toBe("CONTAINS");
    });

    it("should take the labels from the localization, then from the defaults, then the key", () => {
      setDatasetFields(
        [
          { key: "runNumber", relation: "CONTAINS" },
          { key: "keywords", relation: "IN" },
          { key: "ownField", relation: "CONTAINS" },
        ],
        { runNumber: "Run Number" },
      );

      expect(getPrefilledFields().map(({ label }) => label)).toEqual([
        "Run Number",
        "Keywords",
        "ownField",
      ]);
    });

    it("should localize the labels of the defaults too", () => {
      setDatasetFields(undefined, { creationTime: "Created" });

      expect(getDatasetField("creationTime").label).toBe("Created");
      expect(getDatasetField("keywords").label).toBe("Keywords");
    });

    it("should prefill the fields of the config, in its order", () => {
      setDatasetFields([
        { key: "runNumber", relation: "CONTAINS" },
        { key: "keywords", relation: "IN" },
        { key: "pid", relation: "IN" },
      ]);

      expect(getPrefilledFields().map(({ key }) => key)).toEqual([
        "runNumber",
        "keywords",
        "pid",
      ]);
    });

    it("should prefill nothing without fields in the config, the defaults are offered", () => {
      for (const fields of [undefined, []]) {
        setDatasetFields([{ key: "runNumber", relation: "IN" }]);
        setDatasetFields(fields);

        expect(getPrefilledFields()).toEqual([]);
        expect(getDatasetFields()).toEqual(DATASET_FIELDS);
      }
    });

    it("should take scientific metadata with dots, its operator, value and unit", () => {
      setDatasetFields(
        [
          {
            key: "scientificMetadata.detector.distance",
            relation: "GREATER_THAN",
            value: 5,
            unit: "mm",
          },
          { key: "scientificMetadata.thickness" },
          { key: "scientificMetadata.speed", relation: "IN" as never },
        ],
        { "scientificMetadata.thickness.value": "Thickness" },
      );

      expect(getPrefilledFields()).toEqual([
        {
          key: "scientificMetadata.detector.distance",
          label: "detector.distance",
          relation: "GREATER_THAN",
          value: 5,
          unit: "mm",
        },
        {
          key: "scientificMetadata.thickness",
          label: "Thickness",
          relation: "EQUAL_TO",
        },
        {
          key: "scientificMetadata.speed",
          label: "speed",
          relation: "EQUAL_TO",
        },
      ]);
    });

    it("should take the prefix of scientific metadata in any case", () => {
      setDatasetFields([
        {
          key: "scientificmetadata.Detector.distance",
          relation: "NUMBER_RANGE",
        },
      ]);

      expect(getPrefilledFields()[0].key).toBe(
        "scientificMetadata.Detector.distance",
      );
      expect(isMetadataFieldKey("SCIENTIFICMETADATA.a")).toBeTrue();
    });

    it("should not list the fields of scientific metadata in the dropdown, they are rows of its kind", () => {
      setDatasetFields([
        { key: "scientificMetadata.thickness", relation: "NUMBER_RANGE" },
        { key: "creationTime", relation: "DATE_RANGE" },
      ]);

      const options = getFieldOptions(getDatasetFields());

      expect(options[0].value).toBe("creationTime");
      expect(options.length).toBe(DATASET_FIELDS.length + 1);
      expect(
        options.filter(({ type }) => type === "metadata").map((o) => o.value),
      ).toEqual([METADATA_FIELD]);
      expect(isMetadataFieldKey("scientificMetadata.a")).toBeTrue();
      expect(isMetadataFieldKey("scientificMetadata")).toBeFalse();
    });

    it("should list scientific metadata once, also when the config has it", () => {
      for (const key of [
        "scientificMetadata",
        "scientificmetadata",
        "scientificMetadata.",
      ]) {
        setDatasetFields([{ key, relation: "NUMBER_RANGE", value: "1, 2" }], {
          scientificMetadata: "Scientific Metadata",
        });

        expect(getFieldOptions(getDatasetFields()).map((o) => o.value))
          .withContext(key)
          .toEqual([...DATASET_FIELDS.map((f) => f.key), METADATA_FIELD]);
        expect(getPrefilledFields().map((field) => [field.key, field.value]))
          .withContext(key)
          .toEqual([[METADATA_FIELD, undefined]]);
      }
    });

    it("should read a range that is written as a text", () => {
      setDatasetFields([
        {
          key: "creationTime",
          relation: "DATE_RANGE",
          value: "2026-01-01, 2026-02-01",
        },
        { key: "startTime", relation: "DATE_RANGE", value: "2026-01-01" },
        { key: "endTime", relation: "DATE_RANGE", value: ", 2026-02-01" },
        {
          key: "scientificMetadata.thickness",
          relation: "NUMBER_RANGE",
          value: 5,
        },
        {
          key: "scientificMetadata.speed",
          relation: "NUMBER_RANGE",
          value: [1, 3],
        },
      ]);

      expect(getPrefilledFields().map(({ value }) => value)).toEqual([
        ["2026-01-01", "2026-02-01"],
        ["2026-01-01", ""],
        ["", "2026-02-01"],
        ["5", ""],
        [1, 3],
      ]);
    });

    it("should take an empty value as none, the admin form saves them", () => {
      for (const value of ["", "  ", [], ["", ""], null]) {
        setDatasetFields([{ key: "keywords", relation: "IN", value }]);

        expect("value" in getPrefilledFields()[0])
          .withContext(JSON.stringify(value))
          .toBeFalse();
      }
    });

    it("should keep 0 as a value", () => {
      setDatasetFields([
        { key: "scientificMetadata.speed", relation: "GREATER_THAN", value: 0 },
      ]);

      expect(getPrefilledFields()[0].value).toBe(0);
    });

    it("should keep the value of a dataset field", () => {
      setDatasetFields([
        { key: "keywords", relation: "IN", value: ["neutron"] },
      ]);

      expect(getDatasetField("keywords").value).toEqual(["neutron"]);
    });

    it("should not take RANGE as the relation of a field, it has to say what it compares", () => {
      const warn = spyOn(console, "warn");
      setDatasetFields([
        { key: "runNumber", relation: "RANGE" as never },
        { key: "scientificMetadata.speed", relation: "RANGE" as never },
        { key: "creationTime", relation: "DATE_RANGE" },
        { key: "size", relation: "NUMBER_RANGE" },
      ]);

      expect(getPrefilledFields().map(({ key }) => key)).toEqual([
        "creationTime",
        "size",
      ]);
      expect(warn).toHaveBeenCalledTimes(2);
    });

    it("should give a field the kind of its range, a date picker or min and max", () => {
      setDatasetFields([
        { key: "creationTime", relation: "DATE_RANGE" },
        { key: "runNumber", relation: "NUMBER_RANGE" },
      ]);

      expect(
        getFieldOptions(getDatasetFields())
          .map(({ type }) => type)
          .slice(0, 2),
      ).toEqual(["date", "number"]);
    });

    it("should take the kind of range for scientific metadata too", () => {
      setDatasetFields([
        { key: "scientificMetadata.start", relation: "DATE_RANGE" },
        { key: "scientificMetadata.speed", relation: "NUMBER_RANGE" },
      ]);

      expect(getPrefilledFields().map(({ relation }) => relation)).toEqual([
        "DATE_RANGE",
        "NUMBER_RANGE",
      ]);
    });

    it("should fall back to the defaults without a config", () => {
      setDatasetFields([{ key: "pid", relation: "IN" }]);

      [undefined, null, [], "fields" as never].forEach((fields) => {
        setDatasetFields(fields);

        expect(getDatasetFields()).toEqual(DATASET_FIELDS);
      });
    });

    it("should ignore the spaces around a key", () => {
      setDatasetFields([
        { key: " keywords ", relation: "IN" },
        { key: " scientificMetadata.temp ", relation: "EQUAL_TO" },
        { key: " scientificMetadata ", relation: "EQUAL_TO" },
      ]);

      expect(getPrefilledFields().map(({ key }) => key)).toEqual([
        "keywords",
        "scientificMetadata.temp",
        "scientificMetadata",
      ]);
    });

    it("should leave out a field without key or with an unknown relation", () => {
      setDatasetFields([
        { key: "runNumber", relation: "IN" },
        { relation: "IN" },
        { key: 5 as never, relation: "IN" },
        { key: " ", relation: "IN" },
        { key: "$where", relation: "IN" },
        { key: "size", relation: "GREATER_THAN" as never },
      ]);

      expect(getPrefilledFields()).toEqual([
        { key: "runNumber", label: "Run number", relation: "IN" },
      ]);
    });

    it("should not take a name every object has as a relation", () => {
      setDatasetFields([
        { key: "pid", relation: "toString" as never },
        { key: "keywords", relation: "IN" },
      ]);

      expect(getPrefilledFields().map(({ key }) => key)).toEqual(["keywords"]);
    });

    it("should fall back to the defaults when no field is valid", () => {
      setDatasetFields([{ relation: "IN" }]);

      expect(getDatasetFields()).toEqual(DATASET_FIELDS);
    });
  });

  it("should only list scientific metadata without dataset fields", () => {
    expect(getFieldOptions([]).map(({ value }) => value)).toEqual([
      METADATA_FIELD,
    ]);
  });
});

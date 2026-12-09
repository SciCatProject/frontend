import { FilterCondition } from "state-management/models";
import { setDatasetFields } from "./advanced-search.fields";
import { ConditionConfig } from "state-management/state/user.store";
import {
  conditionsToQuery,
  describeCondition,
  getConfiguredConditions,
  getRangeType,
  getRelationOption,
  isConditionComplete,
  metadataPath,
  isPlainConditionList,
  normalizeCondition,
  splitValues,
  toActiveConditions,
  withoutSwitchedOff,
  withoutUnusedFields,
  toFacetConditions,
  withPlainDates,
} from "./advanced-search.utils";

const condition = (
  overrides: Partial<FilterCondition> = {},
): FilterCondition => ({
  lhs: "temperature",
  relation: "EQUAL_TO",
  rhs: "20",
  unit: "",
  ...overrides,
});

const datasetCondition = (
  overrides: Partial<FilterCondition> = {},
): FilterCondition =>
  condition({
    lhs: "keywords",
    relation: "IN",
    rhs: "beam, test",
    source: "dataset",
    ...overrides,
  });

describe("condition filter utils", () => {
  describe("splitValues", () => {
    it("should split a typed list and leave out empty values", () => {
      expect(splitValues("beam, test,, ")).toEqual(["beam", "test"]);
    });

    it("should keep a list as it is", () => {
      expect(splitValues(["a", "b"])).toEqual(["a", "b"]);
      expect(splitValues(["neutron, polarised", " "])).toEqual([
        "neutron, polarised",
      ]);
    });
  });

  describe("isConditionComplete", () => {
    it("should need a field and a value", () => {
      expect(isConditionComplete(condition())).toBeTrue();
      expect(isConditionComplete(condition({ rhs: "" }))).toBeFalse();
      expect(isConditionComplete(condition({ lhs: "" }))).toBeFalse();
    });

    it("should take spaces only as no value", () => {
      expect(isConditionComplete(condition({ rhs: "   " }))).toBeFalse();
      expect(
        isConditionComplete(condition({ relation: "RANGE", rhs: [" ", ""] })),
      ).toBeFalse();
    });

    it("should accept a range with one bound", () => {
      const range = (rhs: (string | number)[]) =>
        condition({ relation: "RANGE", rhs });

      expect(isConditionComplete(range(["1", ""]))).toBeTrue();
      expect(isConditionComplete(range(["", "9"]))).toBeTrue();
      expect(isConditionComplete(range(["", ""]))).toBeFalse();
    });

    it("should need a value in the list of a dataset field", () => {
      expect(isConditionComplete(datasetCondition())).toBeTrue();
      expect(isConditionComplete(datasetCondition({ rhs: " , " }))).toBeFalse();
    });

    it("should need text for a dataset field that contains text", () => {
      const contains = datasetCondition({ relation: "CONTAINS", rhs: "ref" });

      expect(isConditionComplete(contains)).toBeTrue();
      expect(isConditionComplete({ ...contains, rhs: "  " })).toBeFalse();
    });

    it("should need a number for greater and less than, equals also takes text", () => {
      const compare = (relation: FilterCondition["relation"], rhs: string) =>
        isConditionComplete(condition({ relation, rhs, unit: "mm" }));

      for (const relation of [
        "GREATER_THAN",
        "LESS_THAN",
        "GREATER_THAN_OR_EQUAL",
        "LESS_THAN_OR_EQUAL",
      ] as const) {
        expect(compare(relation, "5")).withContext(relation).toBeTrue();
        expect(compare(relation, "abc")).withContext(relation).toBeFalse();
        expect(compare(relation, "NaN")).withContext(relation).toBeFalse();
      }
      expect(compare("EQUAL_TO", "abc")).toBeTrue();
      expect(compare("EQUAL_TO", "5")).toBeTrue();
    });
  });

  describe("date range of a dataset field", () => {
    const dates = (rhs: (string | undefined)[], overrides = {}) =>
      datasetCondition({
        lhs: "creationTime",
        relation: "RANGE",
        rhs,
        ...overrides,
      });

    it("should be complete with one date", () => {
      expect(isConditionComplete(dates(["2026-01-01", ""]))).toBeTrue();
      expect(isConditionComplete(dates(["", "2026-02-01"]))).toBeTrue();
      expect(isConditionComplete(dates(["", ""]))).toBeFalse();
    });

    it("should keep the dates and leave out the empty one", () => {
      expect(normalizeCondition(dates(["2026-01-01", ""]))).toEqual(
        dates(["2026-01-01", undefined]),
      );
    });

    it("should describe the range with an open end", () => {
      expect(describeCondition(dates(["2026-01-01", "2026-02-01"]))).toBe(
        "Creation time: 2026-01-01 – 2026-02-01",
      );
      expect(describeCondition(dates(["2026-01-01", undefined]))).toBe(
        "Creation time: 2026-01-01 – …",
      );
    });

    it("should query from the start of the first day to the end of the last day", () => {
      expect(conditionsToQuery([dates(["2026-01-01", "2026-01-31"])])).toEqual({
        creationTime: {
          $gte: { $date: new Date(2026, 0, 1).toISOString() },
          $lt: { $date: new Date(2026, 1, 1).toISOString() },
        },
      });
    });

    it("should leave out the next midnight, the end day is the last one", () => {
      const { creationTime } = conditionsToQuery([
        dates(["", "2026-01-31"]),
      ]) as { creationTime: Record<string, unknown> };
      expect(creationTime).toEqual({
        $lt: { $date: new Date(2026, 1, 1).toISOString() },
      });
      expect(creationTime["$lte"]).toBeUndefined();
    });

    it("should leave out a bound that is not a date instead of failing", () => {
      expect(() => conditionsToQuery([dates(["bad-date", ""])])).not.toThrow();
      expect(conditionsToQuery([dates(["bad-date", ""])])).toEqual({});
      expect(conditionsToQuery([dates(["bad-date", "2026-01-31"])])).toEqual({
        creationTime: { $lt: { $date: new Date(2026, 1, 1).toISOString() } },
      });
    });

    it("should give the count plain dates", () => {
      expect(
        withPlainDates<unknown>({
          $and: [{ creationTime: { $gte: { $date: "2026-01-01" } } }, { a: 1 }],
        }),
      ).toEqual({ $and: [{ creationTime: { $gte: "2026-01-01" } }, { a: 1 }] });
    });

    it("should query with one date only", () => {
      expect(conditionsToQuery([dates(["", "2026-01-31"])])).toEqual({
        creationTime: { $lt: { $date: new Date(2026, 1, 1).toISOString() } },
      });
      expect(conditionsToQuery([dates(["", ""])])).toEqual({});
    });
  });

  describe("normalizeCondition", () => {
    it("should turn numeric equality into numeric equality", () => {
      expect(normalizeCondition(condition({ unit: "cm" }))).toEqual(
        condition({ relation: "EQUAL_TO_NUMERIC", rhs: 20, unit: "cm" }),
      );
    });

    it("should turn text equality into string equality without a unit", () => {
      expect(
        normalizeCondition(condition({ rhs: "hello", unit: "cm" })),
      ).toEqual(
        condition({ relation: "EQUAL_TO_STRING", rhs: "hello", unit: "" }),
      );
    });

    it("should convert numbers for the other operators", () => {
      expect(
        normalizeCondition(condition({ relation: "GREATER_THAN", rhs: "3.5" })),
      ).toEqual(condition({ relation: "GREATER_THAN", rhs: 3.5 }));
    });

    it("should convert the bounds of a range and keep missing ones empty", () => {
      expect(
        normalizeCondition(condition({ relation: "RANGE", rhs: ["1", ""] })),
      ).toEqual(condition({ relation: "RANGE", rhs: [1, undefined] }));
    });

    it("should turn the values of a dataset field into a list", () => {
      expect(normalizeCondition(datasetCondition())).toEqual(
        datasetCondition({ rhs: ["beam", "test"] }),
      );
    });

    it("should keep the text of a dataset field and drop its unit", () => {
      expect(
        normalizeCondition(
          datasetCondition({
            relation: "CONTAINS",
            rhs: " ref, 1 ",
            unit: "cm",
          }),
        ),
      ).toEqual(
        datasetCondition({ relation: "CONTAINS", rhs: "ref, 1", unit: "" }),
      );
    });

    it("should leave out the defaults and keep what differs", () => {
      const normalized = normalizeCondition(
        condition({
          source: "scientificMetadata",
          exclude: false,
        }),
      );
      expect("source" in normalized).toBeFalse();
      expect("exclude" in normalized).toBeFalse();

      expect(normalizeCondition(condition({ exclude: true }))).toEqual(
        jasmine.objectContaining({ exclude: true }),
      );
    });
  });

  describe("withoutSwitchedOff", () => {
    const config = (enabled?: boolean): ConditionConfig => ({
      condition: condition(),
      ...(enabled !== undefined && { enabled }),
    });

    it("should leave out only what older settings switched off", () => {
      const [missing, on, off] = [config(), config(true), config(false)];

      expect(withoutSwitchedOff([missing, on, off])).toEqual([missing, on]);
    });
  });

  describe("withoutUnusedFields", () => {
    afterEach(() => setDatasetFields());

    const saved: ConditionConfig[] = [
      { condition: datasetCondition({ rhs: "beam" }) },
      { condition: datasetCondition({ lhs: "pid", rhs: "" }) },
      {
        condition: datasetCondition({
          lhs: "creationTime",
          relation: "RANGE",
          rhs: ["", ""],
        }),
      },
      { condition: condition({ rhs: "" }) },
    ];
    const kept = () =>
      withoutUnusedFields(saved).map((config) => config.condition.lhs);

    it("should leave out empty dataset fields without a config", () => {
      setDatasetFields([]);

      expect(kept()).toEqual(["keywords", "temperature"]);
    });

    it("should leave out scientific metadata that was saved as a dataset field", () => {
      setDatasetFields([{ key: "scientificMetadata" }]);
      const lhs = "scientificMetadata";

      expect(
        withoutUnusedFields([
          { condition: datasetCondition({ lhs, rhs: "" }) },
        ]),
      ).toEqual([]);
    });

    it("should keep the empty fields of the config", () => {
      setDatasetFields([{ key: "pid", relation: "IN" }]);

      expect(kept()).toEqual(["keywords", "pid", "temperature"]);
    });
  });

  describe("toActiveConditions", () => {
    const config = (
      overrides: Partial<ConditionConfig> & { rhs?: string } = {},
    ): ConditionConfig => ({
      condition: condition({ rhs: overrides.rhs ?? "20" }),
      ...overrides,
    });

    it("should keep conditions that have a value, normalized, without them saying they are on", () => {
      expect(toActiveConditions([config()])).toEqual([
        condition({ relation: "EQUAL_TO_NUMERIC", rhs: 20 }),
      ]);
      expect(toActiveConditions([config({ enabled: true })]).length).toBe(1);
    });

    it("should skip conditions that older settings switched off, and empty ones", () => {
      expect(
        toActiveConditions([config({ enabled: false }), config({ rhs: "" })]),
      ).toEqual([]);
    });

    it("should cope with missing configs", () => {
      expect(toActiveConditions(undefined)).toEqual([]);
    });
  });

  describe("getRelationOption", () => {
    it("should share one option between the equality variants", () => {
      expect(getRelationOption("EQUAL_TO_NUMERIC").value).toBe("EQUAL_TO");
      expect(getRelationOption("EQUAL_TO_STRING").value).toBe("EQUAL_TO");
      expect(getRelationOption("LESS_THAN").symbol).toBe("<");
    });
  });

  describe("getConfiguredConditions", () => {
    afterEach(() => setDatasetFields());

    it("should keep the blank row of scientific metadata next to a field with a value", () => {
      setDatasetFields([
        { key: "scientificMetadata" },
        { key: "keywords", relation: "IN", value: "beam" },
      ]);

      const configs = getConfiguredConditions();

      expect(configs.map((config) => config.condition.lhs)).toEqual([
        "",
        "keywords",
      ]);
      expect(configs[0].condition.source).toBe("scientificMetadata");
      expect(toActiveConditions(configs).length).toBe(1);
      setDatasetFields();
    });

    it("should be empty without fields of the config or without a value", () => {
      expect(getConfiguredConditions()).toEqual([]);

      setDatasetFields([{ key: "pid", relation: "IN" }]);

      expect(getConfiguredConditions()).toEqual([]);
    });

    it("should be every field of the config once one has a value", () => {
      setDatasetFields([
        { key: "keywords", relation: "IN", value: ["neutron"] },
        { key: "creationTime", relation: "DATE_RANGE" },
        {
          key: "scientificMetadata.detector.distance",
          relation: "NUMBER_RANGE",
          value: [1, 3],
          unit: "mm",
        },
      ]);

      const configs = getConfiguredConditions();

      expect(configs.map(({ condition }) => condition)).toEqual([
        {
          lhs: "keywords",
          relation: "IN",
          rhs: ["neutron"],
          unit: "",
          source: "dataset",
        },
        {
          lhs: "creationTime",
          relation: "RANGE",
          rhs: ["", ""],
          unit: "",
          source: "dataset",
          rangeType: "date",
        },
        {
          lhs: "detector.distance",
          relation: "RANGE",
          rhs: [1, 3],
          unit: "mm",
          source: "scientificMetadata",
          rangeType: "number",
        },
      ]);
      expect(toActiveConditions(configs).map(({ lhs }) => lhs)).toEqual([
        "keywords",
        "detector.distance",
      ]);
    });

    it("should apply a range that is written as a text", () => {
      setDatasetFields([
        { key: "creationTime", relation: "DATE_RANGE", value: "2026-01-01" },
        {
          key: "scientificMetadata.thickness",
          relation: "NUMBER_RANGE",
          value: "1, 3",
        },
      ]);

      const applied = toActiveConditions(getConfiguredConditions());

      expect(applied.map(({ lhs }) => lhs)).toEqual([
        "creationTime",
        "thickness",
      ]);
      expect(applied[1].rhs).toEqual([1, 3]);
    });
  });

  describe("describeCondition", () => {
    it("should describe a comparison", () => {
      expect(
        describeCondition(
          condition({ relation: "GREATER_THAN_OR_EQUAL", unit: "celsius" }),
        ),
      ).toBe("temperature ≥ 20 celsius");
    });

    it("should describe a range with an open end", () => {
      expect(
        describeCondition(condition({ relation: "RANGE", rhs: [1, ""] })),
      ).toBe("temperature: 1 – …");
    });

    it("should describe a dataset field by its name", () => {
      expect(
        describeCondition(datasetCondition({ rhs: ["beam", "test"] })),
      ).toBe("Keywords: beam, test");
      expect(
        describeCondition(
          datasetCondition({
            lhs: "creationLocation",
            relation: "CONTAINS",
            rhs: "ref",
          }),
        ),
      ).toBe('Location contains "ref"');
    });

    it("should start with not for a condition with NOT", () => {
      expect(describeCondition(condition({ exclude: true }))).toBe(
        "not temperature = 20",
      );
    });
  });

  describe("what a range compares", () => {
    const range = (overrides: Partial<FilterCondition>) =>
      condition({ relation: "RANGE", unit: "", ...overrides });

    it("should take a range of a dataset field as dates, a range of metadata as numbers", () => {
      expect(getRangeType(datasetCondition({ relation: "RANGE" }))).toBe(
        "date",
      );
      expect(getRangeType(condition({ relation: "RANGE" }))).toBe("number");
      expect(
        getRangeType(
          datasetCondition({ relation: "RANGE", rangeType: "number" }),
        ),
      ).toBe("number");
    });

    it("should query the numbers of a dataset field with a number range, both bounds included", () => {
      expect(
        conditionsToQuery([
          range({
            lhs: "size",
            source: "dataset",
            rangeType: "number",
            rhs: ["1", "200"],
          }),
        ]),
      ).toEqual({ size: { $gte: 1, $lte: 200 } });
    });

    it("should leave out a bound of a number range that is not a number", () => {
      expect(
        conditionsToQuery([
          range({
            lhs: "size",
            source: "dataset",
            rangeType: "number",
            rhs: ["abc", "200"],
          }),
        ]),
      ).toEqual({ size: { $lte: 200 } });
    });

    it("should query the dates of metadata with a date range, the end day included", () => {
      expect(
        conditionsToQuery([
          range({
            lhs: "start_time",
            rangeType: "date",
            rhs: ["2026-01-01", "2026-01-31"],
          }),
        ]),
      ).toEqual({
        "scientificMetadata.start_time.value": {
          $gte: "2026-01-01",
          $lt: "2026-02-01",
        },
      });
    });

    it("should not apply a date range with a bound that is not a date", () => {
      const dates = range({
        lhs: "creationTime",
        source: "dataset",
        rhs: ["1", "200"],
      });

      expect(isConditionComplete(dates)).toBeFalse();
      expect(conditionsToQuery([dates])).toEqual({});
      expect(
        isConditionComplete(range({ rhs: ["x", ""], unit: "mm" })),
      ).toBeFalse();
    });

    it("should keep the range type only when it is not the default", () => {
      const saved = (c: FilterCondition) => normalizeCondition(c);

      expect(
        saved(
          range({
            source: "dataset",
            rangeType: "date",
            rhs: ["2026-01-01", ""],
          }),
        ).rangeType,
      ).toBeUndefined();
      expect(
        saved(
          range({ source: "dataset", rangeType: "number", rhs: ["1", "2"] }),
        ).rangeType,
      ).toBe("number");
      expect(
        saved(range({ rangeType: "date", rhs: ["2026-01-01", ""] })).rangeType,
      ).toBe("date");
    });

    it("should not have a unit for a date range", () => {
      expect(
        normalizeCondition(
          range({ rangeType: "date", unit: "mm", rhs: ["2026-01-01", ""] }),
        ).unit,
      ).toBe("");
    });

    it("should apply a configured number range on a dataset field", () => {
      setDatasetFields([
        { key: "runNumber", relation: "NUMBER_RANGE", value: "1, 200" },
      ]);

      const applied = toActiveConditions(getConfiguredConditions());

      expect(describeCondition(applied[0])).toBe("Run number: 1 – 200");
      expect(conditionsToQuery(applied)).toEqual({
        runNumber: { $gte: 1, $lte: 200 },
      });
      setDatasetFields();
    });
  });

  describe("review fixes for the query", () => {
    it("should leave a range without a bound out, also when it has a unit", () => {
      expect(
        conditionsToQuery([
          condition({ relation: "RANGE", rhs: ["", ""], unit: "mm" }),
        ]),
      ).toEqual({});
    });

    it("should use the unit of the bound that is set, the other one is an empty text", () => {
      expect(
        conditionsToQuery([
          condition({ relation: "RANGE", rhs: ["", 5], unit: "mm" }),
        ]),
      ).toEqual({
        "scientificMetadata.temperature.valueSI": { $lte: 0.005 },
        "scientificMetadata.temperature.unitSI": { $eq: "m" },
      });
    });

    it("should leave out a day that does not exist, not move it to the next month", () => {
      const query = conditionsToQuery([
        datasetCondition({
          lhs: "creationTime",
          relation: "RANGE",
          rhs: ["2026-02-31", "2026-03-10"],
        }),
      ]) as { creationTime: Record<string, unknown> };

      expect(Object.keys(query.creationTime)).toEqual(["$lt"]);
    });
  });

  describe("conditionsToQuery", () => {
    const dateRange = (rhs: string[]) =>
      datasetCondition({ lhs: "creationTime", relation: "RANGE", rhs });

    it("should leave out a date that is not yyyy-mm-dd or before the year 1000", () => {
      ["0026-01-01", "2026-01-01-5", "2026-01-01abc", "26-1-1"].forEach(
        (date) => {
          expect(conditionsToQuery([dateRange([date, ""])])).toEqual({});
          expect(isConditionComplete(dateRange([date, ""]))).toBeFalse();
        },
      );
    });

    it("should not take an endless number as a bound", () => {
      const range = condition({
        relation: "RANGE",
        rhs: ["Infinity", "1e400"],
      });

      expect(isConditionComplete(range)).toBeFalse();
      expect(
        isConditionComplete(
          condition({ relation: "GREATER_THAN", rhs: "1e400" }),
        ),
      ).toBeFalse();
    });

    it("should not put a key with $ into the query", () => {
      expect(
        conditionsToQuery([datasetCondition({ lhs: "$where", rhs: "x" })]),
      ).toEqual({});
    });

    it("should not make a text search of a relation a dataset field does not have", () => {
      expect(
        conditionsToQuery([
          datasetCondition({ relation: "GREATER_THAN", rhs: "5" }),
        ]),
      ).toEqual({});
    });

    const metadata = (lhs: string, rhs: number) =>
      condition({ lhs, relation: "GREATER_THAN", rhs });

    it("should give an empty query without conditions", () => {
      expect(conditionsToQuery([])).toEqual({});
    });

    it("should query the value of a metadata key", () => {
      expect(
        conditionsToQuery([
          condition({ relation: "EQUAL_TO_STRING", rhs: "hello" }),
        ]),
      ).toEqual({ "scientificMetadata.temperature.value": { $eq: "hello" } });
    });

    // every operator of the dialog, as it is applied: normalized, then turned into the query
    describe("every operator on scientific metadata", () => {
      const queryOf = (relation: FilterCondition["relation"], rhs, unit = "") =>
        conditionsToQuery(
          toActiveConditions([
            { condition: condition({ relation, rhs, unit }) },
          ]),
        );
      const value = "scientificMetadata.temperature.value";
      const valueSI = "scientificMetadata.temperature.valueSI";
      const unitSI = "scientificMetadata.temperature.unitSI";

      [
        { relation: "EQUAL_TO", rhs: "20", query: { [value]: { $eq: 20 } } },
        {
          relation: "EQUAL_TO",
          rhs: "liquid",
          query: { [value]: { $eq: "liquid" } },
        },
        {
          relation: "GREATER_THAN",
          rhs: "20",
          query: { [value]: { $gt: 20 } },
        },
        { relation: "LESS_THAN", rhs: "20", query: { [value]: { $lt: 20 } } },
        {
          relation: "GREATER_THAN_OR_EQUAL",
          rhs: "20",
          query: { [value]: { $gte: 20 } },
        },
        {
          relation: "LESS_THAN_OR_EQUAL",
          rhs: "20",
          query: { [value]: { $lte: 20 } },
        },
        {
          relation: "RANGE",
          rhs: ["10", "30"],
          query: { [value]: { $gte: 10, $lte: 30 } },
        },
      ].forEach(({ relation, rhs, query }) =>
        it(`should query ${relation} ${rhs}`, () => {
          expect(queryOf(relation as FilterCondition["relation"], rhs)).toEqual(
            query,
          );
        }),
      );

      [
        { relation: "EQUAL_TO", rhs: "20", op: "$eq", si: 0.2 },
        { relation: "GREATER_THAN", rhs: "20", op: "$gt", si: 0.2 },
        { relation: "LESS_THAN", rhs: "20", op: "$lt", si: 0.2 },
        { relation: "GREATER_THAN_OR_EQUAL", rhs: "20", op: "$gte", si: 0.2 },
        { relation: "LESS_THAN_OR_EQUAL", rhs: "20", op: "$lte", si: 0.2 },
      ].forEach(({ relation, rhs, op, si }) =>
        it(`should query ${relation} ${rhs} cm in meters`, () => {
          expect(
            queryOf(relation as FilterCondition["relation"], rhs, "cm"),
          ).toEqual({ [valueSI]: { [op]: si }, [unitSI]: { $eq: "m" } });
        }),
      );

      it("should query a range with a unit in meters", () => {
        expect(queryOf("RANGE", ["10", "30"], "cm")).toEqual({
          [valueSI]: { $gte: 0.1, $lte: 0.3 },
          [unitSI]: { $eq: "m" },
        });
      });

      it("should not apply greater or less than with a text", () => {
        (
          [
            "GREATER_THAN",
            "LESS_THAN",
            "GREATER_THAN_OR_EQUAL",
            "LESS_THAN_OR_EQUAL",
          ] as const
        ).forEach((relation) =>
          expect(queryOf(relation, "liquid")).toEqual({}),
        );
      });
    });

    it("should compare in SI units when a unit is given", () => {
      expect(
        conditionsToQuery([
          condition({ relation: "GREATER_THAN", rhs: 100, unit: "cm" }),
        ]),
      ).toEqual({
        "scientificMetadata.temperature.valueSI": { $gt: 1 },
        "scientificMetadata.temperature.unitSI": { $eq: "m" },
      });
    });

    // a value that is written with an exponent or a minus must not end up in the unit
    [
      { rhs: 5, unit: "nm", value: 5e-9, si: "m" },
      { rhs: 5, unit: "angstrom", value: 5e-10, si: "m" },
      { rhs: 5, unit: "Å", value: 5e-10, si: "m" },
      { rhs: -5, unit: "mm", value: -0.005, si: "m" },
      { rhs: 1, unit: "bar", value: 100000, si: "kg / (m s^2)" },
    ].forEach(({ rhs, unit, value, si }) =>
      it(`should search ${rhs} ${unit} in the SI unit of the backend`, () => {
        expect(
          conditionsToQuery([
            condition({ relation: "GREATER_THAN", rhs, unit }),
          ]),
        ).toEqual({
          "scientificMetadata.temperature.valueSI": { $gt: value },
          "scientificMetadata.temperature.unitSI": { $eq: si },
        });
      }),
    );

    it("should compare text with a unit as typed, never as NaN", () => {
      // the backend stores text it cannot convert as valueSI and unitSI
      expect(
        conditionsToQuery([
          condition({ relation: "GREATER_THAN", rhs: "approx 5", unit: "mm" }),
        ]),
      ).toEqual({
        "scientificMetadata.temperature.valueSI": { $gt: "approx 5" },
        "scientificMetadata.temperature.unitSI": { $eq: "mm" },
      });
    });

    it("should use the bound that is set when a range is open", () => {
      expect(
        conditionsToQuery([
          condition({ relation: "RANGE", rhs: [undefined, 200], unit: "cm" }),
        ]),
      ).toEqual({
        "scientificMetadata.temperature.valueSI": { $lte: 2 },
        "scientificMetadata.temperature.unitSI": { $eq: "m" },
      });
    });

    it("should need all conditions to match", () => {
      expect(conditionsToQuery([metadata("a", 1), metadata("b", 2)])).toEqual({
        $and: [
          { "scientificMetadata.a.value": { $gt: 1 } },
          { "scientificMetadata.b.value": { $gt: 2 } },
        ],
      });
    });

    it("should keep two conditions on the same key", () => {
      const query = conditionsToQuery([
        metadata("a", 1),
        condition({ lhs: "a", relation: "LESS_THAN", rhs: 9 }),
      ]);

      expect(query.$and).toEqual([
        { "scientificMetadata.a.value": { $gt: 1 } },
        { "scientificMetadata.a.value": { $lt: 9 } },
      ]);
    });

    it("should leave out what a condition with NOT matches", () => {
      expect(
        conditionsToQuery([
          condition({ relation: "LESS_THAN", rhs: 5, exclude: true }),
        ]),
      ).toEqual({
        $nor: [{ "scientificMetadata.temperature.value": { $lt: 5 } }],
      });
    });

    it("should query a dataset field for any of its values", () => {
      expect(
        conditionsToQuery([datasetCondition({ rhs: ["beam", "test"] })]),
      ).toEqual({ keywords: { $in: ["beam", "test"] } });
    });

    it("should query a dataset field that contains text without special characters", () => {
      expect(
        conditionsToQuery([
          datasetCondition({
            lhs: "datasetName",
            relation: "CONTAINS",
            rhs: "run (1).*",
          }),
        ]),
      ).toEqual({
        datasetName: { $regex: "run \\(1\\)\\.\\*", $options: "i" },
      });
    });

    it("should combine dataset fields and metadata keys", () => {
      expect(
        conditionsToQuery([
          datasetCondition({ rhs: ["beam"], exclude: true }),
          metadata("a", 1),
        ]),
      ).toEqual({
        $and: [
          { $nor: [{ keywords: { $in: ["beam"] } }] },
          { "scientificMetadata.a.value": { $gt: 1 } },
        ],
      });
    });
  });

  describe("metadata keys in the query", () => {
    it("should leave a plain key as it is", () => {
      expect(metadataPath("sample_temperature")).toBe(
        "scientificMetadata.sample_temperature",
      );
    });

    it("should write a key with a space, a colon or a slash like the backend stores it", () => {
      expect(metadataPath("silicon BC offset")).toBe(
        "scientificMetadata.silicon%20BC%20offset",
      );
      expect(metadataPath("BL17:Chop:Skf1:EnergyReq")).toBe(
        "scientificMetadata.BL17%3AChop%3ASkf1%3AEnergyReq",
      );
      expect(metadataPath("entry:AI6/data/Decimation factor")).toBe(
        "scientificMetadata.entry%3AAI6%2Fdata%2FDecimation%20factor",
      );
    });

    it("should still go one level down at a dot", () => {
      expect(metadataPath("parent.child key")).toBe(
        "scientificMetadata.parent.child%20key",
      );
    });

    it("should use the written key in the query", () => {
      expect(
        conditionsToQuery([
          condition({ lhs: "BL17:Chop", relation: "GREATER_THAN", rhs: 1 }),
        ]),
      ).toEqual({ "scientificMetadata.BL17%3AChop.value": { $gt: 1 } });
    });
  });

  describe("isPlainConditionList", () => {
    it("should accept metadata conditions", () => {
      expect(isPlainConditionList([])).toBeTrue();
      expect(isPlainConditionList([condition(), condition()])).toBeTrue();
    });

    it("should not accept what the facets can't take", () => {
      expect(isPlainConditionList([datasetCondition()])).toBeFalse();
      expect(isPlainConditionList([condition({ exclude: true })])).toBeFalse();
      expect(
        isPlainConditionList([
          condition({ relation: "RANGE", rhs: [1, undefined] }),
        ]),
      ).toBeFalse();
    });
  });

  describe("toFacetConditions", () => {
    it("should only keep what the facets take", () => {
      expect(toFacetConditions([condition({ exclude: false })])).toEqual([
        { lhs: "temperature", relation: "EQUAL_TO", rhs: "20", unit: "" },
      ]);
    });
  });
});

import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { MatTooltip } from "@angular/material/tooltip";
import { provideLuxonDateAdapter } from "@angular/material-luxon-adapter";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { of } from "rxjs";
import { ConditionSettingScope } from "state-management/models";
import { ConditionConfig } from "state-management/state/user.store";
import { getConfiguredConditions } from "./advanced-search.utils";
import { AdvancedSearchModule } from "./advanced-search.module";
import {
  AdvancedSearchDialogComponent,
  AdvancedSearchDialogData,
  TOOLTIP_DELAY_MS,
} from "./advanced-search-dialog.component";
import {
  DATASET_FIELDS,
  METADATA_FIELD,
  setDatasetFields,
} from "./advanced-search.fields";

describe("AdvancedSearchDialogComponent", () => {
  let component: AdvancedSearchDialogComponent;
  let fixture: ComponentFixture<AdvancedSearchDialogComponent>;
  let dialogData: AdvancedSearchDialogData;
  const dialogRef = jasmine.createSpyObj("MatDialogRef", ["close"]);

  const saved = (
    overrides: Partial<ConditionConfig["condition"]> = {},
  ): ConditionConfig => ({
    condition: {
      lhs: "temperature",
      relation: "EQUAL_TO_NUMERIC",
      rhs: 5,
      unit: "celsius",
      ...overrides,
    },
  });

  const savedDatasetField = (
    overrides: Partial<ConditionConfig["condition"]> = {},
  ): ConditionConfig =>
    saved({
      lhs: "keywords",
      relation: "IN",
      rhs: ["beam", "test"],
      source: "dataset",
      unit: "",
      ...overrides,
    });

  const createComponent = (
    configs: ConditionConfig[] = [],
    scope: ConditionSettingScope = "dataset",
    unitsEnabled = true,
    draftChange?: (configs: ConditionConfig[]) => void,
  ) => {
    dialogData = {
      scope,
      configs,
      keySource: () => of([]),
      unitsEnabled,
      draftChange,
    };
    fixture = TestBed.createComponent(AdvancedSearchDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  /** The dialog without saved filters, with a blank row the user added. */
  const createWithRow = () => {
    createComponent();
    component.addRow();
    fixture.detectChanges();
  };

  const row = (index = 0) => component.rows()[index];
  const id = (index = 0) => row(index).id;
  const closedWith = () => dialogRef.close.calls.mostRecent().args[0];
  const cells = (selector: string): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll(selector));

  /** Picks scientific metadata and a key, like the user does. */
  const setMetadata = (index: number, key: string) => {
    component.setField(id(index), METADATA_FIELD);
    component.set(id(index), { lhs: key });
  };

  beforeEach(() => {
    dialogRef.close.calls.reset();
    // no fields in the config, the prefilled fields have their own tests
    setDatasetFields();

    TestBed.configureTestingModule({
      imports: [AdvancedSearchModule, NoopAnimationsModule],
      providers: [
        provideLuxonDateAdapter(),
        { provide: MAT_DIALOG_DATA, useFactory: () => dialogData },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    });
  });

  afterAll(() => setDatasetFields());

  describe("prefilled fields", () => {
    afterEach(() => setDatasetFields());

    beforeEach(() =>
      setDatasetFields([
        { key: "pid", relation: "IN" },
        { key: "creationTime", relation: "DATE_RANGE" },
        { key: "runNumber", relation: "CONTAINS" },
      ]),
    );

    it("should open with an empty row for each field of the config, in its order", () => {
      createComponent();

      expect(component.rows().map(({ condition }) => condition.lhs)).toEqual([
        "pid",
        "creationTime",
        "runNumber",
      ]);
      expect(row(0).condition.rhs).toBe("");
      expect(row(1).condition.rhs).toEqual(["", ""]);
      expect(component.canApply()).toBeTrue();
    });

    it("should open with the value of the config in the row", () => {
      setDatasetFields([
        { key: "keywords", relation: "IN", value: ["neutron", "beam"] },
        {
          key: "creationTime",
          relation: "DATE_RANGE",
          value: ["2026-01-01", ""],
        },
        {
          key: "scientificMetadata.detector.distance",
          relation: "GREATER_THAN",
          value: 5,
          unit: "mm",
        },
      ]);
      createComponent();

      expect(row(0).condition.rhs).toEqual(["neutron", "beam"]);
      expect(row(1).condition.rhs).toEqual(["2026-01-01", ""]);
      const { condition } = row(2);
      expect(condition).toEqual(
        jasmine.objectContaining({
          lhs: "detector.distance",
          source: "scientificMetadata",
          relation: "GREATER_THAN",
          rhs: "5",
          unit: "mm",
        }),
      );
      expect(component.canApply()).toBeTrue();
    });

    it("should keep the operators of a field that is there twice", () => {
      const key = "scientificMetadata.temperature";
      setDatasetFields([
        { key, relation: "GREATER_THAN", value: 5 },
        { key, relation: "LESS_THAN", value: 10 },
      ]);
      createComponent();

      expect(
        component.rows().map(({ condition }) => condition.relation),
      ).toEqual(["GREATER_THAN", "LESS_THAN"]);
    });

    describe("kinds of range", () => {
      const rangeRow = (relation: string, key = "runNumber") => {
        setDatasetFields([{ key, relation } as never]);
        createComponent();
      };

      it("should show a date picker for a date range", () => {
        rangeRow("DATE_RANGE", "creationTime");
        fixture.detectChanges();

        expect(cells("[data-cy=condition-date-range]").length).toBe(1);
        expect(cells("[data-cy=condition-min]").length).toBe(0);
      });

      it("should show min and max for a number range on a dataset field", () => {
        rangeRow("NUMBER_RANGE");
        fixture.detectChanges();

        expect(cells("[data-cy=condition-date-range]").length).toBe(0);
        expect(cells("[data-cy=condition-min]").length).toBe(1);
        expect(cells("[data-cy=condition-max]").length).toBe(1);
      });

      it("should apply the numbers of a number range on a dataset field", () => {
        rangeRow("NUMBER_RANGE");
        component.setBound(id(), 0, "1");
        component.setBound(id(), 1, "200");

        component.apply();

        expect(closedWith()[0].condition).toEqual(
          jasmine.objectContaining({
            lhs: "runNumber",
            relation: "RANGE",
            rhs: [1, 200],
            rangeType: "number",
          }),
        );
      });

      it("should not apply a number range that is the wrong way round", () => {
        rangeRow("NUMBER_RANGE");
        component.setBound(id(), 0, "200");
        component.setBound(id(), 1, "30");

        expect(component.canApply()).toBeFalse();
        expect(component.errors().get(id())?.value).toContain("minimum");
      });

      it("should show a date picker for a date range of scientific metadata, without a unit", () => {
        rangeRow("DATE_RANGE", "scientificMetadata.start_time");
        fixture.detectChanges();

        expect(cells("[data-cy=condition-date-range]").length).toBe(1);
        expect(cells("[data-cy=condition-unit]").length).toBe(0);
      });
    });

    describe("scientific metadata of the config", () => {
      beforeEach(() =>
        setDatasetFields(
          [
            { key: "scientificMetadata.thickness", relation: "NUMBER_RANGE" },
            { key: "scientificMetadata.detector.distance" },
          ],
          { "scientificMetadata.thickness.value": "Thickness" },
        ),
      );

      it("should open with a row for each, with the key set and the operator to change", () => {
        createComponent();

        expect(component.rows().map(({ condition }) => condition.lhs)).toEqual([
          "thickness",
          "detector.distance",
        ]);
        expect(row(0).condition.relation).toBe("RANGE");
        expect(row(1).condition.relation).toBe("EQUAL_TO");
        // the row has the kind of scientific metadata, the field cell has the key
        expect(component.getFieldValue(row(0).condition)).toBe(METADATA_FIELD);
        expect(component.getFieldOption(row(0).condition).label).toBe(
          "Scientific metadata",
        );
        expect(component.fieldOptions.map(({ value }) => value)).not.toContain(
          "scientificMetadata.thickness",
        );
      });

      it("should let the key of a row of the config change", () => {
        createComponent();
        expect(cells("[data-cy=condition-key]").length).toBe(2);

        component.setKey(id(0), "pressure");
        component.setRelation(id(0), "LESS_THAN");
        component.set(id(0), { rhs: "5" });
        component.apply();

        expect(closedWith()[0].condition).toEqual(
          jasmine.objectContaining({ lhs: "pressure", relation: "LESS_THAN" }),
        );
      });

      it("should have a range of dates only for a key the config says it for", () => {
        setDatasetFields([
          { key: "scientificMetadata.start_time", relation: "DATE_RANGE" },
        ]);
        createComponent();
        component.setBound(id(), 0, "2026-01-01");
        expect(component.isDateRange(row().condition)).toBeTrue();

        component.setKey(id(), "temperature");
        expect(component.isDateRange(row().condition)).toBeFalse();
        expect(row().condition.rhs).toEqual(["", ""]);

        component.setKey(id(), "start_time");
        expect(component.isDateRange(row().condition)).toBeTrue();

        component.setRelation(id(), "EQUAL_TO");
        component.setRelation(id(), "RANGE");
        expect(component.isDateRange(row().condition)).toBeTrue();
      });

      it("should save the rows without a value too and apply with a value", () => {
        createComponent();
        component.set(id(1), { rhs: "3" });

        expect(component.canApply()).toBeTrue();
        component.apply();

        expect(closedWith().map(({ condition }) => condition.lhs)).toEqual([
          "thickness",
          "detector.distance",
        ]);
        expect(closedWith()[1].condition.rhs).toBe(3);
      });
    });

    it("should open with the applied values next to the empty rows of the other fields", () => {
      setDatasetFields([
        { key: "keywords", relation: "IN", value: ["neutron"] },
        { key: "pid", relation: "IN" },
        {
          key: "creationTime",
          relation: "DATE_RANGE",
          value: ["2026-01-01", ""],
        },
      ]);
      createComponent(getConfiguredConditions());

      expect(
        component.rows().map(({ condition }) => [condition.lhs, condition.rhs]),
      ).toEqual([
        ["keywords", ["neutron"]],
        ["pid", ""],
        ["creationTime", ["2026-01-01", ""]],
      ]);
      expect(component.canApply()).toBeTrue();

      component.apply();

      expect(closedWith().map(({ condition }) => condition.lhs)).toEqual([
        "keywords",
        "pid",
        "creationTime",
      ]);
    });

    it("should open a range that is a text in the config with its bounds", () => {
      setDatasetFields([
        { key: "creationTime", relation: "DATE_RANGE", value: "2026-01-01" },
      ]);
      createComponent();

      expect(row().condition.rhs).toEqual(["2026-01-01", ""]);
      expect(component.canApply()).toBeTrue();
    });

    it("should open with the saved filters only, when there are some", () => {
      createComponent([saved(), savedDatasetField({ lhs: "pid", rhs: ["a"] })]);

      expect(component.rows().map(({ condition }) => condition.lhs)).toEqual([
        "temperature",
        "pid",
      ]);
    });

    it("should open with a blank row for each scientific metadata of the config, more can be added", () => {
      const metadata = { key: "scientificMetadata" };
      setDatasetFields([metadata, metadata]);
      createComponent();

      expect(component.rows().length).toBe(2);
      expect(component.getKind(row().condition)).toBe("metadata");
      expect(
        component.fieldOptions.filter(({ type }) => type === "metadata").length,
      ).toBe(1);
      expect(component.canApply()).toBeTrue();

      component.addRow();
      ["temperature", "pressure", "length"].forEach((lhs, index) =>
        component.set(id(index), { lhs, rhs: "5" }),
      );
      component.apply();

      expect(closedWith().map(({ condition }) => condition.lhs)).toEqual([
        "temperature",
        "pressure",
        "length",
      ]);
    });

    it("should let a row of the config change to any other field", () => {
      setDatasetFields([{ key: "scientificMetadata" }]);
      createComponent();
      expect(component.fieldOptions.length).toBe(DATASET_FIELDS.length + 1);

      component.setField(id(), "keywords");
      component.set(id(), { rhs: "beam" });
      component.apply();

      expect(closedWith()[0].condition).toEqual(
        jasmine.objectContaining({
          lhs: "keywords",
          source: "dataset",
          rhs: ["beam"],
        }),
      );
    });

    it("should open without rows when the config has no fields", () => {
      for (const fields of [undefined, []]) {
        setDatasetFields(fields);
        createComponent();

        expect(component.rows()).toEqual([]);
        expect(cells("[data-cy=condition-empty]").length).toBe(1);
        // the built-in fields can still be picked
        expect(component.fieldOptions.length).toBe(DATASET_FIELDS.length + 1);
      }
    });

    it("should be gone once all rows are removed, unless they are in the config", () => {
      const removeAll = () => {
        component.rows().forEach((each) => component.removeRow(each.id));
        component.apply();
        expect(closedWith()).toEqual([]);
      };

      createComponent();
      removeAll();
      createComponent();
      expect(component.rows().length).toBe(3);

      setDatasetFields([]);
      createWithRow();
      removeAll();
      createComponent();
      expect(component.rows()).toEqual([]);
    });

    it("should save the rows without a value too", () => {
      createComponent();
      component.set(id(0), { rhs: "a, b" });

      component.apply();

      expect(closedWith().map(({ condition }) => condition.lhs)).toEqual([
        "pid",
        "creationTime",
        "runNumber",
      ]);
      expect(closedWith()[2].condition.rhs).toBe("");
    });

    it("should show the saved empty rows again", () => {
      createComponent([
        savedDatasetField({ lhs: "pid", rhs: ["a"] }),
        savedDatasetField({ lhs: "runNumber", relation: "CONTAINS", rhs: "" }),
      ]);

      expect(component.rows().map(({ condition }) => condition.lhs)).toEqual([
        "pid",
        "runNumber",
      ]);
      expect(component.canApply()).toBeTrue();
    });

    it("should let any row be removed", () => {
      createComponent();

      component.removeRow(id(0));
      fixture.detectChanges();

      expect(component.rows().length).toBe(2);
      expect(cells("[data-cy=condition-remove]").length).toBe(2);
    });

    it("should not be used for samples", () => {
      createComponent([], "sample");

      expect(component.rows().length).toBe(1);
      expect(component.getKind(row().condition)).toBe("metadata");
    });
  });

  it("should add a blank row that does not block applying", () => {
    createWithRow();

    expect(component.rows().length).toBe(1);
    expect(component.getKind(row().condition)).toBe("metadata");
    expect(component.canApply()).toBeTrue();
  });

  it("should show the saved conditions as editable rows", () => {
    createComponent([saved()]);

    const { condition } = row();
    expect(component.getKind(condition)).toBe("metadata");
    expect(condition.lhs).toBe("temperature");
    // equality is a single operator while editing
    expect(condition.relation).toBe("EQUAL_TO");
    expect(condition.rhs).toBe("5");
    expect(condition.unit).toBe("celsius");
  });

  it("should show the list of a dataset field as text", () => {
    createComponent([savedDatasetField()]);

    const [input] = cells("[data-cy=condition-value]") as HTMLInputElement[];
    expect(input.value).toBe("beam, test");
    expect(component.getKind(row().condition)).toBe("dataset");
  });

  it("should keep a saved list value that has a comma", () => {
    createComponent([savedDatasetField({ rhs: ["neutron, polarised"] })]);

    component.apply();

    expect(closedWith()[0].condition.rhs).toEqual(["neutron, polarised"]);
  });

  it("should show a saved filter on a field that is not in the list", () => {
    createComponent([
      {
        condition: {
          lhs: "owner",
          relation: "CONTAINS",
          rhs: "ESS",
          unit: "",
          source: "dataset",
        },
      },
    ]);

    const [field] = cells("[data-cy=condition-field]") as HTMLInputElement[];
    expect(field.value).toBe("owner");
    expect(component.fieldOptions.map(({ value }) => value)).not.toContain(
      "owner",
    );
  });

  describe("kinds of fields", () => {
    beforeEach(() => createWithRow());

    it("should start a new row on scientific metadata", () => {
      expect(component.getFieldValue(row().condition)).toBe(METADATA_FIELD);
      expect(cells("[data-cy=condition-key]").length).toBe(1);
      expect(cells("[data-cy=condition-operator]").length).toBe(1);
      expect(cells(".value-unit [data-cy=condition-value]").length).toBe(1);
      expect(cells(".value-unit [data-cy=condition-unit]").length).toBe(1);
    });

    it("should show the icon of the kind of filter of the chosen field", () => {
      component.setField(id(), "keywords");
      fixture.detectChanges();

      expect(component.getFieldOption(row().condition).type).toBe("list");
      expect(
        cells("advanced-search-field-picker .field-icon")[0].textContent,
      ).toContain("data_array");
    });

    it("should list scientific metadata after the other fields, which keep their order", () => {
      const values = component.fieldOptions.map(({ value }) => value);

      expect(values).toEqual([
        ...component.datasetFields.map(({ key }) => key),
        METADATA_FIELD,
      ]);
    });

    it("should switch exclude on and off with its checkbox", () => {
      setMetadata(0, "temperature");
      fixture.detectChanges();
      const button = cells("[data-cy=condition-exclude]")[0];

      button.click();
      fixture.detectChanges();
      expect(row().condition.exclude).toBeTrue();

      button.click();
      expect(row().condition.exclude).toBeFalse();
    });

    it("should show the key, operator, value and unit for scientific metadata", () => {
      component.setField(id(), METADATA_FIELD);
      fixture.detectChanges();

      expect(component.getKind(row().condition)).toBe("metadata");
      expect(component.getFieldValue(row().condition)).toBe(METADATA_FIELD);
      expect(cells("[data-cy=condition-key]").length).toBe(1);
      expect(cells("[data-cy=condition-operator]").length).toBe(1);
      expect(cells("[data-cy=condition-value]").length).toBe(1);
      expect(cells("[data-cy=condition-unit]").length).toBe(1);
    });

    it("should only show a value for a dataset field", () => {
      component.setField(id(), "keywords");
      fixture.detectChanges();

      expect(component.getKind(row().condition)).toBe("dataset");
      expect(component.getFieldValue(row().condition)).toBe("keywords");
      expect(cells("[data-cy=condition-value]").length).toBe(1);
      expect(cells("[data-cy=condition-key]").length).toBe(0);
      expect(cells("[data-cy=condition-operator]").length).toBe(0);
      expect(cells("[data-cy=condition-unit]").length).toBe(0);
    });

    it("should show two dates for creation time", () => {
      component.setField(id(), "creationTime");
      fixture.detectChanges();

      expect(row().condition.relation).toBe("RANGE");
      expect(row().condition.rhs).toEqual(["", ""]);
      expect(cells("[data-cy=condition-date-range]").length).toBe(1);
      expect(cells("[data-cy=condition-date-from]").length).toBe(1);
      expect(cells("[data-cy=condition-date-to]").length).toBe(1);
      expect(cells("[data-cy=condition-value]").length).toBe(0);

      component.setField(id(), "keywords");
      fixture.detectChanges();
      expect(row().condition.rhs).toBe("");
      expect(cells("[data-cy=condition-date-from]").length).toBe(0);
    });

    it("should say how to write a date and when the dates are the wrong way round", () => {
      component.setField(id(), "creationTime");
      expect(component.firstError()).toContain("yyyy-mm-dd");

      component.setBound(id(), 0, "2026-03-01");
      component.setBound(id(), 1, "2026-02-01");
      expect(component.canApply()).toBeFalse();
      expect(component.firstError()).toBe(
        "The start date is after the end date",
      );

      component.setBound(id(), 1, "2026-03-01");
      expect(component.canApply()).toBeTrue();
    });

    describe("a text that is not a date", () => {
      const type = (name: string, text: string) => {
        const [input] = cells(`[data-cy=${name}]`) as HTMLInputElement[];
        input.value = text;
        input.dispatchEvent(new Event("input"));
        input.dispatchEvent(new Event("change"));
        fixture.detectChanges();
        return input;
      };

      beforeEach(() => {
        component.setField(id(), "creationTime");
        fixture.detectChanges();
      });

      it("should block applying instead of dropping that date", () => {
        type("condition-date-from", "2026-01-01");
        expect(component.canApply()).toBeTrue();

        const to = type("condition-date-to", "2026-13-40");
        expect(component.canApply()).toBeFalse();
        expect(component.firstError()).toContain("yyyy-mm-dd");
        expect(to.value).toBe("2026-13-40");

        type("condition-date-to", "2026-02-01");
        expect(component.canApply()).toBeTrue();
        expect(row().condition.rhs).toEqual(["2026-01-01", "2026-02-01"]);
      });

      it("should keep the text when there was a date, and take an empty one as no date", () => {
        type("condition-date-from", "2026-01-01");
        type("condition-date-to", "2026-02-01");

        const to = type("condition-date-to", "abc");
        expect(to.value).toBe("abc");
        expect(component.canApply()).toBeFalse();

        type("condition-date-to", "");
        expect(component.canApply()).toBeTrue();
        expect(row().condition.rhs).toEqual(["2026-01-01", ""]);
      });

      it("should be forgotten when the row gets another field", () => {
        type("condition-date-from", "abc");
        component.setField(id(), "keywords");
        component.setField(id(), "creationTime");
        component.setBound(id(), 0, "2026-01-01");

        expect(component.canApply()).toBeTrue();
      });
    });

    it("should apply creation time with one date", () => {
      component.setField(id(), "creationTime");
      expect(component.canApply()).toBeFalse();

      component.setBound(id(), 0, "2026-01-01");
      expect(component.canApply()).toBeTrue();
    });

    it("should match a dataset field by its list or text", () => {
      component.setField(id(), "keywords");
      expect(row().condition).toEqual(
        jasmine.objectContaining({
          lhs: "keywords",
          source: "dataset",
          relation: "IN",
        }),
      );

      component.setField(id(), "creationLocation");
      expect(row().condition.relation).toBe("CONTAINS");
    });

    it("should let the user pick the key once scientific metadata is chosen", () => {
      component.setField(id(), METADATA_FIELD);
      expect(row().condition.lhs).toBe("");

      component.set(id(), { lhs: "pressure" });
      expect(row().condition.lhs).toBe("pressure");
      expect(row().condition.source).toBe("scientificMetadata");
    });

    it("should keep a key that has the name of a dataset field", () => {
      setMetadata(0, "keywords");

      expect(component.getKind(row().condition)).toBe("metadata");
    });

    it("should start over when the kind of field changes", () => {
      setMetadata(0, "temperature");
      component.set(id(), { rhs: "5" });
      component.set(id(), { unit: "celsius" });

      component.setField(id(), "keywords");
      expect(row().condition.lhs).toBe("keywords");
      expect(row().condition.rhs).toBe("");
      expect(row().condition.unit).toBe("");

      component.set(id(), { rhs: "beam" });
      component.setField(id(), METADATA_FIELD);
      expect(row().condition.lhs).toBe("");
      expect(row().condition.rhs).toBe("");
      expect(row().condition.relation).toBe("EQUAL_TO");
    });

    it("should ask for a number for greater and less than, not for equals", () => {
      setMetadata(0, "temperature");
      component.set(id(), { rhs: "abc", unit: "mm" });
      expect(component.canApply()).toBeTrue();

      component.setRelation(id(), "GREATER_THAN");
      expect(component.canApply()).toBeFalse();
      expect(component.firstError()).toBe("Enter a number");

      component.set(id(), { rhs: "5" });
      expect(component.canApply()).toBeTrue();
    });

    it("should keep the key and value when metadata is chosen again", () => {
      setMetadata(0, "temperature");
      component.set(id(), { rhs: "5" });
      component.setField(id(), METADATA_FIELD);

      expect(row().condition.lhs).toBe("temperature");
      expect(row().condition.rhs).toBe("5");
    });

    it("should keep the value when another dataset field of the same kind is picked", () => {
      component.setField(id(), "keywords");
      component.set(id(), { rhs: "beam" });
      component.setField(id(), "type");

      expect(row().condition.lhs).toBe("type");
      expect(row().condition.rhs).toBe("beam");
    });

    it("should wait 700 ms before showing a tooltip", () => {
      fixture.detectChanges();
      const tooltip = fixture.debugElement
        .query(By.directive(MatTooltip))
        .injector.get(MatTooltip);

      expect(tooltip.showDelay).toBe(TOOLTIP_DELAY_MS);
      expect(TOOLTIP_DELAY_MS).toBe(700);
    });

    it("should name the operator in full, also the equality variants", () => {
      expect(component.getOperatorLabel("GREATER_THAN_OR_EQUAL")).toBe(
        "Greater than or equal to",
      );
      expect(component.getOperatorLabel("EQUAL_TO_NUMERIC")).toBe("Equals");
    });

    it("should describe how a dataset field is matched in the placeholder", () => {
      component.setField(id(), "keywords");
      expect(component.getValuePlaceholder(row().condition)).toContain(
        "separated by commas",
      );

      component.setField(id(), "creationLocation");
      expect(component.getValuePlaceholder(row().condition)).toContain(
        "Contains",
      );
    });
  });

  describe("layout", () => {
    it("should grey out the key and the operator of a dataset field", () => {
      createComponent([savedDatasetField()]);

      const [key, operator] = cells(".static-cell");
      expect(key.textContent.trim()).toBe("—");
      expect(operator.textContent.trim()).toBe("Any of");
      expect(cells(".static-cell").length).toBe(2);
      expect(cells("[data-cy=condition-key]").length).toBe(0);
      expect(cells("[data-cy=condition-operator]").length).toBe(0);
      expect(cells("[data-cy=condition-unit]").length).toBe(0);
    });

    it("should say how each kind of dataset field is matched", () => {
      createWithRow();

      const operatorOf = (field: string) => {
        component.setField(id(), field);
        return component.getOperatorText(row().condition);
      };

      expect(operatorOf("keywords")).toBe("Any of");
      expect(operatorOf("creationLocation")).toBe("Contains");
      expect(operatorOf("creationTime")).toBe("Between");
    });

    it("should have the key, operator, value and unit of metadata, none of them greyed out", () => {
      createComponent([saved()]);

      expect(cells(".static-cell").length).toBe(0);
      expect(cells("[data-cy=condition-key]").length).toBe(1);
      expect(cells("[data-cy=condition-operator]").length).toBe(1);
      expect(cells("[data-cy=condition-value]").length).toBe(1);
      expect(cells("[data-cy=condition-unit]").length).toBe(1);
    });

    it("should leave out the unit without units", () => {
      createComponent([saved()], "dataset", false);

      expect(cells("[data-cy=condition-unit]").length).toBe(0);
      expect(cells(".value-unit [data-cy=condition-value]").length).toBe(1);
    });

    it("should let the unit be emptied again once it is chosen", () => {
      createComponent([saved()]);
      expect(cells("[data-cy=condition-unit-clear]").length).toBe(1);

      cells("[data-cy=condition-unit-clear]")[0].click();
      fixture.detectChanges();

      expect(row().condition.unit).toBe("");
      expect(cells("[data-cy=condition-unit-clear]").length).toBe(0);
      expect(component.canApply()).toBeTrue();
    });

    it("should only clear the unit, not open the units", () => {
      createComponent([saved()]);
      const input = cells("[data-cy=condition-unit]")[0] as HTMLInputElement;

      cells("[data-cy=condition-unit-clear]")[0].click();
      fixture.detectChanges();

      expect(row().condition.unit).toBe("");
      expect(input.value).toBe("");
      expect(document.activeElement).not.toBe(input);
      expect(document.querySelectorAll("mat-option").length).toBe(0);
    });

    it("should close the units when the unit is cleared while they are open", () => {
      createComponent([saved()]);
      const input = cells("[data-cy=condition-unit]")[0] as HTMLInputElement;
      input.focus();
      input.dispatchEvent(new Event("focusin"));
      fixture.detectChanges();
      expect(document.querySelectorAll("mat-option").length).toBeGreaterThan(0);

      cells("[data-cy=condition-unit-clear]")[0].click();
      fixture.detectChanges();

      expect(row().condition.unit).toBe("");
      expect(document.querySelectorAll("mat-option").length).toBe(0);
    });

    it("should empty the unit by deleting its text", () => {
      createComponent([saved()]);
      const input = cells("[data-cy=condition-unit]")[0] as HTMLInputElement;
      expect(input.value).toBe("celsius");

      input.value = "";
      input.dispatchEvent(new Event("input"));
      fixture.detectChanges();

      expect(row().condition.unit).toBe("");
      expect(input.value).toBe("");
      expect(component.canApply()).toBeTrue();
    });

    it("should narrow the units down by what is typed", () => {
      createComponent([saved({ lhs: "length", unit: "milli" })]);
      const typed = (unit: string) =>
        component.getUnits({ ...row().condition, unit });

      expect(typed("milli")).toEqual(["millimeters"]);
      expect(typed("MILLIM")).toEqual(["millimeters"]);
      expect(typed("zzz")).toEqual([]);
    });

    it("should list all the units again when the unit is complete or empty", () => {
      createComponent([saved({ lhs: "length", unit: "meters" })]);
      const all = component.getUnits({ ...row().condition, unit: "" });

      expect(all.length).toBeGreaterThan(3);
      expect(
        component.getUnits({ ...row().condition, unit: "meters" }),
      ).toEqual(all);
      expect(component.getUnits({ ...row().condition, unit: "  " })).toEqual(
        all,
      );
    });

    it("should not keep a unit of another kind when the key changes", () => {
      createComponent([saved()]);

      // not a known key while typing, any unit fits
      component.setKey(id(), "temp");
      expect(row().condition.unit).toBe("celsius");

      component.setKey(id(), "pressure");
      expect(row().condition.unit).toBe("");
      expect(row().condition.rhs).toBe("5");

      // a unit that is not in the list is the user's own
      component.set(id(), { unit: "mbar" });
      component.setKey(id(), "length");
      expect(row().condition.unit).toBe("mbar");
    });

    it("should apply a value without a unit", () => {
      createComponent([saved()]);
      component.set(id(), { unit: "" });

      component.apply();

      expect(closedWith()[0].condition.unit).toBe("");
    });

    it("should have a heading for every column", () => {
      createComponent([saved()]);
      const heads = cells(".column-heads span").map((head) =>
        head.textContent.trim(),
      );

      expect(heads).toEqual([
        "Exclude",
        "Field type",
        "Field",
        "Operator",
        "Value",
        "",
      ]);
    });

    it("should not have the exclude and field type columns for samples", () => {
      createComponent([saved()], "sample");
      const heads = cells(".column-heads span").map((head) =>
        head.textContent.trim(),
      );

      expect(heads).toEqual(["Field", "Operator", "Value", ""]);
    });
  });

  describe("samples", () => {
    beforeEach(() => createComponent([], "sample"));

    it("should only offer metadata keys, without exclude", () => {
      expect(component.advanced).toBeFalse();
      expect(component.datasetFields).toEqual([]);
      expect(cells("[data-cy=condition-field]").length).toBe(0);
      expect(cells("[data-cy=condition-exclude]").length).toBe(0);
      expect(cells("[data-cy=condition-key]").length).toBe(1);
    });

    it("should always be about metadata", () => {
      expect(component.getKind(row().condition)).toBe("metadata");
    });

    it("should not allow the same key twice, the conditions would be merged", () => {
      component.set(id(), { lhs: "temperature" });
      component.set(id(), { rhs: "5" });
      component.addRow();
      component.set(id(1), { lhs: "temperature" });
      component.set(id(1), { rhs: "6" });

      expect(component.errors().get(id(1))?.key).toBeDefined();
      expect(component.canApply()).toBeFalse();
    });
  });

  describe("rows", () => {
    const mk = (lhs: string): ConditionConfig => ({
      condition: { lhs, relation: "EQUAL_TO_NUMERIC", rhs: 1, unit: "" },
    });

    it("should add a filter below the others", () => {
      createComponent([mk("a"), mk("b")]);

      component.addRow();

      expect(component.rows().map(({ condition }) => condition.lhs)).toEqual([
        "a",
        "b",
        "",
      ]);
      expect(cells("[data-cy=condition-row]").length).toBe(2);
    });

    it("should offer one Add filter button", () => {
      createComponent([mk("a"), mk("b")]);

      const buttons = cells("[data-cy=condition-add]");
      expect(buttons.length).toBe(1);
      expect(buttons[0].textContent).toContain("Add filter");
    });

    it("should show a new filter and put the cursor in it", fakeAsync(() => {
      createComponent([mk("a")]);
      const added = jasmine.createSpy("scrollIntoView");
      Element.prototype.scrollIntoView = added;
      const focused = spyOn(HTMLElement.prototype, "focus");

      component.addRow();
      fixture.detectChanges();
      tick();

      const [, second] = cells("[data-cy=condition-row]");
      expect(added).toHaveBeenCalled();
      expect(second.getAttribute("data-row-id")).toBe(String(id(1)));
      expect(focused.calls.mostRecent().object).toBe(
        second.querySelector("[data-cy=condition-field]"),
      );
    }));
  });

  describe("validation", () => {
    beforeEach(() => createWithRow());

    it("should not apply a range of scientific metadata that is the wrong way round", () => {
      setMetadata(0, "temperature");
      component.setRelation(id(), "RANGE");
      component.setBound(id(), 0, "30");
      component.setBound(id(), 1, "4");

      expect(component.canApply()).toBeFalse();
      expect(component.errors().get(id())?.value).toContain("minimum");

      // 4 to 30 as numbers, as text "30" would come first
      component.setBound(id(), 0, "4");
      component.setBound(id(), 1, "30");

      expect(component.canApply()).toBeTrue();
    });

    it("should not apply a condition without a value", () => {
      setMetadata(0, "temperature");

      expect(component.canApply()).toBeFalse();
      expect(component.errors().get(id())?.value).toBeDefined();

      component.set(id(), { rhs: "5" });
      expect(component.canApply()).toBeTrue();
    });

    it("should explain what is missing when applying fails", () => {
      component.setField(id(), "keywords");
      fixture.detectChanges();
      expect(cells("[data-cy=condition-apply-hint]").length).toBe(0);
      expect(cells("[data-cy=condition-error]").length).toBe(0);

      component.apply();
      fixture.detectChanges();

      expect(dialogRef.close).not.toHaveBeenCalled();
      expect(cells("[data-cy=condition-apply-hint]").length).toBe(1);
      expect(cells("[data-cy=condition-error]").length).toBe(1);

      component.set(id(), { rhs: "beam" });
      fixture.detectChanges();
      expect(cells("[data-cy=condition-apply-hint]").length).toBe(0);
    });

    it("should not apply a dataset field without a value", () => {
      component.setField(id(), "keywords");
      expect(component.canApply()).toBeFalse();

      component.set(id(), { rhs: " , " });
      expect(component.canApply()).toBeFalse();

      component.set(id(), { rhs: "beam" });
      expect(component.canApply()).toBeTrue();
    });

    it("should not apply a value without a key", () => {
      component.setField(id(), METADATA_FIELD);
      component.set(id(), { rhs: "5" });

      expect(component.errors().get(id())?.key).toBeDefined();
      expect(component.canApply()).toBeFalse();
    });

    it("should leave out a row that is still empty", () => {
      expect(component.canApply()).toBeTrue();

      component.apply();

      expect(dialogRef.close).toHaveBeenCalledOnceWith([]);
    });

    it("should allow the same key twice, both conditions are kept", () => {
      setMetadata(0, "temperature");
      component.set(id(), { rhs: "5" });
      component.setRelation(id(), "GREATER_THAN");
      component.addRow();
      setMetadata(1, "temperature");
      component.set(id(1), { rhs: "9" });
      component.setRelation(id(1), "LESS_THAN");

      expect(component.canApply()).toBeTrue();
    });

    it("should accept a range with only one bound", () => {
      setMetadata(0, "temperature");
      component.setRelation(id(), "RANGE");
      expect(component.canApply()).toBeFalse();

      component.setBound(id(), 1, "9");
      expect(component.canApply()).toBeTrue();
    });
  });

  describe("editing", () => {
    beforeEach(() => createWithRow());

    it("should reset the value when switching to and from a range", () => {
      setMetadata(0, "temperature");
      component.set(id(), { rhs: "5" });
      component.setRelation(id(), "RANGE");
      expect(row().condition.rhs).toEqual(["", ""]);

      component.setRelation(id(), "LESS_THAN");
      expect(row().condition.rhs).toBe("");
    });

    it("should show no rows and a message when the last one is removed", () => {
      setMetadata(0, "temperature");
      component.removeRow(id());
      fixture.detectChanges();

      expect(component.rows().length).toBe(0);
      expect(cells("[data-cy=condition-row]").length).toBe(0);
      expect(cells("[data-cy=condition-empty]").length).toBe(1);
    });

    it("should clear all filters at once and close", () => {
      setMetadata(0, "temperature");
      component.addRow();
      component.clearAll();

      expect(dialogRef.close).toHaveBeenCalledOnceWith([]);
    });

    it("should only show a value error after the user left the value", () => {
      setMetadata(0, "temperature");
      fixture.detectChanges();
      expect(cells("[data-cy=condition-error]").length).toBe(0);

      component.markTouched(id());
      fixture.detectChanges();
      expect(cells("[data-cy=condition-error]").length).toBe(1);
    });
  });

  describe("keeping edits", () => {
    it("should tell the host about edits but not about the rows it opened with", () => {
      const draftChange = jasmine.createSpy("draftChange");
      createComponent([saved()], "dataset", true, draftChange);
      expect(draftChange).not.toHaveBeenCalled();

      setMetadata(0, "temperature");
      fixture.detectChanges();

      expect(draftChange).toHaveBeenCalled();
      const [configs] = draftChange.calls.mostRecent().args;
      expect(configs[0].condition.lhs).toBe("temperature");
    });
  });

  describe("applying", () => {
    it("should close with the normalized conditions and without empty rows", () => {
      createWithRow();
      setMetadata(0, "temperature");
      component.set(id(), { rhs: "5" });
      component.set(id(), { unit: "celsius" });
      component.addRow();

      component.apply();

      expect(dialogRef.close).toHaveBeenCalledOnceWith([saved()]);
    });

    it("should not write whether a filter is on, a filter is on", () => {
      createComponent([saved()]);

      component.apply();

      expect("enabled" in closedWith()[0]).toBeFalse();
    });

    it("should close with an empty list when everything was cleared", () => {
      createComponent([saved()]);
      component.removeRow(id());

      component.apply();

      expect(dialogRef.close).toHaveBeenCalledOnceWith([]);
    });

    it("should convert the bounds of a range", () => {
      createWithRow();
      setMetadata(0, "temperature");
      component.setRelation(id(), "RANGE");
      component.setBound(id(), 1, "9");

      component.apply();

      expect(closedWith()[0].condition.rhs).toEqual([undefined, 9]);
    });

    it("should close with the values of a dataset field as a list", () => {
      createWithRow();
      component.setField(id(), "keywords");
      component.set(id(), { rhs: "beam, test" });

      component.apply();

      expect(closedWith()[0].condition).toEqual({
        lhs: "keywords",
        relation: "IN",
        rhs: ["beam", "test"],
        unit: "",
        source: "dataset",
      });
    });

    it("should close with exclude only on the filters that have it", () => {
      createWithRow();
      setMetadata(0, "temperature");
      component.set(id(), { rhs: "5" });
      component.addRow();
      setMetadata(1, "pressure");
      component.set(id(1), { rhs: "2" });
      component.set(id(1), { exclude: true });

      component.apply();

      const [first, second] = closedWith();
      expect("exclude" in first.condition).toBeFalse();
      expect(second.condition.exclude).toBeTrue();
    });
  });
});

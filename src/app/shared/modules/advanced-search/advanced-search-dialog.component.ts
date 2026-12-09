import {
  AfterViewInit,
  Component,
  ElementRef,
  Inject,
  computed,
  effect,
  signal,
} from "@angular/core";
import { DateTime } from "luxon";
import { MAT_DATE_FORMATS } from "@angular/material/core";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { MAT_TOOLTIP_DEFAULT_OPTIONS } from "@angular/material/tooltip";
import {
  ConditionSettingScope,
  FilterCondition,
  RangeType,
} from "state-management/models";
import { ConditionConfig } from "state-management/state/user.store";
import { UnitsService } from "shared/services/units.service";
import {
  FIELD_GUIDE,
  FIELD_TYPES,
  FieldOption,
  METADATA_FIELD,
  getDatasetField,
  getDatasetFields,
  getPrefilledFields,
  METADATA_PREFIX,
  getFieldOptions,
  isMetadataFieldKey,
  toConditionRelation,
} from "./advanced-search.fields";
import { ConditionKeySource } from "./advanced-search.keys";
import {
  RELATION_OPTIONS,
  fieldToCondition,
  getBounds,
  getRangeType,
  getRelationOption,
  getText,
  isConditionComplete,
  isDatasetCondition,
  isDateRange,
  needsNumber,
  normalizeCondition,
} from "./advanced-search.utils";

export interface AdvancedSearchDialogData {
  scope: ConditionSettingScope;
  configs: ConditionConfig[];
  /** Loads the scientific metadata keys, page by page. */
  keySource: ConditionKeySource;
  unitsEnabled: boolean;
  /** The filter to draw attention to, e.g. the one whose chip was clicked. */
  highlightIndex?: number;
  /** Tells the host about the edits, so they are kept when the dialog is closed without applying. */
  draftChange?: (configs: ConditionConfig[]) => void;
}

/** A condition being edited, `id` keeps the row stable while its field changes. */
interface Row extends ConditionConfig {
  id: number;
  /** Which of the two dates has a text that is not a date, the last good one is kept. */
  invalidDates?: [boolean, boolean];
}

interface RowError {
  key?: string;
  value?: string;
}

/** Rows are edited as a draft with plain strings, `normalizeCondition` converts them on apply. */
const toDraft = ({ condition }: ConditionConfig): ConditionConfig => {
  const [min, max] = getBounds(condition.rhs);
  return {
    condition: {
      ...condition,
      // the equality variants are one operator in the UI
      relation: isDatasetCondition(condition)
        ? condition.relation
        : getRelationOption(condition.relation).value,
      rhs:
        condition.relation === "RANGE"
          ? [String(min ?? ""), String(max ?? "")]
          : condition.relation === "IN" && Array.isArray(condition.rhs)
            ? // a list stays one until it is edited, a value can have a comma
              condition.rhs
            : getText(condition.rhs),
    },
  };
};

/** Said when a date is not a date, the picker keeps what was typed. */
const DATE_HELP = "Enter dates as yyyy-mm-dd, e.g. 2026-01-31";

/** How long the pointer rests on something before its tooltip shows. */
export const TOOLTIP_DELAY_MS = 700;

/** How long the filter that was clicked stays highlighted. */
const HIGHLIGHT_MS = 2500;

/** Days only, the default format of the app also shows the time. */
const DATE_FORMATS = {
  parse: { dateInput: "yyyy-MM-dd" },
  display: {
    dateInput: "yyyy-MM-dd",
    monthYearLabel: "LLL yyyy",
    dateA11yLabel: "DD",
    monthYearA11yLabel: "LLLL yyyy",
  },
};

/** The width of the dialog, narrower windows get 95% of their width. */
export const DIALOG_WIDTH = "1200px";

/** A field that is not in the field list has its key as the name. */
const toUnlistedOption = (condition: FilterCondition): FieldOption => ({
  value: condition.lhs,
  label: condition.lhs,
  type: isDateRange(condition)
    ? "date"
    : condition.relation === "RANGE"
      ? "number"
      : condition.relation === "IN"
        ? "list"
        : "text",
  dataCy: "condition-field-dataset",
});

/** A new filter is about scientific metadata, the field dropdown has the other fields. */
const blankDraft = (): ConditionConfig => ({
  condition: {
    lhs: "",
    relation: "EQUAL_TO",
    rhs: "",
    unit: "",
    source: "scientificMetadata",
  },
});

@Component({
  selector: "advanced-search-dialog",
  templateUrl: "./advanced-search-dialog.component.html",
  styleUrls: ["./advanced-search-dialog.component.scss"],
  providers: [
    { provide: MAT_DATE_FORMATS, useValue: DATE_FORMATS },
    // the tooltips of the dialog, also of its pickers, wait until the pointer rests
    {
      provide: MAT_TOOLTIP_DEFAULT_OPTIONS,
      useValue: {
        showDelay: TOOLTIP_DELAY_MS,
        hideDelay: 0,
        touchendHideDelay: 1500,
      },
    },
  ],
  standalone: false,
})
export class AdvancedSearchDialogComponent implements AfterViewInit {
  private nextId = 0;
  // the picker resets what was typed when it gets a new date object, so the same text gives the same object
  private readonly dates = new Map<string, DateTime>();

  readonly keySource = this.data.keySource;
  /** Datasets can use dataset fields and NOT, samples can't. */
  readonly advanced = this.data.scope === "dataset";
  readonly relationOptions = RELATION_OPTIONS;
  /** A range of dates has a date picker, any other range a min and a max. */
  readonly isDateRange = isDateRange;
  readonly getText = getText;
  readonly fieldTypes = FIELD_TYPES;
  readonly fieldGuide = FIELD_GUIDE;
  readonly unitsEnabled = this.data.unitsEnabled;
  readonly datasetFields = this.advanced ? getDatasetFields() : [];
  /** Scientific metadata is one of the fields, it only asks for more once chosen. */
  readonly fieldOptions = getFieldOptions(this.datasetFields);
  /** The fields of saved filters that are not in the list, the rows still show them. */
  readonly unlistedOptions = this.data.configs
    .map(({ condition }) => condition)
    .filter(isDatasetCondition)
    .map(toUnlistedOption);
  /** One click starts a new row, the field dropdown has all other fields. */
  readonly rows = signal<Row[]>(this.createRows(this.data.configs));
  // value errors are only shown once the user left the value, not while typing
  readonly touched = signal<ReadonlySet<number>>(new Set());
  /** Draws attention to a row for a moment. */
  readonly highlightId = signal<number | null>(null);

  readonly errors = computed(() => {
    const rows = this.rows();
    const errors = new Map<number, RowError>();

    for (const { id, condition, invalidDates } of rows) {
      if (invalidDates?.includes(true) && isDateRange(condition)) {
        errors.set(id, { value: DATE_HELP });
        continue;
      }

      const hasKey = !!condition.lhs.trim();
      const isBlank = !hasKey && !this.hasValue(condition);
      // a row that is still empty is left out, a prefilled field without a value too
      if (isBlank || this.isEmptyPrefilled(condition)) continue;

      if (!hasKey) {
        errors.set(id, { key: "Choose a key" });
      } else if (
        !this.advanced &&
        rows.some(
          (other) => other.id !== id && other.condition.lhs === condition.lhs,
        )
      ) {
        // samples merge the conditions of one key, datasets keep both
        errors.set(id, { key: "Key already used" });
      } else if (!isConditionComplete(condition)) {
        errors.set(id, {
          value: isDateRange(condition)
            ? DATE_HELP
            : condition.relation === "RANGE" ||
                (needsNumber(condition) && this.hasValue(condition))
              ? "Enter a number"
              : "Enter a value",
        });
      } else if (this.isReversed(condition)) {
        errors.set(id, {
          value: isDateRange(condition)
            ? "The start date is after the end date"
            : "The minimum is greater than the maximum",
        });
      }
    }
    return errors;
  });

  readonly canApply = computed(() => this.errors().size === 0);
  /** What is wrong with the first row, for the message next to Apply. */
  readonly firstError = computed(() => {
    const [error] = this.errors().values();
    return error?.key ?? error?.value ?? "";
  });
  /** Set once the user tried to apply with something missing. */
  readonly attempted = signal(false);

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: AdvancedSearchDialogData,
    private dialogRef: MatDialogRef<AdvancedSearchDialogComponent>,
    private unitsService: UnitsService,
    private host: ElementRef<HTMLElement>,
  ) {
    const target = this.rows()[this.data.highlightIndex ?? -1];
    if (target) {
      this.highlightId.set(target.id);
      setTimeout(() => this.highlightId.set(null), HIGHLIGHT_MS);
    }
    let first = true;
    effect(() => {
      const rows = this.rows();
      // the rows the dialog opened with are not an edit
      if (first) {
        first = false;
        return;
      }
      this.data.draftChange?.(rows.map(({ condition }) => ({ condition })));
    });
  }

  /** Shows every error and takes the user to the first one. */
  private showErrors(): void {
    this.attempted.set(true);
    this.touched.set(new Set(this.rows().map(({ id }) => id)));

    setTimeout(() => {
      const field = this.host.nativeElement
        .querySelector(".error-icon")
        ?.closest("mat-form-field");
      field?.scrollIntoView({ block: "nearest" });
      field?.querySelector("input")?.focus();
    });
  }

  /** Dates are compared as text (yyyy-mm-dd), the bounds of a number range as numbers. */
  private isReversed(condition: FilterCondition): boolean {
    const { rhs, relation } = condition;
    if (relation !== "RANGE" || !Array.isArray(rhs)) {
      return false;
    }
    const [from, to] = rhs.map((bound) => String(bound ?? "").trim());
    if (!from || !to) return false;
    return isDateRange(condition) ? from > to : Number(from) > Number(to);
  }

  private hasValue({ rhs }: FilterCondition): boolean {
    return Array.isArray(rhs) ? rhs.some((bound) => !!bound) : !!rhs;
  }

  /** Shows a new row and puts the cursor in it, so there is no need to scroll to it. */
  private revealRow(id: number): void {
    setTimeout(() => {
      const row = this.host.nativeElement.querySelector(
        `[data-row-id="${id}"]`,
      );
      row?.scrollIntoView({ block: "nearest" });
      row
        ?.querySelector<HTMLElement>(
          "[data-cy=condition-field], [data-cy=condition-key]",
        )
        ?.focus();
    });
  }

  /** The key of the field dropdown a condition belongs to. */
  private fieldKeyOf(condition: FilterCondition): string {
    return isDatasetCondition(condition)
      ? condition.lhs
      : `${METADATA_PREFIX}${condition.lhs}`;
  }

  /** What a range of a metadata key compares: what the config says for that key, else numbers. */
  private rangeTypeOf(lhs: string): RangeType | undefined {
    const field = this.advanced && getDatasetField(`${METADATA_PREFIX}${lhs}`);
    return field ? toConditionRelation(field.relation).rangeType : undefined;
  }

  /** A prefilled field without a value is not a filter yet, it is saved but not an error. */
  private isEmptyPrefilled(condition: FilterCondition): boolean {
    const key = this.fieldKeyOf(condition);
    return (
      this.advanced &&
      !this.hasValue(condition) &&
      getPrefilledFields().some((field) => field.key === key)
    );
  }

  /**
   * The saved filters, without them a row for every field of the config. Datasets without
   * configured fields start with no rows, samples with a blank one.
   */
  private createRows(configs: ConditionConfig[]): Row[] {
    const drafts = configs.length
      ? configs.map(toDraft)
      : this.advanced
        ? getPrefilledFields().map((field) =>
            toDraft({ condition: fieldToCondition(field) }),
          )
        : [blankDraft()];

    return drafts.map((draft) => this.createRow(draft));
  }

  private createRow(draft: ConditionConfig): Row {
    return { ...draft, id: this.nextId++ };
  }

  /** Switching to another kind of field starts the value over. */
  private withField(
    condition: FilterCondition,
    field: string,
  ): FilterCondition {
    const datasetField = getDatasetField(field);

    // a field of scientific metadata of the config, the row starts with its key and operator
    if (datasetField && isMetadataFieldKey(datasetField.key)) {
      const { relation, rangeType } = toConditionRelation(
        datasetField.relation,
      );
      return {
        ...condition,
        lhs: datasetField.key.slice(METADATA_PREFIX.length),
        source: "scientificMetadata",
        relation,
        rangeType,
        rhs: relation === "RANGE" ? ["", ""] : "",
        unit: "",
      };
    }

    if (datasetField) {
      const { relation, rangeType } = toConditionRelation(
        datasetField.relation,
      );
      const sameKind =
        isDatasetCondition(condition) &&
        condition.relation === relation &&
        getRangeType(condition) === (rangeType ?? "date");
      return {
        ...condition,
        lhs: field,
        source: "dataset",
        relation,
        rangeType,
        rhs: sameKind ? condition.rhs : relation === "RANGE" ? ["", ""] : "",
        unit: "",
      };
    }

    return isDatasetCondition(condition)
      ? {
          ...condition,
          lhs: "",
          source: "scientificMetadata",
          relation: "EQUAL_TO",
          rangeType: undefined,
          rhs: "",
          unit: "",
        }
      : { ...condition, source: "scientificMetadata" };
  }

  private patchCondition(
    id: number,
    change: (condition: FilterCondition) => FilterCondition,
  ): void {
    this.rows.update((rows) =>
      rows.map((row) => {
        if (row.id !== id) return row;
        const condition = change(row.condition);
        // a new value starts with empty dates
        return condition.rhs === row.condition.rhs
          ? { ...row, condition }
          : { ...row, condition, invalidDates: undefined };
      }),
    );
  }

  ngAfterViewInit(): void {
    this.host.nativeElement
      .querySelector(".highlight")
      ?.scrollIntoView({ block: "nearest" });
  }

  /** What a row filters on: a dataset field or scientific metadata. */
  getKind(condition: FilterCondition): "dataset" | "metadata" {
    return isDatasetCondition(condition) ? "dataset" : "metadata";
  }

  /** What the field dropdown shows: a dataset field or scientific metadata. */
  getFieldValue(condition: FilterCondition): string {
    return this.getKind(condition) === "dataset"
      ? condition.lhs
      : METADATA_FIELD;
  }

  /** The entry of the field list a row shows. */
  getFieldOption(condition: FilterCondition): FieldOption {
    const value = this.getFieldValue(condition);
    return [...this.fieldOptions, ...this.unlistedOptions].find(
      (option) => option.value === value,
    );
  }

  /** The name of the operator, the field can be too narrow for it. */
  getOperatorLabel(relation: FilterCondition["relation"]): string {
    return getRelationOption(relation).label;
  }

  /** A dataset field has one way of matching, shown where the operator would be. */
  getOperatorText({ relation }: FilterCondition): string {
    switch (relation) {
      case "RANGE":
        return "Between";
      case "IN":
        return "Any of";
      default:
        return "Contains";
    }
  }

  /** A dataset field has no operator, the placeholder tells how it matches. */
  getValuePlaceholder(condition: FilterCondition): string {
    if (!isDatasetCondition(condition)) return "Value";
    return condition.relation === "IN"
      ? "beam, test (separated by commas)"
      : "Contains this text, e.g. beam";
  }

  /** The units of the key, narrowed down by what is typed, all of them when the unit is complete. */
  getUnits(condition: FilterCondition): string[] {
    const units = condition.unitsOptions?.length
      ? condition.unitsOptions
      : this.unitsService.getUnits(condition.lhs);
    const typed = (condition.unit || "").trim().toLowerCase();

    return !typed || units.some((unit) => unit.toLowerCase() === typed)
      ? units
      : units.filter((unit) => unit.toLowerCase().includes(typed));
  }

  addRow(): void {
    const row = this.createRow(blankDraft());
    this.rows.update((rows) => [...rows, row]);
    this.revealRow(row.id);
  }

  removeRow(id: number): void {
    this.rows.update((rows) => rows.filter((row) => row.id !== id));
  }

  /** Clearing removes the filters at once, there is nothing left to apply. */
  clearAll(): void {
    this.dialogRef.close([]);
  }

  markTouched(id: number): void {
    this.touched.update((touched) => new Set(touched).add(id));
  }

  /** Changes the key, the value, the unit or Exclude of a row. */
  set(id: number, change: Partial<FilterCondition>): void {
    this.patchCondition(id, (condition) => ({ ...condition, ...change }));
  }

  /** Another key does not keep a unit that is known but not for that key. */
  setKey(id: number, lhs: string): void {
    this.patchCondition(id, (condition) => {
      const { unit } = condition;
      const rangeType = this.rangeTypeOf(lhs);
      // a range of dates does not fit a key with numbers, and the other way round
      const otherRange =
        condition.relation === "RANGE" &&
        getRangeType(condition) !== (rangeType ?? "number");
      const keepUnit =
        this.unitsService.getUnits(lhs).includes(unit) ||
        !this.unitsService.getUnits("").includes(unit);
      return {
        ...condition,
        lhs,
        unit: keepUnit ? unit : "",
        unitsOptions: undefined,
        ...(otherRange && { rangeType, rhs: ["", ""] }),
      };
    });
  }

  /** The user chose a dataset field, or scientific metadata to pick a key for. */
  setField(id: number, field: string): void {
    this.patchCondition(id, (condition) => this.withField(condition, field));
  }

  setRelation(id: number, relation: FilterCondition["relation"]): void {
    this.patchCondition(id, (condition) => {
      const wasRange = condition.relation === "RANGE";
      const isRange = relation === "RANGE";
      return {
        ...condition,
        relation,
        rangeType: isRange ? this.rangeTypeOf(condition.lhs) : undefined,
        rhs: isRange ? ["", ""] : wasRange ? "" : condition.rhs,
      };
    });
  }

  /** The date the date picker shows for a saved `2026-01-31`. */
  toDate(value: string | undefined): DateTime | null {
    if (!value) return null;
    if (!this.dates.has(value)) this.dates.set(value, DateTime.fromISO(value));
    return this.dates.get(value);
  }

  /** A text that is not a date is an error, it must not count as no date. */
  setDate(id: number, index: 0 | 1, date: DateTime | null, typed = ""): void {
    const { invalidDates } = this.rows().find((row) => row.id === id);
    const isInvalid = !date && !!typed.trim();
    if (!isInvalid) {
      this.setBound(id, index, date?.toISODate() ?? "");
    }

    const [from, to] = invalidDates ?? [false, false];
    this.rows.update((rows) =>
      rows.map((row) =>
        row.id === id
          ? {
              ...row,
              invalidDates: index === 0 ? [isInvalid, to] : [from, isInvalid],
            }
          : row,
      ),
    );
  }

  setBound(id: number, index: 0 | 1, value: string): void {
    this.patchCondition(id, (condition) => {
      const bounds = Array.isArray(condition.rhs)
        ? [...condition.rhs]
        : ["", ""];
      bounds[index] = value;
      return { ...condition, rhs: bounds };
    });
  }

  apply(): void {
    if (!this.canApply()) {
      this.showErrors();
      return;
    }

    this.dialogRef.close(
      this.rows()
        .filter(({ condition }) => condition.lhs.trim())
        .map(({ condition }) => ({
          condition: isConditionComplete(condition)
            ? normalizeCondition(condition)
            : condition,
        })),
    );
  }
}

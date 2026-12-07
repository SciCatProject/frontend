import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  signal,
} from "@angular/core";
import { MatAutocompleteTrigger } from "@angular/material/autocomplete";
import { FIELD_TYPES, FieldOption } from "./advanced-search.fields";

/** Picks the field of a filter from the list, typing narrows the list down. */
@Component({
  selector: "advanced-search-field-picker",
  templateUrl: "./advanced-search-field-picker.component.html",
  styleUrls: ["./advanced-search-field-picker.component.scss"],
  standalone: false,
})
export class AdvancedSearchFieldPickerComponent {
  @ViewChild(MatAutocompleteTrigger) private trigger: MatAutocompleteTrigger;
  @ViewChild("input") private input: ElementRef<HTMLInputElement>;

  @Input({ required: true }) options: FieldOption[];
  @Input({ required: true }) selected: FieldOption;
  @Output() fieldChange = new EventEmitter<string>();

  readonly fieldTypes = FIELD_TYPES;
  /** What was typed since the list opened, the name of the chosen field is not a search. */
  readonly term = signal("");

  getOptions(): FieldOption[] {
    const term = this.term().trim().toLowerCase();
    return this.options.filter(({ label }) =>
      label.toLowerCase().includes(term),
    );
  }

  readonly displayField = (value: string): string =>
    this.options.find((option) => option.value === value)?.label ??
    this.selected.label;

  /** The list opens on a click or a key, not when the dialog puts the cursor here. */
  allowOpen(allow: boolean): void {
    this.trigger.autocompleteDisabled = !allow;
  }

  /** Opening selects the name, so typing replaces it. The browser would put the cursor in it. */
  onMousedown(event: MouseEvent): void {
    this.allowOpen(true);
    if (event.button === 0 && !this.trigger.panelOpen) {
      event.preventDefault();
      this.input.nativeElement.focus();
      this.input.nativeElement.select();
    }
  }

  onKeydown(event: KeyboardEvent): void {
    this.allowOpen(true);
    if (
      ["ArrowDown", "ArrowUp", "Enter"].includes(event.key) &&
      !event.defaultPrevented &&
      !this.trigger.panelOpen
    ) {
      event.preventDefault();
      this.trigger.openPanel();
    }
  }

  /** A text that was not picked is not a field, the chosen one is shown again. */
  onClosed(): void {
    this.term.set("");
    this.input.nativeElement.value = this.selected.label;
  }
}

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

  pick(value: string): void {
    this.term.set("");
    if (value !== this.selected.value) {
      this.fieldChange.emit(value);
    }
  }

  /**
   * A click anywhere in the box opens the list and selects the name, so typing replaces it. The
   * browser would put the cursor in the name. With the list open the icons close it.
   */
  onMousedown(event: MouseEvent): void {
    const input = this.input.nativeElement;
    const isOpen = this.trigger.panelOpen;
    if (event.button !== 0 || (isOpen && event.target === input)) return;

    event.preventDefault();
    if (isOpen) {
      this.trigger.closePanel();
    } else {
      input.focus();
      input.select();
      this.trigger.openPanel();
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

  /** The whole name of a field is enough, with any other text the chosen one is shown again. */
  onClosed(): void {
    const term = this.term().trim().toLowerCase();
    const typed = this.options.find(
      ({ label }) => label.toLowerCase() === term,
    );
    this.input.nativeElement.value = this.selected.label;
    this.pick(typed?.value ?? this.selected.value);
  }
}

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

  allowOpen(allow: boolean): void {
    this.trigger.autocompleteDisabled = !allow;
  }

  pick(value: string): void {
    this.term.set("");
    if (value !== this.selected.value) {
      this.fieldChange.emit(value);
    }
  }

  /** Selects the name, so typing replaces it. */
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

  onClosed(): void {
    const term = this.term().trim().toLowerCase();
    const typed = this.options.find(
      ({ label }) => label.toLowerCase() === term,
    );
    this.input.nativeElement.value = this.selected.label;
    this.pick(typed?.value ?? this.selected.value);
  }
}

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

  onClosed(): void {
    this.term.set("");
    this.input.nativeElement.value = this.selected.label;
  }
}

import { ChangeDetectionStrategy, Component } from "@angular/core";
import {
  isPrimitiveArrayControl,
  or,
  RankedTester,
  rankWith,
  uiTypeIs,
} from "@jsonforms/core";
import { get } from "lodash-es";
import { AccordionArrayLayoutRendererComponent } from "shared/modules/jsonforms-custom-renderers/expand-panel-renderer/accordion-array-layout-renderer.component";
import { getSchemaInfo, getSectionIcon } from "./published-data-form.utils";

// list section of the published data form, same logic as the accordion one
@Component({
  selector: "published-data-array-renderer",
  templateUrl: "./published-data-array-renderer.component.html",
  styleUrls: ["./published-data-array-renderer.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class PublishedDataArrayRendererComponent extends AccordionArrayLayoutRendererComponent {
  private getItem(index: number): Record<string, unknown> {
    const item = get(this.stateData, this.getProps(index).path);

    return item && typeof item === "object" ? item : {};
  }

  private getTextValues(item: Record<string, unknown>): string[] {
    return Object.values(item)
      .filter(
        (value) =>
          (typeof value === "string" && value !== "") ||
          typeof value === "number",
      )
      .map(String);
  }

  get count(): number {
    return Number(this.data) || 0;
  }

  get indexes(): number[] {
    return Array.from({ length: this.count }, (_, index) => index);
  }

  // lists inside an item get a lighter look
  get isNested(): boolean {
    return (this.propsPath ?? "").includes(".");
  }

  // a list of plain values such as sizes, one input per row
  get isPrimitive(): boolean {
    const items = this.scopedSchema;

    return !!items && items.type !== "object" && !items.properties;
  }

  get isRequired(): boolean {
    return (
      !this.isNested &&
      getSchemaInfo(this.rootSchema).required.includes(this.propsPath)
    );
  }

  get icon(): string {
    return getSectionIcon((this.propsPath ?? "").split(".").pop());
  }

  get singular(): string {
    return (this.label ?? "item")
      .replace(/ies$/, "y")
      .replace(/s$/, "")
      .toLowerCase();
  }

  getItemTitle(index: number): string {
    const item = this.getItem(index);
    const displayProperty = this.uischema.options?.displayProperty || "name";
    const title = item[displayProperty] ?? this.getTextValues(item)[0];

    return title ? String(title) : `New ${this.singular}`;
  }

  getItemSummary(index: number): string {
    const title = this.getItemTitle(index);

    return this.getTextValues(this.getItem(index))
      .filter((value) => value !== title)
      .slice(0, 2)
      .join(" · ");
  }
}

export const publishedDataArrayRendererTester: RankedTester = rankWith(
  5,
  or(uiTypeIs("AccordionArrayLayout"), isPrimitiveArrayControl),
);

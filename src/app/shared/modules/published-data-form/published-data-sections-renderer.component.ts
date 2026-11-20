import { Component } from "@angular/core";
import { JsonFormsBaseRenderer } from "@jsonforms/angular";
import {
  Layout,
  OwnPropsOfRenderer,
  RankedTester,
  rankWith,
  UISchemaElement,
  uiTypeIs,
} from "@jsonforms/core";
import {
  getKeyLabel,
  getSchemaInfo,
  getSectionIcon,
  getTopLevelKey,
  SchemaInfo,
} from "./published-data-form.utils";

export const PUBLISHED_DATA_SECTIONS_TYPE = "PublishedDataSections";

interface SectionItem {
  // "card" wraps its fields in a section, "bare" elements draw themselves
  kind: "card" | "bare";
  title: string;
  icon: string;
  required: boolean;
  fields: OwnPropsOfRenderer[];
}

// root layout of the published data form, gives every element the same section look
@Component({
  selector: "published-data-sections-renderer",
  templateUrl: "./published-data-sections-renderer.component.html",
  styleUrls: ["./published-data-sections-renderer.component.scss"],
  standalone: false,
})
export class PublishedDataSectionsRendererComponent extends JsonFormsBaseRenderer<Layout> {
  private cachedFor: Layout | undefined;
  private cached: SectionItem[] = [];

  private buildSections(): SectionItem[] {
    const info = getSchemaInfo(this.schema);
    const sections: SectionItem[] = [];
    // single fields share one card, placed where the first of them is
    let details: SectionItem | undefined;

    (this.uischema?.elements ?? []).forEach((element) => {
      const props = { uischema: element, schema: this.schema, path: this.path };
      const key = getTopLevelKey((element as { scope?: string }).scope);
      const kind = this.getKind(element, key, info);

      if (kind === "field") {
        if (!details) {
          details = {
            kind: "card",
            // DataCite has no group name for these, they all describe "the resource"
            title: "Resource",
            icon: "category",
            required: false,
            fields: [],
          };
          sections.push(details);
        }
        details.fields.push(props);
        details.required ||= info.required.includes(key);
        return;
      }

      sections.push({
        kind: kind === "group" ? "card" : "bare",
        title: key ? getKeyLabel(key, info) : "",
        icon: getSectionIcon(key),
        required: !!key && info.required.includes(key),
        fields: [props],
      });
    });

    return sections;
  }

  private getKind(
    element: UISchemaElement,
    key: string | undefined,
    info: SchemaInfo,
  ): "field" | "group" | "bare" {
    const property = key ? info.properties[key] : undefined;

    // lists draw their own section, other elements are left alone
    if (
      !property ||
      element.type === "AccordionArrayLayout" ||
      property.type === "array"
    ) {
      return "bare";
    }
    return property.type === "object" || property.properties
      ? "group"
      : "field";
  }

  get sections(): SectionItem[] {
    if (this.cachedFor !== this.uischema) {
      this.cachedFor = this.uischema;
      this.cached = this.buildSections();
    }
    return this.cached;
  }
}

export const publishedDataSectionsRendererTester: RankedTester = rankWith(
  10,
  uiTypeIs(PUBLISHED_DATA_SECTIONS_TYPE),
);

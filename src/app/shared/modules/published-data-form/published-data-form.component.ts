import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from "@angular/core";
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from "@angular/material/form-field";
import { angularMaterialRenderers } from "@jsonforms/angular-material";
import type { JsonSchema, UISchemaElement } from "@jsonforms/core";
import type { ErrorObject } from "ajv";
import { isEmpty } from "lodash-es";
import { AjvService } from "shared/services/ajv.service";
import {
  PublishedDataArrayRendererComponent,
  publishedDataArrayRendererTester,
} from "./published-data-array-renderer.component";
import {
  PUBLISHED_DATA_SECTIONS_TYPE,
  PublishedDataSectionsRendererComponent,
  publishedDataSectionsRendererTester,
} from "./published-data-sections-renderer.component";
import {
  filterUiSchema,
  getReadiness,
  getSchemaInfo,
  getSections,
  hasData,
  isSectionShown,
  MetadataSection,
  ReadinessItem,
} from "./published-data-form.utils";

@Component({
  selector: "published-data-form",
  templateUrl: "./published-data-form.component.html",
  styleUrls: ["./published-data-form.component.scss"],
  standalone: false,
  providers: [
    {
      // also reaches the fields jsonforms renders inside this component
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: { appearance: "outline", subscriptSizing: "dynamic" },
    },
  ],
})
export class PublishedDataFormComponent implements OnChanges {
  private sections: MetadataSection[] | null = null;
  private shownKeys = new Set<string>();
  private shownSignature: string | null = null;
  private errors: ErrorObject[] = [];

  @Input() title = "";
  @Input() abstract = "";
  @Input() metadata: Record<string, unknown> = {};
  @Input() schema: JsonSchema = {};
  @Input() uiSchema: UISchemaElement;

  @Output() titleChange = new EventEmitter<string>();
  @Output() abstractChange = new EventEmitter<string>();
  @Output() metadataChange = new EventEmitter<Record<string, unknown>>();
  @Output() metadataErrors = new EventEmitter<ErrorObject[]>();

  renderers = [
    ...angularMaterialRenderers,
    {
      tester: publishedDataArrayRendererTester,
      renderer: PublishedDataArrayRendererComponent,
    },
    {
      tester: publishedDataSectionsRendererTester,
      renderer: PublishedDataSectionsRendererComponent,
    },
  ];

  hasSchema = false;
  visibleUiSchema: UISchemaElement;
  hiddenSections: MetadataSection[] = [];
  // optional sections offered before "+ N more" is used
  collapsedCount = 5;
  showAllHidden = false;
  readiness: ReadinessItem[] = [];
  missingCount = 0;
  doneCount = 0;
  canSave = false;

  constructor(protected ajvService: AjvService) {}

  // sections only ever get added, so a field never disappears while typing
  private revealSectionsWithData() {
    Object.entries(this.metadata ?? {}).forEach(([key, value]) => {
      if (hasData(value)) {
        this.shownKeys.add(key);
      }
    });
  }

  private updateVisibleSections() {
    if (!this.sections) {
      this.visibleUiSchema = isEmpty(this.uiSchema) ? undefined : this.uiSchema;
      this.hiddenSections = [];
      return;
    }

    const shown = this.sections.filter((section) =>
      isSectionShown(section, this.shownKeys),
    );
    const signature = shown.map((section) => section.index).join(",");

    // keep the same object while nothing changed so jsonforms does not re-render
    if (signature === this.shownSignature) {
      return;
    }

    this.shownSignature = signature;
    // the custom root type makes jsonforms use the sections renderer
    this.visibleUiSchema = {
      ...filterUiSchema(this.uiSchema, this.sections, this.shownKeys),
      type: PUBLISHED_DATA_SECTIONS_TYPE,
    };
    this.hiddenSections = this.sections.filter(
      (section) => !isSectionShown(section, this.shownKeys),
    );
  }

  private updateReadiness() {
    this.readiness = getReadiness({
      title: this.title,
      abstract: this.abstract,
      schema: this.hasSchema ? this.schema : undefined,
      metadata: this.metadata,
      errors: this.errors,
    });
    this.missingCount = this.readiness.filter((item) => !item.done).length;
    this.doneCount = this.readiness.length - this.missingCount;
    this.canSave = !!this.title?.trim() && !!this.abstract?.trim();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes["schema"] || changes["uiSchema"]) {
      this.hasSchema = !isEmpty(this.schema);
      this.sections = getSections(this.schema, this.uiSchema);
      this.shownKeys = new Set(getSchemaInfo(this.schema).required);
      this.shownSignature = null;
    }

    this.revealSectionsWithData();
    this.updateVisibleSections();
    this.updateReadiness();
  }

  showSection(section: MetadataSection) {
    section.keys.forEach((key) => this.shownKeys.add(key));
    this.updateVisibleSections();
  }

  onMetadataChange(data: Record<string, unknown>) {
    this.metadataChange.emit(data);
  }

  onErrors(errors: ErrorObject[]) {
    this.errors = errors ?? [];
    this.metadataErrors.emit(this.errors);
    this.updateReadiness();
  }
}

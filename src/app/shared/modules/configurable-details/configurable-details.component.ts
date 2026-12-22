import {
  AfterContentInit,
  ChangeDetectionStrategy,
  Component,
  ContentChildren,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  QueryList,
  SimpleChanges,
  TemplateRef,
} from "@angular/core";
import { DatePipe } from "@angular/common";
import { Store } from "@ngrx/store";
import {
  BehaviorSubject,
  Observable,
  combineLatest,
  of,
  Subscription,
} from "rxjs";
import { map } from "rxjs/operators";

import { AppConfigService } from "app-config.service";
import { showMessageAction } from "state-management/actions/user.actions";
import { Message, MessageType } from "state-management/models";

import {
  ComputedDetailsField,
  ComputedDetailsSection,
  DetailsAction,
  DetailsFieldType,
  DetailsSectionConfig,
  InternalLinkItem,
} from "./configurable-details.models";
import { DetailsEntityAdapter } from "./details-entity-adapter.interface";
import { DetailsSectionTemplateDirective } from "./details-section-template.directive";
import { isEmpty } from "./configurable-details.utils";
import { FileSizePipe } from "shared/pipes/filesize.pipe";
import { DescriptionTitlePipe } from "shared/pipes/description-title.pipe";

/**
 * Generic engine that renders a configurable, section-based details view for
 * any entity. The host component provides the section configuration, the
 * entity/user observables and a `DetailsEntityAdapter`; entity-specific
 * section types are rendered through projected `appDetailsSectionTemplate`
 * templates.
 */
@Component({
  selector: "configurable-details",
  templateUrl: "./configurable-details.component.html",
  styleUrls: ["./configurable-details.component.scss"],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurableDetailsComponent<T = any>
  implements OnInit, OnChanges, AfterContentInit, OnDestroy
{
  private subscriptions: Subscription[] = [];
  private sortedSections$ = new BehaviorSubject<DetailsSectionConfig[]>([]);
  private sectionTemplates = new Map<string, TemplateRef<any>>();
  private jsonViewVisible = new Set<DetailsSectionConfig>();

  /** Raw section configuration; the engine sorts and prepares it. */
  @Input() sections: DetailsSectionConfig[] = [];
  /** Stream of the entity whose details are rendered. */
  @Input() entity$?: Observable<T | undefined>;
  @Input() userGroups$?: Observable<string[]>;
  @Input() user$?: Observable<unknown>;
  @Input() isAdmin$?: Observable<boolean>;
  /** Entity-specific value resolution, links and extras. */
  @Input() adapter!: DetailsEntityAdapter<T>;
  /** Translation scope passed to the `translate` pipe (e.g. "dataset"). */
  @Input() localization = "dataset";
  @Input() cols = 10;
  @Input() gutterSize = 12;
  @Input() restrictedIconVisible = false;
  @Input() restrictedIconGroups: string[] = [];

  @ContentChildren(DetailsSectionTemplateDirective)
  sectionTemplateDirectives?: QueryList<DetailsSectionTemplateDirective>;

  appConfig = this.appConfigService.getConfig();

  view$!: Observable<ComputedDetailsSection[]>;

  constructor(
    private appConfigService: AppConfigService,
    private datePipe: DatePipe,
    private fileSizePipe: FileSizePipe,
    private descriptionTitlePipe: DescriptionTitlePipe,
    private store: Store,
  ) {}

  ngOnChanges(changes: SimpleChanges) {
    if (changes["sections"]) {
      const sorted = [...(this.sections || [])]
        .sort((a, b) => a.order - b.order)
        .map((section) => ({
          ...section,
          authorization: section.authorization
            ? [...section.authorization]
            : [],
          visible: section.visible ?? true,
          fields:
            section.fields && Array.isArray(section.fields)
              ? [...section.fields].sort((a, b) => a.order - b.order)
              : section.fields,
        }));
      this.sortedSections$.next(sorted);
    }
  }

  ngOnInit() {
    this.view$ = combineLatest([
      this.sortedSections$,
      this.entity$ ?? of(undefined),
      this.userGroups$ ?? of([]),
      this.user$ ?? of(undefined),
      this.isAdmin$ ?? of(false),
    ]).pipe(
      map(([sections, entity, userGroups, user, isAdmin]) =>
        sections
          .filter((section) => this.showTile(section, userGroups, user))
          .map((section) => {
            const actions = this.adapter.getActions
              ? this.adapter.getActions(entity, { user, userGroups, isAdmin })
              : [];
            const fields = Array.isArray(section.fields)
              ? section.fields
                  .map((field) => {
                    const raw = this.adapter.getValue(entity, field.source);
                    const value =
                      raw == null || raw === ""
                        ? null
                        : field.pipe
                          ? this.applyPipe(raw, field.pipe)
                          : (this.adapter.formatValue?.(entity, field, raw) ??
                            this.handleFieldValue(
                              field.element,
                              raw as string | string[],
                              entity,
                              field.source,
                              field.internalLinkLabel,
                            ));
                    return {
                      ...field,
                      value,
                      isEmpty: isEmpty(value),
                    };
                  })
                  .filter((field) => !(field.hideWhenEmpty && field.isEmpty))
              : undefined;
            const sectionActions = Array.isArray(section.actions)
              ? section.actions
                  .map((id) => actions.find((action) => action.id === id))
                  .filter(
                    (action): action is DetailsAction =>
                      !!action && action.visible !== false,
                  )
              : [];
            return {
              ...section,
              restrictedIconVisible: this.showRestrictedIcon(
                section,
                userGroups,
              ),
              fields,
              sectionActions,
            };
          })
          .filter(
            (section) =>
              !(
                section.hideWhenEmpty &&
                Array.isArray(section.fields) &&
                section.fields.every((field) => field.isEmpty)
              ),
          ),
      ),
    );
  }

  ngAfterContentInit() {
    this.sectionTemplateDirectives?.forEach((directive) =>
      this.sectionTemplates.set(directive.type, directive.templateRef),
    );
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }

  getSectionTemplate(type: string): TemplateRef<any> | undefined {
    return this.sectionTemplates.get(type);
  }

  /**
   * Checks if the current user can view a section based on authorization
   */
  showTile(
    section: DetailsSectionConfig,
    userGroups: string[],
    user: unknown,
  ): boolean {
    if (!section.visible) {
      return false;
    }

    if (!section.authorization || section.authorization.length === 0) {
      return true;
    }

    if (!user) {
      return false;
    }

    return section.authorization.some((group) => userGroups.includes(group));
  }

  /**
   * Checks if a section has restricted access and should show the lock icon
   */
  showRestrictedIcon(
    section: DetailsSectionConfig,
    userGroups: string[],
  ): boolean {
    if (!this.restrictedIconVisible) {
      // the icon is disabled by configuration
      return false;
    }
    if (!section.authorization || section.authorization.length === 0) {
      return false;
    }
    if (this.restrictedIconGroups.length == 0) {
      // the icon is visible to everybody
      return true;
    }
    // check if any of the user groups is listed in the group who can see the icon
    return this.restrictedIconGroups.some((group) =>
      userGroups.includes(group),
    );
  }

  /**
   * Formats authorization groups for tooltip display as a comma-separated list.
   */
  formatAuthorizedGroups(groups: string[] | undefined): string {
    if (!groups || groups.length === 0) {
      return "";
    }
    return groups.join(", ");
  }

  getHeaderColor(section: DetailsSectionConfig): string {
    return `var(--theme-${section.headerColor || "header-5"}-lighter)`;
  }

  getHeaderContrastColor(section: DetailsSectionConfig): string {
    return `var(--theme-${section.headerColor || "header-5"}-lighter-contrast)`;
  }

  onCopy(value: string) {
    navigator.clipboard.writeText(value).then(
      () => {
        const message = new Message(
          "Selected field has been copied to your clipboard",
          MessageType.Success,
          5000,
        );
        this.store.dispatch(showMessageAction({ message }));
      },
      (err) => {
        const errorMessage = new Message(
          "Failed to copy selected field to clipboard",
          MessageType.Error,
          5000,
        );
        this.store.dispatch(showMessageAction({ message: errorMessage }));
        console.error("Could not copy text: ", err);
      },
    );
  }

  isUnsupportedFieldType(fieldType: string): boolean {
    const supportedTypes = Object.values(DetailsFieldType) as string[];
    return !supportedTypes.includes(fieldType);
  }

  transformDate(value: unknown, errorElement: string): string {
    if (typeof value !== "string") {
      return errorElement;
    }
    try {
      return this.datePipe.transform(value, "yyyy-MM-dd HH:mm");
    } catch {
      return errorElement;
    }
  }

  handleFieldValue(
    fieldType: string,
    value: string | string[],
    entity: T,
    source: string,
    internalLinkLabel = "id",
  ): string | string[] | InternalLinkItem[] {
    const errorElement = `<span class="general-warning">Unsupported data type</span>`;

    switch (fieldType) {
      case DetailsFieldType.TEXT:
      case DetailsFieldType.COPY:
        if (Array.isArray(value)) {
          return value.length > 0 ? value.join(" , ") : null;
        }
        return typeof value === "string" ? value : JSON.stringify(value);
      case DetailsFieldType.LINKY:
        return typeof value === "string" ? value : errorElement;
      case DetailsFieldType.DATE:
        return this.transformDate(value, errorElement);
      case DetailsFieldType.TAG:
        if (Array.isArray(value)) {
          return value.length > 0 ? value : [null];
        }
        return typeof value === "string" ? [value] : ["Unsupported data type"];

      case DetailsFieldType.INTERNALLINK:
        return this.adapter.getInternalLinkItems(
          entity,
          source,
          internalLinkLabel,
        );

      default:
        return "Unsupported data type";
    }
  }

  /**
   * Applies a configured display pipe to a field's raw value.
   */
  applyPipe(raw: unknown, pipe: string): string {
    if (raw == null || raw === "") {
      return raw as string;
    }
    switch (pipe) {
      case "filesize":
        return this.fileSizePipe.transform(Number(raw));
      case "descriptionTitle":
        return this.descriptionTitlePipe.transform(String(raw));
      case "date":
        return this.transformDate(raw, "Unsupported data type");
      default:
        return raw as string;
    }
  }

  toggleJsonView(section: DetailsSectionConfig) {
    if (this.jsonViewVisible.has(section)) {
      this.jsonViewVisible.delete(section);
    } else {
      this.jsonViewVisible.add(section);
    }
  }

  isJsonViewVisible(section: DetailsSectionConfig): boolean {
    return this.jsonViewVisible.has(section);
  }

  getThumbnail(entity: T | undefined, source?: string): string {
    if (!source) {
      return "";
    }
    const value = this.adapter.getValue(entity, source);
    return typeof value === "string" ? value : "";
  }

  getScientificMetadata(entity: T | undefined, source?: string): any {
    return this.adapter.getScientificMetadata?.(entity, source) ?? null;
  }

  emptyMetadataTable(entity: T | undefined): boolean {
    return this.adapter.emptyMetadataTable
      ? this.adapter.emptyMetadataTable(entity)
      : true;
  }
}

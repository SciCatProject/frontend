import { Component, NO_ERRORS_SCHEMA, SimpleChange } from "@angular/core";
import { DatePipe } from "@angular/common";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { StoreModule } from "@ngrx/store";
import { TranslateService } from "@ngx-translate/core";
import { of } from "rxjs";

import { AppConfigService } from "app-config.service";

import { ConfigurableDetailsModule } from "./configurable-details.module";
import { ConfigurableDetailsComponent } from "./configurable-details.component";
import { DetailsEntityAdapter } from "./details-entity-adapter.interface";
import { DetailsFieldType } from "./configurable-details.models";
import { getNestedValue, isEmpty } from "./configurable-details.utils";

@Component({
  template: `
    <configurable-details
      [sections]="sections"
      [entity$]="entity$"
      [userGroups$]="userGroups$"
      [user$]="user$"
      [adapter]="adapter"
      [restrictedIconVisible]="restrictedIconVisible"
      [restrictedIconGroups]="restrictedIconGroups"
    >
      <ng-template appDetailsSectionTemplate="custom" let-section="section">
        <div class="custom-section">{{ section.label }}</div>
      </ng-template>
    </configurable-details>
  `,
  standalone: false,
})
class TestHostComponent {
  sections: any[] = [];
  entity$ = of<any>(undefined);
  userGroups$ = of<string[]>([]);
  user$ = of<any>(undefined);
  restrictedIconVisible = false;
  restrictedIconGroups: string[] = [];
  adapter: DetailsEntityAdapter<any> = {
    getValue: (entity, source) => getNestedValue(entity, source),
    getInternalLinkItems: () => [],
    onInternalLink: () => {},
  };
}

const getConfig = () => ({
  jsonMetadataEnabled: true,
  tableSciDataEnabled: true,
});

function createEngine() {
  const fixture = TestBed.createComponent(ConfigurableDetailsComponent);
  const component = fixture.componentInstance;
  component.adapter = {
    getValue: (entity, source) => getNestedValue(entity, source),
    getInternalLinkItems: jasmine
      .createSpy("getInternalLinkItems")
      .and.returnValue([{ id: "s1", label: "S1" }]),
    onInternalLink: jasmine.createSpy("onInternalLink"),
  };
  return { fixture, component };
}

function initEngine(
  component: ConfigurableDetailsComponent,
  sections: any[],
  entity: any,
  userGroups: string[] = [],
  user: any = null,
) {
  component.sections = sections;
  component.entity$ = of(entity);
  component.userGroups$ = of(userGroups);
  component.user$ = of(user);
  component.ngOnChanges({
    sections: new SimpleChange(null, sections, true),
  });
  component.ngOnInit();
}

describe("ConfigurableDetailsComponent", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [ConfigurableDetailsModule, StoreModule.forRoot({})],
      declarations: [TestHostComponent],
      providers: [
        { provide: TranslateService, useValue: { instant: (k: string) => k } },
        { provide: AppConfigService, useValue: { getConfig } },
      ],
    });
  });

  describe("view computation", () => {
    it("should sort sections and fields by order", () => {
      const { component } = createEngine();
      initEngine(
        component,
        [
          {
            type: "regular",
            label: "B",
            order: 2,
            row: 1,
            col: 1,
            fields: [
              { element: "text", source: "b", order: 1 },
              { element: "text", source: "a", order: 0 },
            ],
          },
          { type: "regular", label: "A", order: 1, row: 1, col: 1 },
        ],
        {},
      );

      component.view$.subscribe((sections) => {
        expect(sections.map((s) => s.label)).toEqual(["A", "B"]);
        expect(sections[1].fields.map((f) => f.source)).toEqual(["a", "b"]);
      });
    });

    it("should filter out sections with visible false", () => {
      const { component } = createEngine();
      initEngine(
        component,
        [
          { type: "regular", label: "shown", order: 0, row: 1, col: 1 },
          {
            type: "regular",
            label: "hidden",
            order: 1,
            row: 1,
            col: 1,
            visible: false,
          },
        ],
        {},
      );

      component.view$.subscribe((sections) => {
        expect(sections.map((s) => s.label)).toEqual(["shown"]);
      });
    });

    it("should hide authorized sections when there is no user", () => {
      const { component } = createEngine();
      initEngine(
        component,
        [
          {
            type: "regular",
            label: "restricted",
            order: 0,
            row: 1,
            col: 1,
            authorization: ["admin"],
          },
        ],
        {},
        [],
        null,
      );

      component.view$.subscribe((sections) => {
        expect(sections.length).toBe(0);
      });
    });

    it("should show authorized sections when the user belongs to a listed group", () => {
      const { component } = createEngine();
      initEngine(
        component,
        [
          {
            type: "regular",
            label: "restricted",
            order: 0,
            row: 1,
            col: 1,
            authorization: ["admin"],
          },
        ],
        {},
        ["admin"],
        { id: "user1" },
      );

      component.view$.subscribe((sections) => {
        expect(sections.map((s) => s.label)).toEqual(["restricted"]);
      });
    });

    it("should compute field values through the adapter and flag empty values", () => {
      const { component } = createEngine();
      initEngine(
        component,
        [
          {
            type: "regular",
            label: "General",
            order: 0,
            row: 1,
            col: 1,
            fields: [
              { element: "text", source: "title", order: 0 },
              { element: "text", source: "missing", order: 1 },
            ],
          },
        ],
        { title: "My Dataset" },
      );

      component.view$.subscribe((sections) => {
        const fields = sections[0].fields;
        expect(fields[0].value).toBe("My Dataset");
        expect(fields[0].isEmpty).toBeFalse();
        expect(fields[1].isEmpty).toBeTrue();
      });
    });
  });

  describe("showRestrictedIcon", () => {
    it("should return false when the icon is disabled by configuration", () => {
      const { component } = createEngine();
      component.restrictedIconVisible = false;
      component.restrictedIconGroups = [];
      expect(
        component.showRestrictedIcon({ authorization: ["admin"] } as any, [
          "admin",
        ]),
      ).toBeFalse();
    });

    it("should return true for everyone when no groups are configured", () => {
      const { component } = createEngine();
      component.restrictedIconVisible = true;
      component.restrictedIconGroups = [];
      expect(
        component.showRestrictedIcon({ authorization: ["admin"] } as any, [
          "user",
        ]),
      ).toBeTrue();
    });

    it("should only show the icon to configured groups", () => {
      const { component } = createEngine();
      component.restrictedIconVisible = true;
      component.restrictedIconGroups = ["admin"];
      const section = { authorization: ["admin"] } as any;
      expect(component.showRestrictedIcon(section, ["admin"])).toBeTrue();
      expect(component.showRestrictedIcon(section, ["user"])).toBeFalse();
    });

    it("should return false for sections without authorization", () => {
      const { component } = createEngine();
      component.restrictedIconVisible = true;
      component.restrictedIconGroups = [];
      expect(component.showRestrictedIcon({} as any, [])).toBeFalse();
    });
  });

  describe("handleFieldValue", () => {
    it("should join an array of text with a comma", () => {
      const { component } = createEngine();
      expect(
        component.handleFieldValue("text", ["a", "b"], {} as any, "x"),
      ).toBe("a , b");
    });

    it("should return null for an empty text array", () => {
      const { component } = createEngine();
      expect(component.handleFieldValue("text", [], {} as any, "x")).toBe(null);
    });

    it("should return a plain string unchanged", () => {
      const { component } = createEngine();
      expect(component.handleFieldValue("text", "hello", {} as any, "x")).toBe(
        "hello",
      );
    });

    it("should return link items for internalLink", () => {
      const { component } = createEngine();
      const dataset = {
        sampleIds: ["s1"],
        samples: [{ sampleId: "s1", description: "S1" }],
      } as any;
      expect(
        component.handleFieldValue(
          "internalLink",
          ["s1"],
          dataset,
          "sampleIds",
          "description",
        ),
      ).toEqual([{ id: "s1", label: "S1" }]);
      expect(component.adapter.getInternalLinkItems).toHaveBeenCalledWith(
        dataset,
        "sampleIds",
        "description",
      );
    });

    it("should wrap a tag array", () => {
      const { component } = createEngine();
      expect(
        component.handleFieldValue("tag", ["a", "b"], {} as any, "x"),
      ).toEqual(["a", "b"]);
    });

    it("should transform date values with the date pipe format", () => {
      const { component } = createEngine();
      const datePipe = TestBed.inject(DatePipe);
      const value = "2024-02-27T12:26:57.313Z";
      expect(component.handleFieldValue("date", value, {} as any, "x")).toBe(
        datePipe.transform(value, "yyyy-MM-dd HH:mm"),
      );
    });

    it("should return the error element for unsupported types", () => {
      const { component } = createEngine();
      expect(component.handleFieldValue("unknown", "v", {} as any, "x")).toBe(
        "Unsupported data type",
      );
    });
  });

  describe("isUnsupportedFieldType", () => {
    it("should accept all known field types", () => {
      const { component } = createEngine();
      Object.values(DetailsFieldType).forEach((type) => {
        expect(component.isUnsupportedFieldType(type)).toBeFalse();
      });
    });

    it("should reject unknown field types", () => {
      const { component } = createEngine();
      expect(component.isUnsupportedFieldType("nope")).toBeTrue();
    });
  });

  describe("isEmpty", () => {
    [null, undefined, "", [], [null]].forEach((value) => {
      it(`should treat ${JSON.stringify(value)} as empty`, () => {
        expect(isEmpty(value)).toBeTrue();
      });
    });

    it("should treat a non-empty value as not empty", () => {
      expect(isEmpty("x")).toBeFalse();
      expect(isEmpty(["a"])).toBeFalse();
    });
  });

  describe("getHeaderColor", () => {
    it("should return header-5 when no color is configured", () => {
      const { component } = createEngine();
      expect(component.getHeaderColor({ type: "regular" } as any)).toBe(
        "var(--theme-header-5-lighter)",
      );
    });

    it("should resolve a theme palette name to the palette css variable", () => {
      const { component } = createEngine();
      const section = { type: "regular", headerColor: "header-2" } as any;
      expect(component.getHeaderColor(section)).toBe(
        "var(--theme-header-2-lighter)",
      );
    });
  });

  describe("getHeaderContrastColor", () => {
    it("should return header-5 contrast when no color is configured", () => {
      const { component } = createEngine();
      expect(component.getHeaderContrastColor({ type: "regular" } as any)).toBe(
        "var(--theme-header-5-lighter-contrast)",
      );
    });

    it("should resolve a theme palette name to its contrast css variable", () => {
      const { component } = createEngine();
      const section = { type: "regular", headerColor: "header-2" } as any;
      expect(component.getHeaderContrastColor(section)).toBe(
        "var(--theme-header-2-lighter-contrast)",
      );
    });
  });

  describe("rendering through a host", () => {
    let fixture: ComponentFixture<TestHostComponent>;
    let host: TestHostComponent;

    beforeEach(() => {
      fixture = TestBed.createComponent(TestHostComponent);
      host = fixture.componentInstance;
    });

    it("should render a regular section with field labels and values", () => {
      host.entity$ = of({ title: "My Dataset", keywords: ["a", "b"] });
      host.sections = [
        {
          type: "regular",
          label: "General Information",
          order: 0,
          row: 1,
          col: 10,
          fields: [
            { element: "text", source: "title", order: 0 },
            { element: "text", source: "missing", order: 1 },
          ],
        },
      ];
      fixture.detectChanges();

      const labels = Array.from(
        fixture.nativeElement.querySelectorAll('[data-cy="field-label"]'),
      ).map((el: any) => el.textContent.trim());
      expect(labels).toEqual(["title", "missing"]);

      const cells = Array.from(
        fixture.nativeElement.querySelectorAll("td"),
      ).map((el: any) => el.textContent.trim());
      expect(cells[0]).toContain("My Dataset");
      expect(cells[1]).toBe("-");
    });

    it("should render entity-specific section types through projected templates", () => {
      host.entity$ = of({ title: "x" });
      host.sections = [
        { type: "custom", label: "Custom Section", order: 0, row: 1, col: 10 },
      ];
      fixture.detectChanges();

      const custom = fixture.nativeElement.querySelector(".custom-section");
      expect(custom).toBeTruthy();
      expect(custom.textContent.trim()).toBe("Custom Section");
    });

    it("should call the adapter when an internal link is clicked", () => {
      host.entity$ = of({ sampleIds: ["s1"] });
      host.adapter = {
        getValue: (entity, source) => getNestedValue(entity, source),
        getInternalLinkItems: () => [{ id: "s1", label: "s1" }],
        onInternalLink: jasmine.createSpy("onInternalLink"),
      };
      host.sections = [
        {
          type: "regular",
          label: "Related",
          order: 0,
          row: 1,
          col: 10,
          fields: [{ element: "internalLink", source: "sampleIds", order: 0 }],
        },
      ];
      fixture.detectChanges();

      const link: HTMLAnchorElement =
        fixture.nativeElement.querySelector("td a");
      expect(link.textContent.trim()).toBe("s1");
      link.click();
      expect(host.adapter.onInternalLink).toHaveBeenCalledWith(
        "sampleIds",
        "s1",
      );
    });

    it("should not render anything when the entity is not loaded", () => {
      host.entity$ = of(undefined);
      host.sections = [
        { type: "regular", label: "General", order: 0, row: 1, col: 10 },
      ];
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(".custom-grid")).toBeNull();
    });
  });

  describe("plan-2 engine extensions through a host", () => {
    let fixture: ComponentFixture<TestHostComponent>;
    let host: TestHostComponent;

    beforeEach(() => {
      fixture = TestBed.createComponent(TestHostComponent);
      host = fixture.componentInstance;
    });

    it("should apply the filesize pipe to a field value", () => {
      host.entity$ = of({ size: 2048 });
      host.sections = [
        {
          type: "regular",
          label: "Files",
          order: 0,
          row: 1,
          col: 10,
          fields: [
            { element: "text", source: "size", order: 0, pipe: "filesize" },
          ],
        },
      ];
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain("2 KiB");
    });

    it("should omit fields with hideWhenEmpty when the value is empty", () => {
      host.entity$ = of({ title: "x" });
      host.sections = [
        {
          type: "regular",
          label: "General",
          order: 0,
          row: 1,
          col: 10,
          fields: [
            { element: "text", source: "title", order: 0 },
            {
              element: "text",
              source: "missing",
              order: 1,
              hideWhenEmpty: true,
            },
          ],
        },
      ];
      fixture.detectChanges();

      const labels = Array.from(
        fixture.nativeElement.querySelectorAll('[data-cy="field-label"]'),
      ).map((el: any) => el.textContent.trim());
      expect(labels).toEqual(["title"]);
    });

    it("should omit a section with hideWhenEmpty when all its fields are empty", () => {
      host.entity$ = of({ title: "x" });
      host.sections = [
        { type: "regular", label: "General", order: 0, row: 1, col: 10 },
        {
          type: "regular",
          label: "Empty Section",
          order: 1,
          row: 1,
          col: 10,
          hideWhenEmpty: true,
          fields: [
            {
              element: "text",
              source: "missing",
              order: 0,
              hideWhenEmpty: true,
            },
          ],
        },
      ];
      fixture.detectChanges();

      const labels = Array.from(
        fixture.nativeElement.querySelectorAll('[data-cy="section-label"]'),
      ).map((el: any) => el.textContent.trim());
      expect(labels.some((l) => l.includes("General"))).toBeTrue();
      expect(labels.some((l) => l.includes("Empty Section"))).toBeFalse();
    });

    it("should render section actions and call the handler on click", () => {
      const handler = jasmine.createSpy("handler");
      host.entity$ = of({ title: "x" });
      host.adapter = {
        getValue: (entity, source) => getNestedValue(entity, source),
        getInternalLinkItems: () => [],
        onInternalLink: () => {},
        getActions: () => [
          { id: "doIt", label: "Do it", dataCy: "doItButton", handler },
          { id: "hidden", label: "Hidden", visible: false, handler },
        ],
      };
      host.sections = [
        {
          type: "regular",
          label: "General",
          order: 0,
          row: 1,
          col: 10,
          actions: ["doIt", "hidden"],
          fields: [{ element: "text", source: "title", order: 0 }],
        },
      ];
      fixture.detectChanges();

      const button: HTMLButtonElement = fixture.nativeElement.querySelector(
        '[data-cy="doItButton"]',
      );
      expect(button).toBeTruthy();
      expect(button.textContent).toContain("Do it");
      expect(
        fixture.nativeElement.querySelectorAll("mat-card-actions button")
          .length,
      ).toBe(1);
      button.click();
      expect(handler).toHaveBeenCalled();
    });

    it("should render an actions section as a standalone button card", () => {
      const handler = jasmine.createSpy("handler");
      host.entity$ = of({ title: "x" });
      host.adapter = {
        getValue: (entity, source) => getNestedValue(entity, source),
        getInternalLinkItems: () => [],
        onInternalLink: () => {},
        getActions: () => [
          { id: "edit", label: "Edit", buttonId: "editBtn", handler },
        ],
      };
      host.sections = [
        {
          type: "actions",
          label: "Actions",
          order: 0,
          row: 1,
          col: 10,
          actions: ["edit"],
        },
      ];
      fixture.detectChanges();

      const button: HTMLButtonElement =
        fixture.nativeElement.querySelector("#editBtn");
      expect(button).toBeTruthy();
      button.click();
      expect(handler).toHaveBeenCalled();
    });

    it("should toggle the jsonView section", () => {
      host.entity$ = of({ title: "x" });
      host.sections = [
        {
          type: "jsonView",
          label: "JSON View",
          order: 0,
          row: 1,
          col: 10,
        },
      ];
      fixture.detectChanges();

      const button: HTMLButtonElement = fixture.nativeElement.querySelector(
        '[data-cy="showHideMetadata"]',
      );
      expect(button).toBeTruthy();
      expect(button.textContent).toContain("Show Metadata");
      button.click();
      fixture.detectChanges();
      expect(button.textContent).toContain("Hide MetaData");
    });

    it("should render a thumbnail section from the configured source", () => {
      host.entity$ = of({
        metadata: { thumbnail: "data:image/png;base64,AAAA" },
      });
      host.sections = [
        {
          type: "thumbnail",
          label: "Thumbnail",
          source: "metadata.thumbnail",
          order: 0,
          row: 1,
          col: 2,
        },
      ];
      fixture.detectChanges();

      const img = fixture.nativeElement.querySelector(
        'img[src="data:image/png;base64,AAAA"]',
      );
      expect(img).toBeTruthy();
    });

    it("should render no thumbnail when the source is empty", () => {
      host.entity$ = of({ metadata: {} });
      host.sections = [
        {
          type: "thumbnail",
          label: "Thumbnail",
          source: "metadata.thumbnail",
          order: 0,
          row: 1,
          col: 2,
        },
      ];
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector("img")).toBeNull();
    });
  });
});

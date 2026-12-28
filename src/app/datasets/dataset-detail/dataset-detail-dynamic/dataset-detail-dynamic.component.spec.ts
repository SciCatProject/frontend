import { NO_ERRORS_SCHEMA } from "@angular/core";
import { ComponentFixture, TestBed, waitForAsync } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { SharedScicatFrontendModule } from "shared/shared.module";
import { ConfigurableDetailsModule } from "shared/modules/configurable-details/configurable-details.module";
import { ConfigurableDetailsComponent } from "shared/modules/configurable-details/configurable-details.component";

import { Store, StoreModule } from "@ngrx/store";

import { ActivatedRoute, Router } from "@angular/router";
import { MockActivatedRoute } from "shared/MockStubs";
import { AppConfigService } from "app-config.service";

import { DatasetDetailDynamicComponent } from "./dataset-detail-dynamic.component";
import { TranslateService } from "@ngx-translate/core";
import { of } from "rxjs";

describe("DatasetDetailDynamicComponent", () => {
  let component: DatasetDetailDynamicComponent;
  let fixture: ComponentFixture<DatasetDetailDynamicComponent>;

  const router = {
    navigateByUrl: jasmine.createSpy("navigateByUrl"),
    parseUrl: jasmine.createSpy("parseUrl").and.callFake((url: string) => url),
    serializeUrl: jasmine
      .createSpy("serializeUrl")
      .and.callFake((url: string) => url),
  };

  const getConfig = () => ({});

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [
        SharedScicatFrontendModule,
        ConfigurableDetailsModule,
        StoreModule.forRoot({}),
      ],
      providers: [
        { provide: TranslateService, useValue: { instant: (k: string) => k } },
        { provide: AppConfigService, useValue: { getConfig } },
      ],
      declarations: [DatasetDetailDynamicComponent],
    });
    TestBed.overrideComponent(DatasetDetailDynamicComponent, {
      set: {
        providers: [
          { provide: Router, useValue: router },
          { provide: AppConfigService, useValue: { getConfig } },
          { provide: ActivatedRoute, useClass: MockActivatedRoute },
        ],
      },
    });

    TestBed.compileComponents();
    fixture = TestBed.createComponent(DatasetDetailDynamicComponent);
    component = fixture.componentInstance;
  }));

  afterEach(() => {
    fixture.destroy();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  const getEngine = () =>
    fixture.debugElement.query(By.directive(ConfigurableDetailsComponent))
      .componentInstance as ConfigurableDetailsComponent;

  describe("rendered internal link labels", () => {
    [
      {
        description: "shows names when related documents are included",
        related: {
          proposals: [{ proposalId: "p1", title: "My Proposal" }],
          samples: [{ sampleId: "s1", description: "My Sample" }],
          instruments: [{ pid: "i1", name: "My Instrument" }],
        },
        labels: ["My Proposal", "My Sample", "My Instrument"],
      },
      {
        description: "shows IDs when the response only contains IDs",
        related: {},
        labels: ["p1", "s1", "i1"],
      },
    ].forEach(({ description, related, labels }) => {
      it(description, () => {
        component.appConfig.datasetDetailComponent = {
          enableCustomizedComponent: true,
          customization: [
            {
              type: "regular",
              label: "Related Documents",
              order: 0,
              row: 1,
              col: 1,
              fields: [
                {
                  element: "internalLink",
                  source: "proposalIds",
                  internalLinkLabel: "title",
                  order: 0,
                },
                {
                  element: "internalLink",
                  source: "sampleIds",
                  internalLinkLabel: "description",
                  order: 1,
                },
                {
                  element: "internalLink",
                  source: "instrumentIds",
                  internalLinkLabel: "name",
                  order: 2,
                },
              ] as any,
            },
          ],
        };
        component.dataset$ = of({
          proposalIds: ["p1"],
          sampleIds: ["s1"],
          instrumentIds: ["i1"],
          ...related,
        } as any);
        component.userGroups$ = of([]);
        spyOn(TestBed.inject(Store), "select").and.returnValue(of(null));
        const click = spyOn(component.adapter, "onInternalLink");
        fixture.detectChanges();

        const links: HTMLAnchorElement[] = Array.from(
          fixture.nativeElement.querySelectorAll("td a"),
        );
        expect(links.map((link) => link.textContent.trim())).toEqual(labels);
        expect(links.map((link) => link.title)).toEqual(labels);
        links.forEach((link) => link.click());
        expect(click.calls.allArgs()).toEqual([
          ["proposalIds", "p1"],
          ["sampleIds", "s1"],
          ["instrumentIds", "i1"],
        ]);
      });
    });
  });

  it("should apply the label choice independently to each configured field", () => {
    component.appConfig.datasetDetailComponent = {
      enableCustomizedComponent: true,
      customization: [
        {
          type: "regular",
          label: "Related Documents",
          order: 0,
          row: 1,
          col: 1,
          fields: [
            {
              element: "internalLink",
              source: "proposalIds",
              internalLinkLabel: "title",
              order: 0,
            },
            {
              element: "internalLink",
              source: "instrumentIds",
              internalLinkLabel: "id",
              order: 1,
            },
            {
              element: "internalLink",
              source: "sampleIds",
              order: 2,
            },
          ] as any,
        },
      ],
    };
    component.dataset$ = of({
      proposalIds: ["p1"],
      proposals: [{ proposalId: "p1", title: "My Proposal" }],
      instrumentIds: ["i1"],
      instruments: [{ pid: "i1", name: "My Instrument" }],
      sampleIds: ["s1"],
      samples: [{ sampleId: "s1", description: "My Sample" }],
    } as any);
    component.userGroups$ = of([]);
    spyOn(TestBed.inject(Store), "select").and.returnValue(of(null));
    fixture.detectChanges();

    const subscription = getEngine().view$.subscribe((sections) => {
      expect(sections[0].fields.map((field) => field.value)).toEqual([
        [{ id: "p1", label: "My Proposal" }],
        [{ id: "i1", label: "i1" }],
        [{ id: "s1", label: "s1" }],
      ]);
    });
    subscription.unsubscribe();
  });
});

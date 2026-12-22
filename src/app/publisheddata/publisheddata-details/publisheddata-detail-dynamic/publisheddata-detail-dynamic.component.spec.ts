import { NO_ERRORS_SCHEMA } from "@angular/core";
import { ComponentFixture, TestBed, waitForAsync } from "@angular/core/testing";
import { ActivatedRoute, Router } from "@angular/router";
import { MockActivatedRoute, MockRouter } from "shared/MockStubs";
import { provideMockStore, MockStore } from "@ngrx/store/testing";
import { TranslateService } from "@ngx-translate/core";
import { PublishedData } from "@scicatproject/scicat-sdk-ts-angular";

import { AppConfigService } from "app-config.service";
import { SharedScicatFrontendModule } from "shared/shared.module";
import { ConfigurableDetailsModule } from "shared/modules/configurable-details/configurable-details.module";
import {
  clearCurrentPublishedDataAction,
  fetchPublishedDataAction,
} from "state-management/actions/published-data.actions";
import { selectCurrentPublishedData } from "state-management/selectors/published-data.selectors";
import {
  selectCurrentUser,
  selectIsAdmin,
  selectIsLoading,
  selectIsLoggedIn,
  selectUserAccessGroups,
} from "state-management/selectors/user.selectors";

import { PublisheddataDetailDynamicComponent } from "./publisheddata-detail-dynamic.component";
import { DEFAULT_PUBLISHED_DATA_DETAIL_CUSTOMIZATION } from "../../published-data-detail-customization.defaults";

const getConfig = () => ({
  jsonMetadataEnabled: true,
  landingPage: "https://landing.example/",
  publishedDataDetailComponent: {
    enableCustomizedComponent: true,
    tileRestrictedIconVisible: false,
    tileRestrictedIconGroups: ["admin"],
    customization: DEFAULT_PUBLISHED_DATA_DETAIL_CUSTOMIZATION,
  },
});

const createPublishedData = (status: string) =>
  ({
    doi: "10.1234/test-doi",
    title: "Published data title",
    abstract: "An abstract",
    status,
    datasetPids: ["pid1", "pid2"],
    numberOfFiles: 3,
    sizeOfArchive: 2048,
    metadata: {
      publicationYear: 2024,
      creators: [{ name: "Alice" }, { name: "Bob" }],
      contributors: [{ name: "Carol" }],
      affiliation: "ESS",
      publisher: { name: "ESS" },
      downloadLink: "https://download.example/file.zip",
      resourceType: "Dataset",
      dataDescription: "https://example.org/some-data-description",
      relatedPublications: ["10.1/pub"],
      thumbnail: "data:image/png;base64,AAAA",
    },
  }) as unknown as PublishedData;

describe("PublisheddataDetailDynamicComponent", () => {
  let component: PublisheddataDetailDynamicComponent;
  let fixture: ComponentFixture<PublisheddataDetailDynamicComponent>;
  let store: MockStore;

  const router = {
    navigateByUrl: jasmine.createSpy("navigateByUrl"),
    parseUrl: jasmine.createSpy("parseUrl").and.callFake((url: string) => url),
    serializeUrl: jasmine
      .createSpy("serializeUrl")
      .and.callFake((url: string) => url),
  };

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PublisheddataDetailDynamicComponent],
      imports: [SharedScicatFrontendModule, ConfigurableDetailsModule],
      providers: [
        provideMockStore(),
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useClass: MockActivatedRoute },
        { provide: AppConfigService, useValue: { getConfig } },
        { provide: TranslateService, useValue: { instant: (k: string) => k } },
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    store.overrideSelector(
      selectCurrentPublishedData,
      createPublishedData("private"),
    );
    store.overrideSelector(selectIsAdmin, false);
    store.overrideSelector(selectIsLoggedIn, true);
    store.overrideSelector(selectIsLoading, false);
    store.overrideSelector(selectCurrentUser, { id: "u1" } as any);
    store.overrideSelector(selectUserAccessGroups, []);
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(PublisheddataDetailDynamicComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should dispatch clear + fetch on init", () => {
    const dispatchSpy = spyOn(store, "dispatch");
    component.ngOnInit();
    expect(dispatchSpy.calls.allArgs()).toEqual([
      [clearCurrentPublishedDataAction()],
      [fetchPublishedDataAction({ id: component.doi })],
    ]);
  });

  it("should dispatch clear on destroy", () => {
    const dispatchSpy = spyOn(store, "dispatch");
    component.ngOnDestroy();
    expect(dispatchSpy).toHaveBeenCalledOnceWith(
      clearCurrentPublishedDataAction(),
    );
  });

  describe("default layout rendering", () => {
    it("should render the configured sections", () => {
      const labels = Array.from(
        fixture.nativeElement.querySelectorAll('[data-cy="section-label"]'),
      ).map((el: any) => el.textContent.trim());
      [
        "Publication Status",
        "General Information",
        "Creator Information",
        "File information",
        "Related Documents",
      ].forEach((label) =>
        expect(labels.some((l) => l.includes(label))).toBeTrue(),
      );
    });

    it("should render the status row with its data-cy and value", () => {
      const row = fixture.nativeElement.querySelector('[data-cy="status"]');
      expect(row).toBeTruthy();
      expect(row.textContent).toContain("private");
    });

    it("should render the doi row with id doiRow and a copy button with data-cy copyDoiButton", () => {
      expect(fixture.nativeElement.querySelector("#doiRow")).toBeTruthy();
      expect(
        fixture.nativeElement.querySelector('[data-cy="copyDoiButton"]'),
      ).toBeTruthy();
    });

    it("should join creator names", () => {
      const text: string = fixture.nativeElement.textContent;
      expect(text).toContain("Alice, Bob");
      expect(text).toContain("Carol");
    });

    it("should render the landing page URL computed from config and doi", () => {
      const anchors: HTMLAnchorElement[] = Array.from(
        fixture.nativeElement.querySelectorAll("td a[href]"),
      );
      const hrefs = anchors.map((a) => a.getAttribute("href"));
      expect(
        hrefs.some(
          (href) =>
            href.includes("landing.example") && href.includes("10.1234"),
        ),
      ).toBeTrue();
    });

    it("should apply the filesize pipe to sizeOfArchive", () => {
      expect(fixture.nativeElement.textContent).toContain("2 KiB");
    });

    it("should render datasetPids as internal links", () => {
      const links: HTMLAnchorElement[] = Array.from(
        fixture.nativeElement.querySelectorAll("td a"),
      );
      const labels = links.map((l) => l.textContent.trim());
      expect(labels).toContain("pid1");
      expect(labels).toContain("pid2");
    });

    it("should render the thumbnail image", () => {
      const img = fixture.nativeElement.querySelector(
        'img[src="data:image/png;base64,AAAA"]',
      );
      expect(img).toBeTruthy();
    });

    it("should hide the registeredTime row when status is not registered", () => {
      const labels = Array.from(
        fixture.nativeElement.querySelectorAll('[data-cy="field-label"]'),
      ).map((el: any) => el.textContent.trim());
      expect(labels).not.toContain("registeredTime");
    });
  });

  describe("actions", () => {
    it("should show publish and edit for a private record when logged in", () => {
      expect(
        fixture.nativeElement.querySelector('[data-cy="publishButton"]'),
      ).toBeTruthy();
      expect(fixture.nativeElement.querySelector("#editBtn")).toBeTruthy();
      expect(
        fixture.nativeElement.querySelector('[data-cy="registerButton"]'),
      ).toBeNull();
      expect(
        fixture.nativeElement.querySelector('[data-cy="editDatasetList"]'),
      ).toBeTruthy();
    });

    it("should hide workflow buttons when logged out", () => {
      store.overrideSelector(selectIsLoggedIn, false);
      store.overrideSelector(selectCurrentUser, undefined);
      store.refreshState();
      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector('[data-cy="publishButton"]'),
      ).toBeNull();
      expect(fixture.nativeElement.querySelector("#editBtn")).toBeTruthy();
    });

    it("should show register for a public record and edit only for admins", () => {
      store.overrideSelector(
        selectCurrentPublishedData,
        createPublishedData("public"),
      );
      store.refreshState();
      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector('[data-cy="registerButton"]'),
      ).toBeTruthy();
      expect(fixture.nativeElement.querySelector("#editBtn")).toBeNull();

      store.overrideSelector(selectIsAdmin, true);
      store.refreshState();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector("#editBtn")).toBeTruthy();
    });
  });

  describe("json view", () => {
    it("should toggle the metadata viewer", () => {
      const button: HTMLButtonElement = fixture.nativeElement.querySelector(
        '[data-cy="showHideMetadata"]',
      );
      expect(button).toBeTruthy();
      expect(button.textContent).toContain("Show Metadata");
      button.click();
      fixture.detectChanges();
      expect(button.textContent).toContain("Hide MetaData");
    });
  });

  describe("not found", () => {
    it("should show the error page when there is no record and loading finished", () => {
      store.overrideSelector(selectCurrentPublishedData, undefined);
      store.refreshState();
      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector(
          '[data-cy="published-data-not-found"]',
        ),
      ).toBeTruthy();
    });
  });
});

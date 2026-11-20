import { ComponentFixture, TestBed, waitForAsync } from "@angular/core/testing";
import { PublisheddataDetailsComponent } from "./publisheddata-details.component";
import {
  MockActivatedRoute,
  MockPublishedDataApi,
  MockRouter,
} from "shared/MockStubs";
import { provideMockStore, MockStore } from "@ngrx/store/testing";
import { NgxJsonViewerModule } from "ngx-json-viewer";
import { Router, ActivatedRoute } from "@angular/router";
import { LinkyModule } from "ngx-linky";
import { SharedScicatFrontendModule } from "shared/shared.module";
import { MatCardModule } from "@angular/material/card";
import { MatIconModule } from "@angular/material/icon";
import { MatButtonModule } from "@angular/material/button";
import { AppConfigService } from "app-config.service";
import { MatDialog } from "@angular/material/dialog";
import { of } from "rxjs";
import { PublisheddataEditComponent } from "publisheddata/publisheddata-edit/publisheddata-edit.component";
import { fetchPublishedDataAction } from "state-management/actions/published-data.actions";
import { ClipboardService } from "shared/services/clipboard.service";
import {
  PublishedData,
  PublishedDataService,
} from "@scicatproject/scicat-sdk-ts-angular";
import {
  selectCurrentPublishedData,
  selectPublishedDataConfig,
} from "state-management/selectors/published-data.selectors";
import {
  selectIsAdmin,
  selectIsLoggedIn,
} from "state-management/selectors/user.selectors";

const getConfig = () => ({
  editMetadataEnabled: true,
  editPublishedData: true,
  jsonMetadataEnabled: true,
});

const createPublishedData = (status: string) =>
  ({
    doi: "10.1234/test-doi",
    title: "Published data title",
    status,
    metadata: {},
  }) as PublishedData;

describe("PublisheddataDetailsComponent", () => {
  let component: PublisheddataDetailsComponent;
  let fixture: ComponentFixture<PublisheddataDetailsComponent>;
  let store: MockStore;
  let clipboardService: jasmine.SpyObj<ClipboardService>;
  const dialog = {
    open: jasmine
      .createSpy("open")
      .and.returnValue({ afterClosed: () => of(undefined) }),
  };

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [PublisheddataDetailsComponent],
      imports: [
        MatButtonModule,
        MatCardModule,
        MatIconModule,
        NgxJsonViewerModule,
        LinkyModule,
        SharedScicatFrontendModule,
      ],
      providers: [
        provideMockStore(),
        { provide: Router, useClass: MockRouter },
        { provide: ActivatedRoute, useClass: MockActivatedRoute },
        { provide: PublishedDataService, useClass: MockPublishedDataApi },
        { provide: AppConfigService, useValue: { getConfig } },
        { provide: MatDialog, useValue: dialog },
        {
          provide: ClipboardService,
          useValue: jasmine.createSpyObj("ClipboardService", [
            "copyToClipboard",
          ]),
        },
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    clipboardService = TestBed.inject(
      ClipboardService,
    ) as jasmine.SpyObj<ClipboardService>;
    store.overrideSelector(
      selectCurrentPublishedData,
      createPublishedData("public"),
    );
    store.overrideSelector(selectPublishedDataConfig, {
      metadataSchema: {
        type: "object",
        required: ["creators"],
        properties: { creators: { type: "array", title: "Creators" } },
      },
      uiSchema: {},
    });
    store.overrideSelector(selectIsAdmin, false);
    store.overrideSelector(selectIsLoggedIn, false);
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(PublisheddataDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  describe("#onEditClick()", () => {
    it("should open the edit dialog and reload the record when it closes", () => {
      const dispatchSpy = spyOn(store, "dispatch");
      component.doi = "10.1234/test-doi";

      component.onEditClick();

      expect(dialog.open).toHaveBeenCalledWith(
        PublisheddataEditComponent,
        jasmine.objectContaining({ disableClose: true }),
      );
      expect(dispatchSpy).toHaveBeenCalledWith(
        fetchPublishedDataAction({ id: "10.1234/test-doi" }),
      );
    });
  });

  describe("publish readiness", () => {
    const readinessRow = () =>
      fixture.debugElement.nativeElement.querySelector(
        '[data-cy="publishReadiness"]',
      );

    const show = (publishedData: PublishedData) => {
      store.overrideSelector(selectCurrentPublishedData, publishedData);
      store.overrideSelector(selectIsLoggedIn, true);
      store.refreshState();
      fixture.detectChanges();
    };

    it("should list what a private record still needs", () => {
      show({
        ...createPublishedData("private"),
        abstract: "Abstract",
      } as PublishedData);

      expect(component.missingForPublish).toEqual(["Creators"]);
      expect(readinessRow().textContent).toContain("Not yet. Missing:");
      expect(readinessRow().querySelector("strong").textContent).toContain(
        "Creators",
      );
      expect(
        readinessRow().querySelector('[data-cy="completeMetadata"]'),
      ).not.toBeNull();
    });

    it("should say yes when nothing is missing", () => {
      show({
        ...createPublishedData("private"),
        abstract: "Abstract",
        metadata: { creators: [{ name: "Creator" }] },
      } as PublishedData);

      expect(component.missingForPublish).toEqual([]);
      expect(readinessRow().textContent).toContain("Yes");
    });

    it("should not show for records that are already public", () => {
      show(createPublishedData("public"));

      expect(readinessRow()).toBeNull();
    });

    it("should not show when the user is not logged in", () => {
      expect(readinessRow()).toBeNull();
    });
  });

  describe("copy DOI", () => {
    it("should delegate copying the DOI to ClipboardService", () => {
      component.onCopyClick("10.1234/test-doi");

      expect(clipboardService.copyToClipboard).toHaveBeenCalledWith(
        "10.1234/test-doi",
        "copied to your clipboard.",
      );
    });
  });

  describe("login state", () => {
    it("should hide status actions when the user is not logged in", () => {
      const compiled = fixture.debugElement.nativeElement;
      expect(compiled.querySelector('[data-cy="registerButton"]')).toBeNull();
    });

    it("should show status actions when the user is logged in", () => {
      store.overrideSelector(selectIsLoggedIn, true);
      store.refreshState();
      fixture.detectChanges();

      const compiled = fixture.debugElement.nativeElement;
      expect(
        compiled.querySelector('[data-cy="registerButton"]'),
      ).not.toBeNull();
    });
  });

  describe("appconfig settings", () => {
    beforeEach(() => {
      fixture = TestBed.createComponent(PublisheddataDetailsComponent);
      component = fixture.componentInstance;
      component.appConfig.jsonMetadataEnabled = false;
      fixture.detectChanges();
    });
    it("button should not appear if not loginFormEnabled", () => {
      const compiled = fixture.debugElement.nativeElement;
      expect(compiled.querySelector("#editBtn")).toBeNull();
      expect(compiled.querySelector("#jsonMetadataContainer")).toBeNull();
    });
  });
});

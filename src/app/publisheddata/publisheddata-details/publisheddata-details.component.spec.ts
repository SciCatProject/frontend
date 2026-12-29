import {
  ComponentFixture,
  TestBed,
  waitForAsync,
  fakeAsync,
  flushMicrotasks,
} from "@angular/core/testing";
import { buildDefaultPublishedDataActions } from "shared/modules/configurable-actions/configurable-actions.defaults";
import { PublisheddataDetailsComponent } from "./publisheddata-details.component";
import {
  MockActivatedRoute,
  MockAuthService,
  MockPublishedDataApi,
  MockRouter,
  MockUserApi,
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
import { ClipboardService } from "shared/services/clipboard.service";
import {
  Configuration as ApiConfiguration,
  PublishedData,
  PublishedDataService,
  UsersService,
} from "@scicatproject/scicat-sdk-ts-angular";
import { AuthService } from "shared/services/auth/auth.service";
import {
  provideHttpClient,
  withInterceptorsFromDi,
} from "@angular/common/http";
import { selectCurrentPublishedData } from "state-management/selectors/published-data.selectors";
import {
  clearCurrentPublishedDataAction,
  fetchPublishedDataAction,
} from "state-management/actions/published-data.actions";
import {
  selectCurrentUser,
  selectIsAdmin,
  selectIsLoading,
  selectIsLoggedIn,
} from "state-management/selectors/user.selectors";
import { Actions } from "@ngrx/effects";
import { Subject } from "rxjs";
import * as publicationActions from "state-management/actions/published-data.actions";
import { ConfigurableActionComponent } from "shared/modules/configurable-actions/configurable-action.component";

const getConfig = () => ({
  editMetadataEnabled: true,
  editPublishedData: true,
  jsonMetadataEnabled: true,
  publishedDataActionsEnabled: true,
  publishedDataActions: [
    {
      id: "test-action",
      label: "Test Action",
      type: "link",
      url: "https://example.com",
    },
  ],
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
  let actions: Subject<any>;
  let clipboardService: jasmine.SpyObj<ClipboardService>;

  beforeEach(waitForAsync(() => {
    actions = new Subject();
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
        provideHttpClient(withInterceptorsFromDi()),
        provideMockStore(),
        { provide: Actions, useFactory: () => new Actions(actions) },
        { provide: Router, useClass: MockRouter },
        { provide: ActivatedRoute, useClass: MockActivatedRoute },
        { provide: PublishedDataService, useClass: MockPublishedDataApi },
        { provide: UsersService, useClass: MockUserApi },
        { provide: AuthService, useClass: MockAuthService },
        { provide: AppConfigService, useValue: { getConfig } },
        {
          provide: ApiConfiguration,
          useValue: { basePath: "" },
        },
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
    store.overrideSelector(selectIsAdmin, false);
    store.overrideSelector(selectCurrentUser, {
      id: "test-user",
      username: "test",
      email: "test@test.com",
      authStrategy: "local",
    });
    store.overrideSelector(selectIsLoggedIn, false);
    store.overrideSelector(selectIsLoading, false);
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(PublisheddataDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  describe("#ngOnInit()", () => {
    it("should clear the current published data before fetching", () => {
      const dispatchSpy = spyOn(store, "dispatch");

      component.ngOnInit();

      const id = component.doi;
      expect(dispatchSpy.calls.allArgs()).toEqual([
        [clearCurrentPublishedDataAction()],
        [fetchPublishedDataAction({ id })],
      ]);
    });
  });

  describe("#ngOnDestroy()", () => {
    it("should dispatch a clearCurrentPublishedDataAction", () => {
      const dispatchSpy = spyOn(store, "dispatch");

      component.ngOnDestroy();

      expect(dispatchSpy).toHaveBeenCalledOnceWith(
        clearCurrentPublishedDataAction(),
      );
    });
  });

  describe("transition safety", () => {
    it("opens only one confirmation and releases both control sets on cancellation", () => {
      const child = fixture.debugElement.query(
        (element) =>
          element.componentInstance instanceof ConfigurableActionComponent,
      ).componentInstance as ConfigurableActionComponent;
      child.actionConfig = buildDefaultPublishedDataActions()[1];
      const closed = new Subject();
      const dialog = spyOn(child.dialog, "open").and.returnValue({
        afterClosed: () => closed,
      } as any);
      const request = spyOn(window, "fetch");
      const dispatch = spyOn(store, "dispatch");
      child.performAction();
      child.performAction();
      component.onPublishClick(component.doi);
      expect(dialog).toHaveBeenCalledTimes(1);
      expect(dispatch).not.toHaveBeenCalled();
      closed.next(undefined);
      expect(component.transition.busy).toBeFalse();
      expect(request).not.toHaveBeenCalled();
    });

    it("offers recovery if an in-flight configurable action is removed", fakeAsync(() => {
      const child = fixture.debugElement.query(
        (element) =>
          element.componentInstance instanceof ConfigurableActionComponent,
      ).componentInstance as ConfigurableActionComponent;
      child.actionConfig = buildDefaultPublishedDataActions()[0];
      spyOn(window, "fetch").and.returnValue(new Promise(() => {}));
      child.performAction();
      child.ngOnDestroy();
      flushMicrotasks();
      expect(component.transition.phase).toBe("unknown");
      expect(component.transition.busy).toBeTrue();
    }));
    it("blocks legacy controls during configurable XHR and refreshes after failure", fakeAsync(() => {
      const dispatch = spyOn(store, "dispatch");
      const child = fixture.debugElement.query(
        (element) =>
          element.componentInstance instanceof ConfigurableActionComponent,
      ).componentInstance as ConfigurableActionComponent;
      child.actionConfig = buildDefaultPublishedDataActions()[0];
      const request = spyOn(window, "fetch").and.returnValue(
        Promise.reject(new TypeError("Lost response")),
      );
      child.performAction();
      child.performAction();
      component.onAmendClick(component.doi);
      expect(request).toHaveBeenCalledTimes(1);
      expect(dispatch).not.toHaveBeenCalled();
      // The record DOI in this fixture differs from the mocked route ID.
      component.doi = child.actionItems.publisheddata![0].doi;
      flushMicrotasks();
      expect(component.transition.phase).toBe("refreshing");
      expect(dispatch).toHaveBeenCalledWith(
        fetchPublishedDataAction({ id: component.doi }),
      );
    }));

    it("ignores legacy completion from a previous record", () => {
      component.onPublishClick(component.doi);
      const dispatch = spyOn(store, "dispatch");
      actions.next(
        publicationActions.publishPublishedDataCompleteAction({
          publishedData: {
            ...createPublishedData("public"),
            doi: "old-record",
          },
        }),
      );
      actions.next(
        publicationActions.amendPublishedDataFailedAction({
          error: [],
          doi: "old-record",
        }),
      );
      expect(dispatch).not.toHaveBeenCalled();
      expect(component.transition.phase).toBe("pending");
    });

    it("blocks both control sets until reconciliation completes", () => {
      const dispatch = spyOn(store, "dispatch");
      component.onPublishClick(component.doi);
      component.onPublishClick(component.doi);
      component.onAmendClick(component.doi);
      expect(dispatch).toHaveBeenCalledTimes(1);
      const child = fixture.debugElement.query(
        (element) =>
          element.componentInstance instanceof ConfigurableActionComponent,
      ).componentInstance as ConfigurableActionComponent;
      expect(child.disabled).toBeTrue();
      actions.next(
        publicationActions.publishPublishedDataCompleteAction({
          publishedData: {
            ...createPublishedData("public"),
            doi: component.doi,
          },
        }),
      );
      expect(component.transition.phase).toBe("refreshing");
      component.onPublishClick(component.doi);
      expect(dispatch).toHaveBeenCalledTimes(2);
      actions.next(
        publicationActions.fetchPublishedDataCompleteAction({
          publishedData: {
            ...createPublishedData("public"),
            doi: component.doi,
          },
        }),
      );
      expect(component.transition.busy).toBeFalse();
    });

    it("keeps replacement Register controls locked when legacy Publish updates status before refresh", () => {
      component.appConfig.publishedDataActions =
        buildDefaultPublishedDataActions();
      component.appConfig.publishedDataLegacyActionsEnabled = true;
      store.overrideSelector(selectIsLoggedIn, true);
      store.overrideSelector(selectCurrentPublishedData, {
        ...createPublishedData("private"),
        doi: component.doi,
      });
      store.refreshState();
      fixture.detectChanges();
      component.onPublishClick(component.doi);

      const publishedData = {
        ...createPublishedData("public"),
        doi: component.doi,
      };
      // Model the reducer accepting the successful POST body before the GET.
      store.overrideSelector(selectCurrentPublishedData, publishedData);
      store.refreshState();
      actions.next(
        publicationActions.publishPublishedDataCompleteAction({
          publishedData,
        }),
      );
      fixture.detectChanges();
      const buttons = () =>
        Array.from(
          fixture.nativeElement.querySelectorAll(
            '[data-cy="publishedDataWorkflowActions"] button, [data-cy="published-data-configurable-actions"] button',
          ),
        ) as HTMLButtonElement[];
      expect(buttons().length).toBe(2);
      expect(
        buttons().every(
          (button) =>
            button.textContent.includes("Register") && button.disabled,
        ),
      ).toBeTrue();
      expect(component.transition.phase).toBe("refreshing");

      actions.next(
        publicationActions.fetchPublishedDataCompleteAction({ publishedData }),
      );
      fixture.detectChanges();
      expect(buttons().every((button) => !button.disabled)).toBeTrue();
    });

    it("refreshes ambiguous failures and keeps an unknown outcome locked", () => {
      const dispatch = spyOn(store, "dispatch");
      component.onActionFinished({ success: false });
      expect(dispatch).toHaveBeenCalledWith(
        fetchPublishedDataAction({ id: component.doi }),
      );
      actions.next(publicationActions.fetchPublishedDataFailedAction());
      fixture.detectChanges();
      expect(component.transition.phase).toBe("unknown");
      expect(
        fixture.nativeElement.querySelector(
          '[data-cy="publication-outcome-unknown"]',
        ),
      ).not.toBeNull();
      component.refreshPublication();
      expect(component.transition.phase).toBe("refreshing");
    });

    it("releases cancellation and ignores completion from another record", () => {
      spyOn(window, "confirm").and.returnValue(false);
      component.onRegisterClick(component.doi);
      expect(component.transition.busy).toBeFalse();
      const dispatch = spyOn(store, "dispatch");
      component.onActionFinished({ success: false, doi: "another-record" });
      expect(dispatch).not.toHaveBeenCalled();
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

  describe("configurable actions", () => {
    it("should render configurable-actions element when publishedDataActions are configured", () => {
      const compiled = fixture.debugElement.nativeElement;
      expect(compiled.querySelector("configurable-actions")).not.toBeNull();
    });
  });

  describe("independent action placement", () => {
    for (const legacy of [false, true]) {
      for (const configurable of [false, true]) {
        it(`renders independent controls: legacy=${legacy}, configurable=${configurable}`, () => {
          component.appConfig.publishedDataLegacyActionsEnabled = legacy;
          component.appConfig.publishedDataActionsEnabled = configurable;
          store.overrideSelector(selectIsLoggedIn, true);
          store.overrideSelector(
            selectCurrentPublishedData,
            createPublishedData("private"),
          );
          store.refreshState();
          fixture.detectChanges();
          const root = fixture.nativeElement as HTMLElement;
          const row = root.querySelector(
            '[data-cy="published-data-configurable-actions"]',
          );
          expect(!!row).toBe(configurable);
          expect(
            !!root.querySelector('[data-cy="publishedDataWorkflowActions"]'),
          ).toBe(legacy);
          expect(
            root.querySelector("mat-card configurable-actions"),
          ).toBeNull();
          expect(root.querySelector("mat-button-toggle-group")).toBeNull();
          if (row) {
            expect(
              row.compareDocumentPosition(root.querySelector("mat-card")) &
                Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
          }
        });
      }
    }

    it("removes the configurable row for an empty list or missing record", () => {
      component.appConfig.publishedDataActionsEnabled = true;
      const actions = component.appConfig.publishedDataActions;
      component.appConfig.publishedDataActions = [];
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector(
          '[data-cy="published-data-configurable-actions"]',
        ),
      ).toBeNull();
      component.appConfig.publishedDataActions = actions;
      store.overrideSelector(selectCurrentPublishedData, undefined);
      store.refreshState();
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector("configurable-actions"),
      ).toBeNull();
      expect(component.actionItems.publisheddata).toEqual([]);
    });
  });

  describe("workflow-button configuration", () => {
    const buttons = {
      private: "publishButton",
      public: "registerButton",
      registered: "amendButton",
    };
    const groupSelector = '[data-cy="publishedDataWorkflowActions"]';

    for (const enabled of [undefined, true, false]) {
      for (const loggedIn of [true, false]) {
        for (const [status, button] of Object.entries(buttons)) {
          it(`should preserve visibility for ${status}, loggedIn=${loggedIn}, enabled=${enabled}`, () => {
            if (enabled === undefined) {
              delete component.appConfig.publishedDataLegacyActionsEnabled;
            } else {
              component.appConfig.publishedDataLegacyActionsEnabled = enabled;
            }
            store.overrideSelector(selectIsLoggedIn, loggedIn);
            store.overrideSelector(
              selectCurrentPublishedData,
              createPublishedData(status),
            );
            store.refreshState();
            fixture.detectChanges();

            const visible = loggedIn && enabled !== false;
            const element = fixture.nativeElement as HTMLElement;
            expect(!!element.querySelector(groupSelector)).toBe(visible);
            for (const candidate of Object.values(buttons)) {
              expect(!!element.querySelector(`[data-cy="${candidate}"]`)).toBe(
                visible && candidate === button,
              );
            }
            expect(
              element.querySelector('[data-cy="status"]').textContent,
            ).toContain(status);
          });
        }
      }
    }

    it("should not introduce buttons for an unsupported status", () => {
      store.overrideSelector(selectIsLoggedIn, true);
      store.overrideSelector(
        selectCurrentPublishedData,
        createPublishedData("unknown"),
      );
      store.refreshState();
      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector(`${groupSelector} button`),
      ).toBeNull();
    });

    it("should leave unrelated controls intact without dispatching workflow actions", () => {
      const dispatch = spyOn(store, "dispatch");
      component.appConfig.publishedDataLegacyActionsEnabled = false;
      store.overrideSelector(selectIsLoggedIn, true);
      store.overrideSelector(selectCurrentPublishedData, {
        ...createPublishedData("private"),
        datasetPids: [],
      });
      store.refreshState();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(groupSelector)).toBeNull();
      expect(fixture.nativeElement.querySelector("#editBtn")).not.toBeNull();
      expect(
        fixture.nativeElement.querySelector('[data-cy="editDatasetList"]'),
      ).not.toBeNull();
      expect(
        fixture.nativeElement.querySelector('[data-cy="showHideMetadata"]'),
      ).not.toBeNull();
      expect(dispatch).not.toHaveBeenCalled();
    });

    for (const [status, button] of Object.entries(buttons)) {
      it(`should retain the ${status} button handler when enabled`, () => {
        component.appConfig.publishedDataLegacyActionsEnabled = true;
        store.overrideSelector(selectIsLoggedIn, true);
        store.overrideSelector(
          selectCurrentPublishedData,
          createPublishedData(status),
        );
        store.refreshState();
        fixture.detectChanges();
        const handlers = {
          private: spyOn(component, "onPublishClick"),
          public: spyOn(component, "onRegisterClick").and.callThrough(),
          registered: spyOn(component, "onAmendClick"),
        };
        const confirm = spyOn(window, "confirm").and.returnValue(false);
        const dispatch = spyOn(store, "dispatch");

        fixture.nativeElement.querySelector(`[data-cy="${button}"]`).click();

        expect(handlers[status]).toHaveBeenCalledOnceWith("10.1234/test-doi");
        if (status === "public") {
          expect(confirm).toHaveBeenCalledTimes(1);
          expect(dispatch).not.toHaveBeenCalled();
        }
      });
    }
  });

  describe("workflow-button configuration", () => {
    const buttons = {
      private: "publishButton",
      public: "registerButton",
      registered: "amendButton",
    };
    const groupSelector = '[data-cy="publishedDataWorkflowActions"]';

    for (const enabled of [undefined, true, false]) {
      for (const loggedIn of [true, false]) {
        for (const [status, button] of Object.entries(buttons)) {
          it(`should preserve visibility for ${status}, loggedIn=${loggedIn}, enabled=${enabled}`, () => {
            if (enabled === undefined) {
              delete component.appConfig.publishedDataLegacyActionsEnabled;
            } else {
              component.appConfig.publishedDataLegacyActionsEnabled = enabled;
            }
            store.overrideSelector(selectIsLoggedIn, loggedIn);
            store.overrideSelector(
              selectCurrentPublishedData,
              createPublishedData(status),
            );
            store.refreshState();
            fixture.detectChanges();

            const visible = loggedIn && enabled !== false;
            const element = fixture.nativeElement as HTMLElement;
            expect(!!element.querySelector(groupSelector)).toBe(visible);
            for (const candidate of Object.values(buttons)) {
              expect(!!element.querySelector(`[data-cy="${candidate}"]`)).toBe(
                visible && candidate === button,
              );
            }
            expect(
              element.querySelector('[data-cy="status"]').textContent,
            ).toContain(status);
          });
        }
      }
    }

    it("should not introduce buttons for an unsupported status", () => {
      store.overrideSelector(selectIsLoggedIn, true);
      store.overrideSelector(
        selectCurrentPublishedData,
        createPublishedData("unknown"),
      );
      store.refreshState();
      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector(`${groupSelector} button`),
      ).toBeNull();
    });

    it("should leave unrelated controls intact without dispatching workflow actions", () => {
      const dispatch = spyOn(store, "dispatch");
      component.appConfig.publishedDataLegacyActionsEnabled = false;
      store.overrideSelector(selectIsLoggedIn, true);
      store.overrideSelector(selectCurrentPublishedData, {
        ...createPublishedData("private"),
        datasetPids: [],
      });
      store.refreshState();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector(groupSelector)).toBeNull();
      expect(fixture.nativeElement.querySelector("#editBtn")).not.toBeNull();
      expect(
        fixture.nativeElement.querySelector('[data-cy="editDatasetList"]'),
      ).not.toBeNull();
      expect(
        fixture.nativeElement.querySelector('[data-cy="showHideMetadata"]'),
      ).not.toBeNull();
      expect(dispatch).not.toHaveBeenCalled();
    });

    for (const [status, button] of Object.entries(buttons)) {
      it(`should retain the ${status} button handler when enabled`, () => {
        component.appConfig.publishedDataLegacyActionsEnabled = true;
        store.overrideSelector(selectIsLoggedIn, true);
        store.overrideSelector(
          selectCurrentPublishedData,
          createPublishedData(status),
        );
        store.refreshState();
        fixture.detectChanges();
        const handlers = {
          private: spyOn(component, "onPublishClick"),
          public: spyOn(component, "onRegisterClick").and.callThrough(),
          registered: spyOn(component, "onAmendClick"),
        };
        const confirm = spyOn(window, "confirm").and.returnValue(false);
        const dispatch = spyOn(store, "dispatch");

        fixture.nativeElement.querySelector(`[data-cy="${button}"]`).click();

        expect(handlers[status]).toHaveBeenCalledOnceWith("10.1234/test-doi");
        if (status === "public") {
          expect(confirm).toHaveBeenCalledTimes(1);
          expect(dispatch).not.toHaveBeenCalled();
        }
      });
    }
  });

  describe("published data not found", () => {
    it("should not show the error page when the published data is loaded", () => {
      const compiled = fixture.debugElement.nativeElement;
      expect(
        compiled.querySelector('[data-cy="published-data-not-found"]'),
      ).toBeNull();
    });

    it("should show the error page when the published data is cleared", () => {
      store.overrideSelector(selectCurrentPublishedData, undefined);
      store.refreshState();
      fixture.detectChanges();

      const compiled = fixture.debugElement.nativeElement;
      expect(
        compiled.querySelector('[data-cy="published-data-not-found"]'),
      ).not.toBeNull();
    });

    describe("without published data", () => {
      beforeEach(() => {
        store.overrideSelector(selectCurrentPublishedData, undefined);
        store.refreshState();
        fixture = TestBed.createComponent(PublisheddataDetailsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
      });

      it("should show the error page once loading has finished", () => {
        const compiled = fixture.debugElement.nativeElement;
        expect(
          compiled.querySelector('[data-cy="published-data-not-found"]'),
        ).not.toBeNull();
      });

      it("should not show the error page while loading", () => {
        store.overrideSelector(selectIsLoading, true);
        store.refreshState();
        fixture.detectChanges();

        const compiled = fixture.debugElement.nativeElement;
        expect(
          compiled.querySelector('[data-cy="published-data-not-found"]'),
        ).toBeNull();
      });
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

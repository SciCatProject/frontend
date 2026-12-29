import { NO_ERRORS_SCHEMA } from "@angular/core";
import {
  ComponentFixture,
  TestBed,
  inject,
  waitForAsync,
} from "@angular/core/testing";
import { ActivatedRoute, NavigationStart, Router } from "@angular/router";
import { ActionsSubject, Store, StoreModule } from "@ngrx/store";

import {
  MockActivatedRoute,
  MockStore,
  createMock,
  mockDataset as dataset,
} from "shared/MockStubs";
import { DashboardComponent } from "./dashboard.component";
import { of } from "rxjs";
import {
  addDatasetAction,
  changePageAction,
  fetchFacetCountsAction,
  fetchDatasetCountAction,
  fetchDatasetCountFailedAction,
  fetchFacetCountsFailedAction,
} from "state-management/actions/datasets.actions";
import { BrowserAnimationsModule } from "@angular/platform-browser/animations";
import {
  MockStore as NgrxMockStore,
  provideMockStore,
} from "@ngrx/store/testing";
import { resetIngestionObject } from "state-management/actions/ingestor.actions";
import {
  selectFullfacetParams,
  selectHasPrefilledFilters,
  selectPagination,
  selectSelectedDatasets,
} from "state-management/selectors/datasets.selectors";
import {
  selectColumns,
  selectHasFetchedSettings,
  selectIsLoggedIn,
} from "state-management/selectors/user.selectors";
import { MatDialog, MatDialogModule } from "@angular/material/dialog";
import { MatSidenavModule } from "@angular/material/sidenav";
import { MatCardModule } from "@angular/material/card";
import { MatIconModule } from "@angular/material/icon";
import { AppConfigService } from "app-config.service";
import { PageChangeEvent } from "shared/modules/table/table.component";
import { IngestionRequestInformation } from "ingestor/ingestor-page/helper/ingestor.component-helper";
import {
  DatasetsControllerCreateV3Request,
  ReturnedUserDto,
} from "@scicatproject/scicat-sdk-ts-angular";

class MockMatDialog {
  open() {
    return {
      afterClosed: () =>
        of({
          datasetName: "Test Name",
          description: "Test description",
          ownerGroup: "test",
          sourceFolder: "/nfs/test",
          usedSoftware: "test software",
        }),
    };
  }
}

describe("DashboardComponent", () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  const router = {
    url: "/datasets",
    navigate: jasmine.createSpy("navigate"),
    navigateByUrl: jasmine.createSpy("navigateByUrl"),
    events: of(new NavigationStart(1, "/datasets")),
  };

  const getConfig = () => ({
    shoppingCartOnHeader: true,
  });

  let store: MockStore;
  let dispatchSpy;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [
        BrowserAnimationsModule,
        MatCardModule,
        MatDialogModule,
        MatIconModule,
        MatSidenavModule,
        StoreModule.forRoot({}),
      ],
      declarations: [DashboardComponent],
      providers: [
        provideMockStore({
          selectors: [
            { selector: selectSelectedDatasets, value: [] },
            { selector: selectColumns, value: [] },
            { selector: selectIsLoggedIn, value: false },
          ],
        }),
      ],
    });
    TestBed.overrideComponent(DashboardComponent, {
      set: {
        providers: [
          { provide: AppConfigService, useValue: { getConfig } },
          { provide: ActivatedRoute, useClass: MockActivatedRoute },
          { provide: MatDialog, useClass: MockMatDialog },
          { provide: Router, useValue: router },
        ],
      },
    });
    TestBed.compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  beforeEach(inject([Store], (mockStore: MockStore) => {
    store = mockStore;
  }));

  afterEach(() => {
    jasmine.clock().uninstall();
    fixture.destroy();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  describe("#onRowClick()", () => {
    it("should navigate to a dataset", () => {
      component.onRowClick(dataset);

      expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
      expect(router.navigateByUrl).toHaveBeenCalledWith(
        "/datasets/" + encodeURIComponent(dataset.pid),
      );
    });
  });

  describe("#openDialog()", () => {
    it("should call Ingestor method", () => {
      const mockIngestor = jasmine.createSpyObj("IngestorCreationComponent", [
        "onClickAddIngestion",
      ]);

      component.ingestor = mockIngestor;
      component.openDialog();

      expect(mockIngestor.onClickAddIngestion).toHaveBeenCalledTimes(1);
    });
  });

  describe("#onPageChange()", () => {
    it("should dispatch a changePageAction", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const event: PageChangeEvent = {
        pageIndex: 0,
        pageSize: 25,
        length: 25,
      };
      component.onPageChange(event);

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        changePageAction({ page: event.pageIndex, limit: event.pageSize }),
      );
    });
  });

  describe("facet counts", () => {
    let actionsSubject: ActionsSubject;
    let mockStore: NgrxMockStore;

    const dispatchCount = (type: string) =>
      dispatchSpy.calls.allArgs().filter(([action]) => action.type === type)
        .length;
    const facetCountDispatches = () =>
      dispatchCount(fetchFacetCountsAction.type);
    const datasetCountDispatches = () =>
      dispatchCount(fetchDatasetCountAction.type);

    const setPage = (skip: number) => {
      mockStore.overrideSelector(selectPagination, { skip, limit: 25 });
      mockStore.refreshState();
    };

    const setQuery = (text: string) => {
      mockStore.overrideSelector(selectFullfacetParams, {
        fields: { text },
        facets: ["type"],
      });
      mockStore.refreshState();
    };

    beforeEach(inject(
      [ActionsSubject, Store],
      (subject: ActionsSubject, ngrxStore: NgrxMockStore) => {
        actionsSubject = subject;
        mockStore = ngrxStore;
        mockStore.overrideSelector(selectHasPrefilledFilters, true);
        mockStore.overrideSelector(selectHasFetchedSettings, true);
        mockStore.overrideSelector(selectPagination, { skip: 0, limit: 25 });
        mockStore.overrideSelector(selectFullfacetParams, {
          fields: { text: "a" },
          facets: ["type"],
        });
        mockStore.refreshState();
        dispatchSpy = spyOn(mockStore, "dispatch");

        // recreate the component so it subscribes with the selectors above
        fixture.destroy();
        fixture = TestBed.createComponent(DashboardComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
      },
    ));

    it("should fetch the counts on the first load", () => {
      expect(facetCountDispatches()).toBe(1);
      expect(datasetCountDispatches()).toBe(1);
    });

    it("should not refetch when only the page changes", () => {
      setPage(25);

      expect(facetCountDispatches()).toBe(1);
      expect(datasetCountDispatches()).toBe(1);
    });

    it("should refetch when the query changed before a page change", () => {
      setQuery("b");
      setPage(25);

      expect(facetCountDispatches()).toBe(2);
      expect(datasetCountDispatches()).toBe(2);
    });

    it("should not refetch for a query whose counts were fetched elsewhere", () => {
      setQuery("b");
      actionsSubject.next(fetchDatasetCountAction());
      setPage(25);

      expect(facetCountDispatches()).toBe(1);
      expect(datasetCountDispatches()).toBe(1);
    });

    it("should refetch the total when only the facets were fetched elsewhere", () => {
      setQuery("b");
      actionsSubject.next(fetchFacetCountsAction());
      setPage(25);

      expect(datasetCountDispatches()).toBe(2);
    });

    for (const failedAction of [
      fetchFacetCountsFailedAction(),
      fetchDatasetCountFailedAction(),
    ]) {
      it(`should retry on the next page change after ${failedAction.type}`, () => {
        actionsSubject.next(failedAction);
        setPage(25);

        expect(facetCountDispatches()).toBe(2);
        expect(datasetCountDispatches()).toBe(2);
      });
    }
  });
});

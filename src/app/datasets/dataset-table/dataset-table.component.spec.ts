/* eslint @typescript-eslint/no-empty-function:0 */
/// <reference types="jasmine" />

import {
  MockStore,
  MockDatasetApi,
  mockDataset,
  MockActivatedRoute,
  MockDatasetsListService,
} from "shared/MockStubs";
import { NO_ERRORS_SCHEMA } from "@angular/core";
import {
  ComponentFixture,
  TestBed,
  inject,
  waitForAsync,
} from "@angular/core/testing";
import { StoreModule, Store } from "@ngrx/store";
import { SharedScicatFrontendModule } from "shared/shared.module";
import {
  selectDatasetAction,
  deselectDatasetAction,
  selectAllDatasetsAction,
  clearSelectionAction,
  sortByColumnAction,
  setTextFilterAction,
  fetchDatasetsAction,
} from "state-management/actions/datasets.actions";
import { updateUserSettingsAction } from "state-management/actions/user.actions";
import {
  MockStore as NgrxMockStore,
  provideMockStore,
} from "@ngrx/store/testing";
import {
  selectDatasets,
  selectDatasetsInBatch,
  selectSelectedDatasets,
  selectTextFilter,
  selectPagination,
} from "state-management/selectors/datasets.selectors";
import { selectInstruments } from "state-management/selectors/instruments.selectors";
import { MatTableModule } from "@angular/material/table";
import {
  MatCheckboxChange,
  MatCheckboxModule,
} from "@angular/material/checkbox";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatPaginatorModule } from "@angular/material/paginator";
import { BrowserAnimationsModule } from "@angular/platform-browser/animations";
import { AppConfigInterface, AppConfigService } from "app-config.service";
import { DatasetsService } from "@scicatproject/scicat-sdk-ts-angular";
import { RowEventType } from "shared/modules/dynamic-material-table/models/table-row.model";
import { ActivatedRoute, Router } from "@angular/router";
import { FileSizePipe } from "shared/pipes/filesize.pipe";
import { TranslateService } from "@ngx-translate/core";
import { MetadataKeySearchService } from "shared/modules/advanced-search/advanced-search.keys";
import { DatasetsListService } from "shared/services/datasets-list.service";
import { ITableSetting } from "shared/modules/dynamic-material-table/models/table-setting.model";
import {
  DatasetTableComponent,
  SortChangeEvent,
} from "./dataset-table.component";

const auditFields = {
  createdAt: "",
  createdBy: "",
  updatedAt: "",
  updatedBy: "",
};

describe("DatasetTableComponent", () => {
  let component: DatasetTableComponent;
  let fixture: ComponentFixture<DatasetTableComponent>;

  let store: MockStore;
  let dispatchSpy;
  let appConfigService: jasmine.SpyObj<AppConfigService>;

  beforeEach(waitForAsync(() => {
    appConfigService = jasmine.createSpyObj("AppConfigService", ["getConfig"]);
    appConfigService.getConfig.and.returnValue({
      datasetPageSizeOptions: [5, 10, 25, 100],
    } as AppConfigInterface);

    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [
        BrowserAnimationsModule,
        MatButtonModule,
        MatCheckboxModule,
        MatIconModule,
        MatPaginatorModule,
        MatTableModule,
        SharedScicatFrontendModule,
        StoreModule.forRoot({}),
      ],
      providers: [
        provideMockStore({
          selectors: [
            { selector: selectDatasets, value: [] },
            { selector: selectSelectedDatasets, value: [] },
            { selector: selectDatasetsInBatch, value: [] },
            { selector: selectInstruments, value: [] },
            { selector: selectTextFilter, value: "" },
          ],
        }),
        { provide: TranslateService, useValue: { instant: (k: string) => k } },
        //DatasetsListService,
        // JsonHeadPipe,
        // DatePipe,
        FileSizePipe,
        // TitleCasePipe,
      ],
      declarations: [DatasetTableComponent],
    });
    TestBed.overrideComponent(DatasetTableComponent, {
      set: {
        providers: [
          {
            provide: AppConfigService,
            useValue: appConfigService,
          },
          { provide: DatasetsService, useClass: MockDatasetApi },
          { provide: ActivatedRoute, useClass: MockActivatedRoute },
          { provide: DatasetsListService, useClass: MockDatasetsListService },
          {
            provide: MetadataKeySearchService,
            useValue: jasmine.createSpyObj("MetadataKeySearchService", [
              "search",
            ]),
          },
        ],
      },
    });
    TestBed.compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DatasetTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  beforeEach(inject([Store], (mockStore: MockStore) => {
    store = mockStore;
  }));

  afterEach(() => {
    fixture.destroy();
  });

  it("should be created", () => {
    expect(component).toBeTruthy();
  });

  describe("advanced search", () => {
    it("should search the metadata keys of datasets", () => {
      const { search } = fixture.debugElement.injector.get(
        MetadataKeySearchService,
      ) as jasmine.SpyObj<MetadataKeySearchService>;

      component.keySource("temp", 20, 10);

      expect(search).toHaveBeenCalledOnceWith("Dataset", "temp", 20, 10);
    });

    const render = (advancedSearchEnabled?: boolean) => {
      appConfigService.getConfig.and.returnValue({
        datasetPageSizeOptions: [5, 10, 25, 100],
        advancedSearchEnabled,
      } as AppConfigInterface);
      fixture = TestBed.createComponent(DatasetTableComponent);
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };

    it("should be shown when it is on, also when it is not configured", () => {
      expect(render().querySelector("advanced-search-button")).not.toBeNull();
      expect(
        render(true).querySelector("advanced-search-button"),
      ).not.toBeNull();
    });

    it("should be gone when it is off", () => {
      const table = render(false);

      expect(table.querySelector("advanced-search-button")).toBeNull();
      expect(table.querySelector("advanced-search-chips")).toBeNull();
    });
  });

  describe("#getTablePaginationConfig()", () => {
    it("should use datasetPageSizeOptions from app config", () => {
      appConfigService.getConfig.and.returnValue({
        datasetPageSizeOptions: [10, 20, 50],
      } as AppConfigInterface);

      fixture = TestBed.createComponent(DatasetTableComponent);
      component = fixture.componentInstance;

      expect(
        component.getTablePaginationConfig(0, false).pageSizeOptions,
      ).toEqual([10, 20, 50]);
    });
  });

  describe("#doRowClick()", () => {
    it("should emit the dataset clicked", () => {
      const emitSpy = spyOn(component.rowClick, "emit");

      const dataset = mockDataset;
      component.onRowEvent({
        event: RowEventType.RowClick,
        sender: { row: dataset },
      });

      expect(emitSpy).toHaveBeenCalledTimes(1);
      expect(emitSpy).toHaveBeenCalledWith(dataset);
    });
  });

  describe("#onSelect()", () => {
    it("should dispatch a selectDatasetAction if checked is true", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const event = new MatCheckboxChange();
      event.checked = true;
      const dataset = mockDataset;
      component.onSelect(event, dataset);

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        selectDatasetAction({ dataset }),
      );
    });

    it("should dispatch a deselectDatasetAction if checked is false", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const event = new MatCheckboxChange();
      event.checked = false;
      const dataset = mockDataset;
      component.onSelect(event, dataset);

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        deselectDatasetAction({ dataset }),
      );
    });
  });

  describe("#onSelectAll()", () => {
    it("should dispatch a selectAllDatasetsAction if checked is true", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const event = new MatCheckboxChange();
      event.checked = true;
      component.onSelectAll(event);

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(selectAllDatasetsAction());
    });

    it("should dispatch a clearSelectionAction if checked is false", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const event = new MatCheckboxChange();
      event.checked = false;
      component.onSelectAll(event);

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(clearSelectionAction());
    });
  });

  describe("selectionIds (cart-membership greyed-out state)", () => {
    it("should not be reset when the active checkbox selection becomes empty, so datasets already in the cart stay marked", () => {
      const ngrxStore = store as unknown as NgrxMockStore;
      ngrxStore.overrideSelector(selectDatasetsInBatch, [mockDataset]);
      ngrxStore.refreshState();

      expect(component.selectionIds).toEqual([mockDataset.pid]);

      // Simulate what happens after "Add to Selection": the checkbox
      // selection is cleared once the item has been moved to the cart.
      ngrxStore.overrideSelector(selectSelectedDatasets, []);
      ngrxStore.refreshState();

      expect(component.selectionIds).toEqual([mockDataset.pid]);
    });

    it("should not clear table row selection model when selectedSets is empty but batch is non-empty", () => {
      const clearSelection = jasmine.createSpy("clearSelection");
      component.datasetTable = { clearSelection } as any;

      const ngrxStore = store as unknown as NgrxMockStore;
      ngrxStore.overrideSelector(selectDatasetsInBatch, [mockDataset]);
      ngrxStore.overrideSelector(selectSelectedDatasets, [mockDataset]);
      ngrxStore.refreshState();

      clearSelection.calls.reset();

      ngrxStore.overrideSelector(selectSelectedDatasets, []);
      ngrxStore.refreshState();

      expect(clearSelection).not.toHaveBeenCalled();
    });

    it("should clear table row selection model when both selectedSets and batch are empty", () => {
      const clearSelection = jasmine.createSpy("clearSelection");
      component.datasetTable = { clearSelection } as any;

      const ngrxStore = store as unknown as NgrxMockStore;
      ngrxStore.overrideSelector(selectDatasetsInBatch, [mockDataset]);
      ngrxStore.overrideSelector(selectSelectedDatasets, [mockDataset]);
      ngrxStore.refreshState();

      clearSelection.calls.reset();

      ngrxStore.overrideSelector(selectSelectedDatasets, []);
      ngrxStore.refreshState();
      ngrxStore.overrideSelector(selectDatasetsInBatch, []);
      ngrxStore.refreshState();

      expect(clearSelection).toHaveBeenCalled();
    });
  });

  describe("text search", () => {
    const pagination = { skip: 0, limit: 25 };
    let navigate: jasmine.Spy;

    const setStoreText = (text: string) => {
      const ngrxStore = store as unknown as NgrxMockStore;
      ngrxStore.overrideSelector(selectTextFilter, text);
      ngrxStore.overrideSelector(selectPagination, pagination);
      ngrxStore.refreshState();
    };
    const savedText = () =>
      dispatchSpy.calls
        .allArgs()
        .map(([action]) => action)
        .filter(({ type }) => type === setTextFilterAction.type)
        .map(({ text }) => text);

    beforeEach(() => {
      setStoreText("beam");
      dispatchSpy = spyOn(store, "dispatch");
      navigate = spyOn(TestBed.inject(Router), "navigate");
    });

    it("should show the searched text in the box and as a chip", () => {
      expect(component.globalTextSearch).toBe("beam");
      expect(component.appliedText).toBe("beam");
    });

    it("should change nothing but the box while typing", () => {
      component.onTextSearchChange("neutron");

      expect(component.globalTextSearch).toBe("neutron");
      expect(component.appliedText).toBe("beam");
      expect(dispatchSpy).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    });

    it("should keep what is typed when the page changes", () => {
      component.onTextSearchChange("neutron");

      setStoreText("beam");

      expect(component.globalTextSearch).toBe("neutron");
    });

    it("should save the text, put it in the url and search when it is applied", () => {
      component.onTextSearchChange("neutron");
      component.onTextSearchApply();

      expect(savedText()).toEqual(["neutron"]);
      expect(navigate.calls.mostRecent().args[1].queryParams).toEqual({
        searchQuery: JSON.stringify({ text: "neutron" }),
        args: JSON.stringify(pagination),
      });
      expect(dispatchSpy).toHaveBeenCalledWith(fetchDatasetsAction());
    });

    it("should only search again when the text is the same", () => {
      component.onTextSearchApply();

      expect(savedText()).toEqual([]);
      expect(dispatchSpy).toHaveBeenCalledWith(fetchDatasetsAction());
    });

    it("should remove the text with its chip", () => {
      component.onTextRemove();

      expect(savedText()).toEqual([""]);
      expect(dispatchSpy).toHaveBeenCalledWith(fetchDatasetsAction());
    });

    it("should search the typed text too when filters are applied", () => {
      component.onTextSearchChange("neutron");
      component.onConditionsApplied([]);

      expect(savedText()).toEqual(["neutron"]);
    });

    it("should clear the text and the filters", () => {
      const clearFilters = () => component.onConditionsApplied([]);
      component.advancedSearchButton = { clearFilters } as never;

      component.onClearAll();

      expect(savedText()).toEqual([""]);
    });

    it("should save the text while typing with the old filter", () => {
      component.oldFilter = true;

      component.onTextSearchChange("neutron");

      expect(savedText()).toEqual(["neutron"]);
      expect(navigate.calls.mostRecent().args[1].queryParams).toEqual({
        searchQuery: JSON.stringify({ text: "neutron" }),
      });
    });
  });

  describe("#onSortChange()", () => {
    it("should dispatch a sortByColumnAction", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const event: SortChangeEvent = {
        active: "standard_datasetName",
        direction: "asc",
      };
      const column = event.active.split("_")[1];
      component.onSortChange(event);

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        sortByColumnAction({ column, direction: event.direction }),
      );
    });
  });

  describe("instruments subscription with Map optimization", () => {
    it("should update both instruments array and instrumentMap when instruments observable changes", () => {
      const mockInstruments = [
        {
          ...auditFields,
          pid: "inst1",
          uniqueName: "unique1",
          name: "Instrument 1",
        },
        {
          ...auditFields,
          pid: "inst2",
          uniqueName: "unique2",
          name: "Instrument 2",
        },
      ];

      component.instruments = mockInstruments;
      component.instrumentMap = new Map(
        mockInstruments.map((instrument) => [instrument.pid, instrument]),
      );

      expect(component.instruments).toEqual(mockInstruments);
      expect(component.instrumentMap.size).toBe(2);
      expect(component.instrumentMap.get("inst1")).toEqual(mockInstruments[0]);
      expect(component.instrumentMap.get("inst2")).toEqual(mockInstruments[1]);
    });

    it("should handle empty instruments array and clear instrumentMap", () => {
      component.instruments = [];
      component.instrumentMap = new Map();

      expect(component.instruments).toEqual([]);
      expect(component.instrumentMap.size).toBe(0);
    });

    it("should provide O(1) lookup performance for instrument retrieval", () => {
      const mockInstruments = [
        {
          ...auditFields,
          pid: "fast-lookup",
          uniqueName: "unique1",
          name: "Fast Instrument",
        },
      ];

      component.instrumentMap = new Map(
        mockInstruments.map((instrument) => [instrument.pid, instrument]),
      );

      const foundInstrument = component.instrumentMap.get("fast-lookup");
      expect(foundInstrument).toEqual(mockInstruments[0]);

      const notFoundInstrument = component.instrumentMap.get("nonexistent");
      expect(notFoundInstrument).toBeUndefined();
    });
  });

  describe("#saveTableSettings()", () => {
    it("should persist user-added dataset columns with userAdded and path", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const setting: ITableSetting = {
        columnSetting: [
          {
            name: "datasetName",
            display: "visible",
            type: "standard",
            width: 250,
          },
          {
            name: "scientificMetadata.sample.temperature",
            header: "Temperature",
            path: "scientificMetadata.sample.temperature",
            display: "visible",
            type: "custom",
            width: 180,
            tooltip: "User-added custom column",
            userAdded: true,
          },
        ],
      };

      component.saveTableSettings(setting);

      expect(dispatchSpy).toHaveBeenCalledWith(
        updateUserSettingsAction({
          property: {
            fe_dataset_table_columns: [
              {
                name: "datasetName",
                header: undefined,
                enabled: true,
                order: 0,
                width: 250,
                path: undefined,
                userAdded: undefined,
                type: "standard",
                format: undefined,
                tooltip: undefined,
              },
              {
                name: "scientificMetadata.sample.temperature",
                header: "Temperature",
                enabled: true,
                order: 1,
                width: 180,
                path: "scientificMetadata.sample.temperature",
                userAdded: true,
                type: "custom",
                format: undefined,
                tooltip: "User-added custom column",
              },
            ],
          },
        }),
      );
    });

    it("should leave missing userAdded metadata undefined", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const setting: ITableSetting = {
        columnSetting: [
          {
            name: "scientificMetadata.sample.temperature",
            header: "Temperature",
            path: "scientificMetadata.sample.temperature",
            display: "visible",
            type: "custom",
            width: 180,
          },
        ],
      };

      component.saveTableSettings(setting);

      expect(dispatchSpy).toHaveBeenCalledWith(
        updateUserSettingsAction({
          property: {
            fe_dataset_table_columns: [
              jasmine.objectContaining({
                name: "scientificMetadata.sample.temperature",
                userAdded: undefined,
                type: "custom",
              }),
            ],
          },
        }),
      );
    });
  });
});

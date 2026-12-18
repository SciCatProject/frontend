import { MockStore, MockActivatedRoute, mockSample } from "shared/MockStubs";
import { NO_ERRORS_SCHEMA } from "@angular/core";
import { Router, ActivatedRoute } from "@angular/router";
import { SampleDashboardComponent } from "./sample-dashboard.component";
import { Store, StoreModule } from "@ngrx/store";
import {
  ComponentFixture,
  TestBed,
  inject,
  waitForAsync,
} from "@angular/core/testing";
import {
  setTextFilterAction,
  changePageAction,
  sortByColumnAction,
  setCharacteristicsFilterAction,
  fetchSamplesCountAction,
  fetchSamplesAction,
  prefillFiltersAction,
} from "state-management/actions/samples.actions";
import { selectSamplesSearchQuery } from "state-management/selectors/samples.selectors";
import { FilterCondition } from "state-management/models";
import { BehaviorSubject, of } from "rxjs";
import {
  PageChangeEvent,
  SortChangeEvent,
} from "shared/modules/table/table.component";
import { DatePipe } from "@angular/common";
import { SampleDialogComponent } from "samples/sample-dialog/sample-dialog.component";
import { MatCardModule } from "@angular/material/card";
import { MatDialogModule } from "@angular/material/dialog";
import { MatTableModule } from "@angular/material/table";
import { FlexLayoutModule } from "@ngbracket/ngx-layout";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatChipsModule } from "@angular/material/chips";
import { AppConfigService } from "app-config.service";
import {
  RowEventType,
  TableEventType,
} from "shared/modules/dynamic-material-table/models/table-row.model";

let config: Record<string, unknown> = { addSampleEnabled: true };
const getConfig = () => config;

describe("SampleDashboardComponent", () => {
  let component: SampleDashboardComponent;
  let fixture: ComponentFixture<SampleDashboardComponent>;

  const router = {
    navigate: jasmine.createSpy("navigate"),
    navigateByUrl: jasmine.createSpy("navigateByUrl"),
  };
  let store: MockStore;
  let dispatchSpy;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [
        FlexLayoutModule,
        MatButtonModule,
        MatCardModule,
        MatChipsModule,
        MatDialogModule,
        MatIconModule,
        MatTableModule,
        StoreModule.forRoot({}),
      ],
      declarations: [SampleDashboardComponent],
      providers: [DatePipe],
    });
    TestBed.overrideComponent(SampleDashboardComponent, {
      set: {
        providers: [
          { provide: AppConfigService, useValue: { getConfig } },
          { provide: Router, useValue: router },
          { provide: ActivatedRoute, useClass: MockActivatedRoute },
        ],
      },
    });
    TestBed.compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(SampleDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  beforeEach(inject([Store], (mockStore: MockStore) => {
    store = mockStore;
  }));

  afterEach(() => {
    fixture.destroy();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  describe("#formatTableData", () => {
    it("should return an array of sample objects formatted for the table", () => {
      const samples = [mockSample];

      const data = component.formatTableData(samples);

      expect(data.length).toEqual(1);
    });
  });

  describe("#openDialog()", () => {
    it("should open the sample dialog", () => {
      spyOn(component.dialog, "open");

      component.name = "test";
      component.description = "test";

      component.openDialog();

      expect(component.dialog.open).toHaveBeenCalledTimes(1);
      expect(component.dialog.open).toHaveBeenCalledWith(
        SampleDialogComponent,
        {
          width: "250px",
          data: { name: component.name, description: component.description },
        },
      );
    });
  });

  describe("#onTextSearchChange()", () => {
    it("should dispatch a setTextFilterAction", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const query = "test";
      component.onTextSearchChange(query);

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        setTextFilterAction({ text: query }),
      );
    });
  });

  const temperature: FilterCondition = {
    lhs: "temperature",
    relation: "GREATER_THAN",
    rhs: 5,
    unit: "",
  };

  describe("old condition filter", () => {
    const pressure: FilterCondition = { ...temperature, lhs: "pressure" };
    const withCharacteristics = (characteristicsFilter: FilterCondition[]) =>
      (component.vm$ = of({ characteristicsFilter }) as never);

    it("should add a condition to the characteristics", () => {
      withCharacteristics([pressure]);
      dispatchSpy = spyOn(store, "dispatch");

      component.addCondition(temperature);

      expect(dispatchSpy).toHaveBeenCalledOnceWith(
        setCharacteristicsFilterAction({
          characteristics: [pressure, temperature],
        }),
      );
    });

    it("should remove the condition of a key", () => {
      withCharacteristics([pressure, temperature]);
      dispatchSpy = spyOn(store, "dispatch");

      component.removeCondition(temperature);

      expect(dispatchSpy).toHaveBeenCalledOnceWith(
        setCharacteristicsFilterAction({ characteristics: [pressure] }),
      );
    });
  });

  describe("text search of the table", () => {
    const toFirstPage = changePageAction({ page: 0, limit: 25 });
    const searchText = (text: string) => setTextFilterAction({ text });
    const dispatched = () => dispatchSpy.calls.allArgs().map(([a]) => a);

    beforeEach(() => {
      component.vm$ = of({
        samples: [],
        textFilter: "beam",
        filters: { skip: 25, limit: 25 },
      }) as never;
      spyOn(store, "select").and.returnValue(of(null));
      dispatchSpy = spyOn(store, "dispatch");
      component.ngOnInit();
      dispatchSpy.calls.reset();
    });

    it("should show the searched text in the box", () => {
      expect(component.globalTextSearch).toBe("beam");
    });

    it("should search the text once it is applied, from the first page", () => {
      component.globalTextSearch = "neutron";
      expect(dispatchSpy).not.toHaveBeenCalled();

      component.onTextSearchApply();

      expect(dispatched()).toEqual([searchText("neutron"), toFirstPage]);
    });

    it("should only search again when the text is the same", () => {
      component.onTextSearchApply();

      expect(dispatched()).toEqual([fetchSamplesAction()]);
    });

    it("should remove the text with its chip", () => {
      component.onTextRemove();

      expect(dispatched()).toEqual([searchText(""), toFirstPage]);
    });

    it("should apply the filters with the typed text, from the first page", () => {
      component.globalTextSearch = "neutron";

      component.onFiltersApplied([temperature]);

      expect(dispatched()).toContain(
        setCharacteristicsFilterAction({ characteristics: [temperature] }),
      );
      expect(dispatched()).toContain(searchText("neutron"));
      expect(dispatched().at(-1)).toEqual(toFirstPage);
    });
  });

  describe("#reset()", () => {
    const cleared = setCharacteristicsFilterAction({ characteristics: [] });

    it("should clear through the advanced search button, it drops the unapplied edits", () => {
      const button = jasmine.createSpyObj("button", ["clearFilters"]);
      component.advancedSearchButton = button;
      dispatchSpy = spyOn(store, "dispatch");

      component.reset();

      expect(button.clearFilters).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        setTextFilterAction({ text: "" }),
      );
    });

    it("should clear the conditions with the old condition filter", () => {
      component.advancedSearchButton = undefined;
      dispatchSpy = spyOn(store, "dispatch");

      component.reset();

      expect(dispatchSpy).toHaveBeenCalledWith(cleared);
    });
  });

  describe("search box of the table", () => {
    afterEach(() => (config = { addSampleEnabled: true }));

    const withConfig = (testConfig: Record<string, unknown>) => {
      config = testConfig;
      return TestBed.createComponent(SampleDashboardComponent).componentInstance
        .showGlobalTextSearch;
    };

    it("should be shown for the advanced search when the samples can be searched", () => {
      expect(withConfig({ searchSamples: true })).toBeTrue();
    });

    it("should be gone when the samples can't be searched, with the advanced search in it", () => {
      expect(withConfig({ searchSamples: false })).toBeFalsy();
    });

    it("should be gone with the old condition filter, that has its own search card", () => {
      expect(
        withConfig({ searchSamples: true, advancedSearchEnabled: false }),
      ).toBeFalse();
    });
  });

  describe("filters of the page", () => {
    afterEach(() => (config = { addSampleEnabled: true }));

    const openPage = (testConfig: Record<string, unknown>) => {
      config = testConfig;
      const page = TestBed.createComponent(SampleDashboardComponent);
      page.componentInstance.vm$ = of({
        samples: [],
        filters: {},
        characteristicsFilter: [],
        hasPrefilledFilters: false,
      }) as never;
      spyOn(store, "select").and.returnValue(of([{ condition: temperature }]));
      dispatchSpy = spyOn(store, "dispatch");
      page.detectChanges();
      return page.nativeElement as HTMLElement;
    };
    const applySaved = setCharacteristicsFilterAction({
      characteristics: [temperature],
    });

    it("should apply the saved conditions with the advanced search", () => {
      openPage({ searchSamples: true });

      expect(dispatchSpy).toHaveBeenCalledWith(applySaved);
    });

    it("should not apply the saved conditions when the samples can't be searched", () => {
      openPage({ searchSamples: false });

      expect(dispatchSpy).not.toHaveBeenCalledWith(applySaved);
    });

    it("should only show the old condition filter with scienceSearchEnabled", () => {
      const oldFilter = { searchSamples: true, advancedSearchEnabled: false };

      const page = openPage({ ...oldFilter, scienceSearchEnabled: false });

      expect(page.querySelector("app-search-bar")).not.toBeNull();
      expect(page.querySelector("shared-condition")).toBeNull();
    });

    it("should show the old condition filter when scienceSearchEnabled is on", () => {
      const oldFilter = { searchSamples: true, advancedSearchEnabled: false };

      const page = openPage({ ...oldFilter, scienceSearchEnabled: true });

      expect(page.querySelector("shared-condition")).not.toBeNull();
    });
  });

  describe("filters of a link", () => {
    const filters = { text: "a", skip: 25, characteristics: [temperature] };
    const withoutConditions = { text: "a", skip: 25 };

    afterEach(() => (config = { addSampleEnabled: true }));

    const openLink = (advancedSearchEnabled: boolean) => {
      config = { searchSamples: true, advancedSearchEnabled };
      const page = TestBed.createComponent(SampleDashboardComponent);
      const route = page.debugElement.injector.get(ActivatedRoute);
      route.queryParams = of({ args: JSON.stringify(filters) });
      page.componentInstance.vm$ = of({
        samples: [],
        filters,
        hasPrefilledFilters: true,
      }) as never;
      spyOn(store, "select").and.returnValue(of(null));
      dispatchSpy = spyOn(store, "dispatch");
      router.navigate.calls.reset();

      page.componentInstance.ngOnInit();

      const { queryParams } = router.navigate.calls.mostRecent().args[1];
      return {
        used: dispatchSpy.calls
          .allArgs()
          .map(([action]) => action)
          .find(({ type }) => type === prefillFiltersAction.type).values,
        link: JSON.parse(queryParams.args),
      };
    };

    it("should not have the conditions with the advanced search, they are saved", () => {
      const { used, link } = openLink(true);

      expect(used).toEqual(withoutConditions);
      expect(link).toEqual(withoutConditions);
    });

    it("should have the conditions with the old filter", () => {
      const { used, link } = openLink(false);

      expect(used).toEqual(filters);
      expect(link).toEqual(filters);
    });
  });

  describe("count of the samples", () => {
    it("should be fetched again only when the filters change", () => {
      const query$ = new BehaviorSubject<unknown>({});
      const vm$ = new BehaviorSubject<unknown>({});
      const showPage = (skip: number) =>
        vm$.next({ samples: [], filters: { skip }, hasPrefilledFilters: true });
      showPage(0);
      const page = TestBed.createComponent(SampleDashboardComponent);
      page.componentInstance.vm$ = vm$ as never;
      spyOn(store, "select").and.callFake(((selector: unknown) =>
        selector === selectSamplesSearchQuery ? query$ : of(null)) as never);
      dispatchSpy = spyOn(store, "dispatch");
      const counted = () =>
        dispatchSpy.calls
          .allArgs()
          .filter(([action]) => action.type === fetchSamplesCountAction.type)
          .length;

      page.componentInstance.ngOnInit();
      expect(counted()).toBe(1);

      showPage(25);
      expect(counted()).toBe(1);

      query$.next({ characteristics: [temperature] });
      expect(counted()).toBe(2);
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
      component.onPaginationChange(event);

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        changePageAction({ page: event.pageIndex, limit: event.pageSize }),
      );
    });
  });

  describe("#onSortChange()", () => {
    it("should dispatch a SampleSortByColumnAction", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const sender: SortChangeEvent = {
        active: "test",
        direction: "asc",
      };
      component.onTableEvent({ event: TableEventType.SortChanged, sender });

      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith(
        sortByColumnAction({
          column: sender.active,
          direction: sender.direction,
        }),
      );
    });
  });

  describe("#onRowClick()", () => {
    it("should navigate to a sample", () => {
      const sample = mockSample;

      component.onRowClick({
        event: RowEventType.RowClick,
        sender: { row: sample },
      });

      expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
      expect(router.navigateByUrl).toHaveBeenCalledWith(
        "/samples/" + encodeURIComponent(sample.sampleId),
      );
    });
  });
});

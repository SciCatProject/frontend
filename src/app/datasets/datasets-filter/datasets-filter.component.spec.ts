import { NO_ERRORS_SCHEMA } from "@angular/core";
import {
  ComponentFixture,
  TestBed,
  inject,
  waitForAsync,
} from "@angular/core/testing";
import { Store, StoreModule } from "@ngrx/store";
import { DatasetsFilterComponent } from "datasets/datasets-filter/datasets-filter.component";
import { MockActivatedRoute, MockHttp, MockStore } from "shared/MockStubs";

import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { BrowserAnimationsModule } from "@angular/platform-browser/animations";
import {
  clearFacetsAction,
  fetchDatasetsAction,
  fetchFacetCountsAction,
  setPublicViewModeAction,
  setScientificConditionsAction,
} from "state-management/actions/datasets.actions";
import { FilterCondition } from "state-management/models";
import { of } from "rxjs";
import { SharedScicatFrontendModule } from "shared/shared.module";
import { MatAutocompleteModule } from "@angular/material/autocomplete";
import { MatDialogModule, MatDialog } from "@angular/material/dialog";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { AsyncPipe } from "@angular/common";
import { MatDatepickerModule } from "@angular/material/datepicker";
import { MatChipsModule } from "@angular/material/chips";
import { MatNativeDateModule, MatOptionModule } from "@angular/material/core";
import { MatCardModule } from "@angular/material/card";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { AppConfigService } from "app-config.service";
import { DatasetsFilterSettingsComponent } from "./settings/datasets-filter-settings.component";
import {
  selectConditions,
  selectFilters,
} from "../../state-management/selectors/user.selectors";
import { HttpClient } from "@angular/common/http";
import { FilterConfig } from "state-management/state/user.store";
import { ActivatedRoute } from "@angular/router";

const filterConfigs: FilterConfig[] = [
  {
    key: "creationLocation",
    label: "Location",
    type: "multiSelect",
    description: "Filter by creation location on the dataset",
    enabled: true,
  },
  {
    key: "pid",
    label: "Pid",
    type: "text",
    description: "Filter by dataset pid",
    enabled: true,
  },
  {
    key: "ownerGroup",
    label: "Group",
    type: "multiSelect",
    description: "Filter by owner group of the dataset",
    enabled: true,
  },
  {
    key: "type",
    label: "Type",
    type: "multiSelect",
    description: "Filter by dataset type",
    enabled: true,
  },
  {
    key: "keywords",
    label: "Keyword",
    type: "multiSelect",
    description: "Filter by keywords in the dataset",
    enabled: true,
  },
  {
    key: "creationTime",
    label: "Creation Time",
    type: "dateRange",
    description: "Filter by creation time of the dataset",
    enabled: true,
  },
];

export class MockStoreWithFilters extends MockStore {
  public select(selector) {
    if (selector === selectFilters) {
      return of(filterConfigs);
    }
    if (selector === selectConditions) {
      return of([]);
    }
    return of(null);
  }
}

export class MockMatDialog {
  open() {
    return {
      afterClosed: () => of(filterConfigs, selectConditions),
    };
  }
}

const getConfig = () => ({
  scienceSearchEnabled: false,
});

describe("DatasetsFilterComponent", () => {
  let component: DatasetsFilterComponent;
  let fixture: ComponentFixture<DatasetsFilterComponent>;

  let store: MockStoreWithFilters;
  let dispatchSpy;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [
        BrowserAnimationsModule,
        FormsModule,
        MatAutocompleteModule,
        MatButtonModule,
        MatCardModule,
        MatChipsModule,
        MatDatepickerModule,
        MatDialogModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatOptionModule,
        MatSelectModule,
        MatNativeDateModule,
        ReactiveFormsModule,
        SharedScicatFrontendModule,
        StoreModule.forRoot({}),
      ],
      declarations: [DatasetsFilterComponent],
      providers: [
        AsyncPipe,
        AppConfigService,
        { provide: HttpClient, useClass: MockHttp },
        { provide: Store, useClass: MockStoreWithFilters },
        { provide: ActivatedRoute, useClass: MockActivatedRoute },
      ],
    });
    TestBed.overrideComponent(DatasetsFilterComponent, {
      set: {
        providers: [
          {
            provide: AppConfigService,
            useValue: {
              getConfig,
            },
          },
          { provide: MatDialog, useClass: MockMatDialog },
        ],
      },
    });
    TestBed.compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DatasetsFilterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    // the component of the schema-less template is not the condition filter
    component.conditionFilter = jasmine.createSpyObj(
      "SharedConditionComponent",
      ["applyConditions"],
    );
  });

  beforeEach(inject([Store], (mockStore: MockStoreWithFilters) => {
    store = mockStore;
  }));

  afterEach(() => {
    fixture.destroy();
  });

  it("should be created", () => {
    expect(component).toBeTruthy();
  });

  it("should contain a date range field", () => {
    const compiled = fixture.debugElement.nativeElement;
    const beamline = compiled.querySelector("#creationTime");
    expect(beamline).toBeTruthy();
  });

  it("should contain a beamline input", () => {
    const compiled = fixture.debugElement.nativeElement;
    const beamline = compiled.querySelector("#creationLocation");
    expect(beamline).toBeTruthy();
  });

  it("should contain a groups input", () => {
    const compiled = fixture.debugElement.nativeElement;
    const group = compiled.querySelector("#ownerGroup");
    expect(group).toBeTruthy();
  });

  it("should contain a type input", () => {
    const compiled = fixture.debugElement.nativeElement;
    const type = compiled.querySelector("#type");
    expect(type).toBeTruthy();
  });

  it("should contain a clear all button", () => {
    const compiled = fixture.debugElement.nativeElement;
    const btn = compiled.querySelector(".datasets-filters-clear-all-button");
    expect(btn.textContent).toContain("undo Clear");
  });

  it("should contain a search button", () => {
    const compiled = fixture.debugElement.nativeElement;
    const btn = compiled.querySelector(".datasets-filters-search-button");
    expect(btn.textContent).toContain("search Apply");
  });

  describe("#reset()", () => {
    it("should dispatch a ClearFacetsAction", () => {
      dispatchSpy = spyOn(store, "dispatch");

      component.reset();

      expect(dispatchSpy).toHaveBeenCalledTimes(5);
      expect(dispatchSpy).toHaveBeenCalledWith(clearFacetsAction());
      expect(dispatchSpy).toHaveBeenCalledWith(fetchDatasetsAction());
      expect(dispatchSpy).toHaveBeenCalledWith(fetchFacetCountsAction());
    });
  });

  describe("old condition filter", () => {
    const temperature: FilterCondition = {
      lhs: "temperature",
      relation: "GREATER_THAN",
      rhs: 5,
      unit: "",
    };
    const pressure: FilterCondition = { ...temperature, lhs: "pressure" };

    it("should add a condition to the applied ones", () => {
      spyOn(store, "select").and.returnValue(of([pressure]));
      dispatchSpy = spyOn(store, "dispatch");

      component.addCondition(temperature);

      expect(dispatchSpy).toHaveBeenCalledOnceWith(
        setScientificConditionsAction({
          conditions: [pressure, temperature],
          keepPage: true,
        }),
      );
    });

    it("should not add a condition that is applied already", () => {
      spyOn(store, "select").and.returnValue(of([temperature]));
      dispatchSpy = spyOn(store, "dispatch");

      component.addCondition({ ...temperature });

      expect(dispatchSpy).toHaveBeenCalledOnceWith(
        setScientificConditionsAction({
          conditions: [temperature],
          keepPage: true,
        }),
      );
    });

    it("should remove the condition of a key", () => {
      spyOn(store, "select").and.returnValue(of([pressure, temperature]));
      dispatchSpy = spyOn(store, "dispatch");

      component.removeCondition({ ...temperature, rhs: "5" });

      expect(dispatchSpy).toHaveBeenCalledOnceWith(
        setScientificConditionsAction({
          conditions: [pressure],
          keepPage: true,
        }),
      );
    });
  });

  describe("#showDatasetsFilterSettingsDialog()", () => {
    it("should open DatasetsFilterSettingsComponent", async () => {
      spyOn(component.dialog, "open").and.callThrough();
      dispatchSpy = spyOn(store, "dispatch");

      await component.showDatasetsFilterSettingsDialog();

      expect(component.dialog.open).toHaveBeenCalledTimes(1);
      expect(component.dialog.open).toHaveBeenCalledWith(
        DatasetsFilterSettingsComponent,
        {
          data: {
            filterConfigs: filterConfigs,
          },
          restoreFocus: false,
        },
      );
    });
  });
  describe("#onViewPublicChange()", () => {
    it("should dispatch a SetPublicViewModeAction, fetchDatasetsAction, and fetchFacetCountsAction", () => {
      dispatchSpy = spyOn(store, "dispatch");

      const viewPublic = false;
      component.onViewPublicChange(viewPublic);

      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenCalledWith(
        setPublicViewModeAction({ isPublished: viewPublic }),
      );
      expect(dispatchSpy).toHaveBeenCalledWith(fetchDatasetsAction());
      expect(dispatchSpy).toHaveBeenCalledWith(fetchFacetCountsAction());
    });
  });
});

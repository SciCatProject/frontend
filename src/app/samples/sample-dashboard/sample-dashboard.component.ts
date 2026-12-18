import { omit } from "lodash-es";
import { Component, OnInit, OnDestroy, ViewChild } from "@angular/core";
import { ActionsSubject, Store } from "@ngrx/store";
import { OutputSampleDto } from "@scicatproject/scicat-sdk-ts-angular";
import {
  changePageAction,
  fetchSamplesAction,
  fetchSamplesCountAction,
  fetchSamplesCountFailedAction,
  sortByColumnAction,
  setTextFilterAction,
  prefillFiltersAction,
  fetchMetadataKeysAction,
  setCharacteristicsFilterAction,
} from "state-management/actions/samples.actions";
import { BehaviorSubject, combineLatest, Subscription } from "rxjs";
import {
  selectMetadataKeyOptions,
  selectSamplesSearchQuery,
  selectSampleDashboardPageViewModel,
} from "state-management/selectors/samples.selectors";
import {
  selectConditions,
  selectFetchedConditions,
} from "state-management/selectors/user.selectors";
import { DatePipe } from "@angular/common";
import { Router, ActivatedRoute } from "@angular/router";
import { MatDialogConfig, MatDialog } from "@angular/material/dialog";
import { SampleDialogComponent } from "samples/sample-dialog/sample-dialog.component";

import deepEqual from "deep-equal";
import { filter, map, distinctUntilChanged, take } from "rxjs/operators";
import { SampleFilters, FilterCondition } from "state-management/models";
import { AppConfigService } from "app-config.service";
import { TableField } from "shared/modules/dynamic-material-table/models/table-field.model";
import {
  ITableSetting,
  TableSettingEventType,
} from "shared/modules/dynamic-material-table/models/table-setting.model";
import {
  TablePagination,
  TablePaginationMode,
} from "shared/modules/dynamic-material-table/models/table-pagination.model";
import {
  IRowEvent,
  ITableEvent,
  RowEventType,
  TableEventType,
  TableSelectionMode,
} from "shared/modules/dynamic-material-table/models/table-row.model";
import { updateUserSettingsAction } from "state-management/actions/user.actions";
import { Sort } from "@angular/material/sort";
import { TableConfigService } from "shared/services/table-config.service";
import { actionMenu } from "shared/modules/dynamic-material-table/utilizes/default-table-settings";
import { AdvancedSearchService } from "shared/modules/advanced-search/advanced-search.service";
import { AdvancedSearchButtonComponent } from "shared/modules/advanced-search/advanced-search-button.component";
import { staticKeySource } from "shared/modules/advanced-search/advanced-search.keys";
import { toActiveConditions } from "shared/modules/advanced-search/advanced-search.utils";
import { SharedConditionComponent } from "shared/modules/shared-condition/shared-condition.component";

@Component({
  selector: "sample-dashboard",
  templateUrl: "./sample-dashboard.component.html",
  styleUrls: ["./sample-dashboard.component.scss"],
  standalone: false,
})
export class SampleDashboardComponent implements OnInit, OnDestroy {
  private lastCountQuery: string | null = null;
  private appliedText = "";

  globalTextSearch = "";

  vm$ = this.store.select(selectSampleDashboardPageViewModel);

  keySource = staticKeySource(this.store.select(selectMetadataKeyOptions));

  @ViewChild("conditionFilter") conditionFilter: SharedConditionComponent;

  @ViewChild(AdvancedSearchButtonComponent)
  advancedSearchButton: AdvancedSearchButtonComponent;

  conditionConfigs$ = this.store.select(selectConditions("sample"));

  tableDefaultSettingsConfig: ITableSetting = {
    visibleActionMenu: actionMenu,
    settingList: [
      {
        visibleActionMenu: actionMenu,
        isDefaultSetting: true,
        isCurrentSetting: true,
        columnSetting: [
          {
            name: "sampleId",
            header: "Sample ID",
          },
          {
            name: "description",
          },
          {
            name: "owner",
          },
          {
            name: "createdAt",
            header: "Creation time",
            customRender: (column, row) => {
              return this.datePipe.transform(row[column.name]);
            },
          },
          {
            name: "ownerGroup",
            header: "Owner group",
          },
        ],
      },
    ],
    rowStyle: {
      "border-bottom": "1px solid #d2d2d2",
    },
  };

  subscriptions: Subscription[] = [];

  appConfig = this.appConfigService.getConfig();

  oldFilter = this.appConfig.advancedSearchEnabled === false;

  dialogConfig: MatDialogConfig = new MatDialogConfig();

  name = "";

  description = "";

  tableName = "samplesTable";

  columns: TableField<any>[];

  pending = true;

  setting: ITableSetting = {};

  paginationMode: TablePaginationMode = "server-side";

  dataSource: BehaviorSubject<OutputSampleDto[]> = new BehaviorSubject<
    OutputSampleDto[]
  >([]);

  pagination: TablePagination = {};

  rowSelectionMode: TableSelectionMode = "none";

  showGlobalTextSearch = this.appConfig.searchSamples && !this.oldFilter;

  defaultPageSize = 10;

  defaultPageSizeOptions = [5, 10, 25, 100];

  tablesSettings: object;

  constructor(
    private appConfigService: AppConfigService,
    private datePipe: DatePipe,
    private route: ActivatedRoute,
    private router: Router,
    private actionsSubj: ActionsSubject,
    private store: Store,
    private tableConfigService: TableConfigService,
    public dialog: MatDialog,
    private advancedSearchService: AdvancedSearchService,
  ) {}

  private setCharacteristics(
    change: (characteristics: FilterCondition[]) => FilterCondition[],
  ) {
    this.vm$
      .pipe(take(1))
      .subscribe((vm) =>
        this.onConditionsApplied(change(vm.characteristicsFilter ?? [])),
      );
  }

  private goToFirstPage() {
    this.vm$
      .pipe(take(1))
      .subscribe(({ filters: { limit } }) =>
        this.store.dispatch(changePageAction({ page: 0, limit })),
      );
  }

  private withoutSavedFilters(
    filters: Partial<SampleFilters>,
  ): Partial<SampleFilters> {
    return this.oldFilter ? filters : omit(filters, "characteristics");
  }

  ngOnInit() {
    this.store.dispatch(fetchMetadataKeysAction());

    this.subscriptions.push(
      this.vm$.subscribe(({ samples, tableSettings, count, isLoading }) => {
        this.tablesSettings = tableSettings;
        this.dataSource.next(samples);
        this.pending = false;

        const savedTableConfigColumns = tableSettings?.columns;
        const tableSort = this.getTableSort();
        const paginationConfig = this.getTablePaginationConfig(
          count,
          isLoading,
        );

        const tableSettingsConfig =
          this.tableConfigService.getTableSettingsConfig(
            this.tableName,
            this.tableDefaultSettingsConfig,
            savedTableConfigColumns,
            tableSort,
          );

        if (tableSettingsConfig?.settingList.length) {
          this.initTable(tableSettingsConfig, paginationConfig);
        }
      }),
    );

    this.subscriptions.push(
      this.vm$
        .pipe(
          map(({ textFilter }) => textFilter),
          distinctUntilChanged(),
        )
        .subscribe((text) => (this.globalTextSearch = this.appliedText = text)),
    );

    this.subscriptions.push(
      combineLatest([
        this.vm$.pipe(map((vm) => vm.filters)),
        this.vm$.pipe(filter((vm) => vm.hasPrefilledFilters)),
      ])
        .pipe(
          map(([filters, _]) => filters),
          distinctUntilChanged(deepEqual),
        )
        .subscribe((filters) => {
          this.store.dispatch(fetchSamplesAction());
          this.router.navigate(["/samples"], {
            // NOTE: Because of the "characteristic" object we need to additionally wrap the filters using args property and stringify it.
            queryParams: {
              args: JSON.stringify(this.withoutSavedFilters(filters)),
            },
          });
        }),
    );

    this.subscriptions.push(
      combineLatest([
        this.store.select(selectSamplesSearchQuery),
        this.vm$.pipe(filter((vm) => vm.hasPrefilledFilters)),
      ]).subscribe(([query]) => {
        const queryKey = JSON.stringify(query);
        if (queryKey !== this.lastCountQuery) {
          this.lastCountQuery = queryKey;
          this.store.dispatch(fetchSamplesCountAction());
        }
      }),
    );

    this.subscriptions.push(
      this.actionsSubj.subscribe((action) => {
        if (action.type === fetchSamplesCountFailedAction.type) {
          this.lastCountQuery = null;
        }
      }),
    );

    this.subscriptions.push(
      this.route.queryParams
        .pipe(
          map((params) => params.args),
          take(1),
          map((args) => (args ? (JSON.parse(args) as SampleFilters) : {})),
        )
        .subscribe((filters) =>
          this.store.dispatch(
            prefillFiltersAction({ values: this.withoutSavedFilters(filters) }),
          ),
        ),
    );

    if (this.showGlobalTextSearch) {
      this.subscriptions.push(
        this.store
          .select(selectFetchedConditions("sample"))
          .pipe(
            filter((configs) => configs !== null),
            take(1),
          )
          .subscribe((configs) =>
            this.onConditionsApplied(toActiveConditions(configs)),
          ),
      );
    }
  }

  onConditionsApplied(characteristics: FilterCondition[]) {
    this.store.dispatch(setCharacteristicsFilterAction({ characteristics }));
  }

  addCondition = (condition: FilterCondition) => {
    this.setCharacteristics((characteristics) => [
      ...characteristics,
      condition,
    ]);
  };

  removeCondition = (condition: FilterCondition) => {
    this.setCharacteristics((characteristics) =>
      characteristics.filter(({ lhs }) => lhs !== condition.lhs),
    );
  };

  formatTableData(samples: OutputSampleDto[]): any {
    if (samples) {
      return samples.map((sample) => ({
        sampleId: sample.sampleId,
        owner: sample.owner,
        createdAt: this.datePipe.transform(sample.createdAt),
        description: sample.description,
        ownerGroup: sample.ownerGroup,
      }));
    }
  }

  openDialog() {
    this.dialog.open(SampleDialogComponent, {
      width: "250px",
      data: { name: this.name, description: this.description },
    });
  }

  onTextSearchChange(query: string) {
    if (typeof query === "string") {
      this.store.dispatch(setTextFilterAction({ text: query }));
    }
  }

  applyFilters() {
    if (this.conditionFilter) {
      this.conditionFilter.applyConditions();
    }
    this.store.dispatch(fetchSamplesAction());
  }

  onTextSearchApply() {
    if (this.globalTextSearch === this.appliedText) {
      this.store.dispatch(fetchSamplesAction());
      return;
    }
    this.store.dispatch(setTextFilterAction({ text: this.globalTextSearch }));
    this.goToFirstPage();
  }

  onTextRemove() {
    this.globalTextSearch = "";
    this.onTextSearchApply();
  }

  onFiltersApplied(characteristics: FilterCondition[]) {
    this.onConditionsApplied(characteristics);
    this.onTextSearchApply();
    this.goToFirstPage();
  }

  reset() {
    this.globalTextSearch = "";
    this.store.dispatch(setTextFilterAction({ text: "" }));
    if (this.advancedSearchButton) {
      this.advancedSearchButton.clearFilters();
    } else {
      this.onConditionsApplied([]);
      this.advancedSearchService.clear("sample");
    }

    this.store.dispatch(fetchSamplesAction());
  }

  getTableSort(): ITableSetting["tableSort"] {
    const { queryParams } = this.route.snapshot;

    if (!queryParams.args) {
      return null;
    }

    const queryArgsParsed = JSON.parse(queryParams.args);

    if (queryArgsParsed.sortField) {
      const [sortColumn, sortDirection] = queryArgsParsed.sortField.split(":");
      return {
        sortColumn,
        sortDirection,
      };
    }

    return null;
  }

  getTablePaginationConfig(dataCount = 0, isLoading = false): TablePagination {
    const { queryParams } = this.route.snapshot;

    if (!queryParams.args) {
      return null;
    }

    const queryArgsParsed = JSON.parse(queryParams.args);

    return {
      pageSizeOptions: this.defaultPageSizeOptions,
      pageIndex: queryArgsParsed.skip / queryArgsParsed.limit,
      pageSize: queryArgsParsed.limit || this.defaultPageSize,
      length: dataCount,
      isLoading,
    };
  }

  initTable(
    settingConfig: ITableSetting,
    paginationConfig: TablePagination,
  ): void {
    const currentColumnSetting = settingConfig.settingList.find(
      (s) => s.isCurrentSetting,
    )?.columnSetting;

    this.columns = currentColumnSetting;
    this.setting = settingConfig;
    this.pagination = paginationConfig;
  }

  onPaginationChange({ pageIndex, pageSize }: TablePagination) {
    this.store.dispatch(changePageAction({ page: pageIndex, limit: pageSize }));
  }

  saveTableSettings(setting: ITableSetting) {
    this.pending = true;
    const columnsSetting = setting.columnSetting.map((column, index) => {
      const { name, display, width } = column;

      return { name, display, order: index, width };
    });

    this.store.dispatch(
      updateUserSettingsAction({
        property: {
          fe_sample_table_columns: columnsSetting,
        },
      }),
    );
  }

  onSettingChange(event: {
    type: TableSettingEventType;
    setting: ITableSetting;
  }) {
    if (
      event.type === TableSettingEventType.save ||
      event.type === TableSettingEventType.create
    ) {
      this.saveTableSettings(event.setting);
    }
  }

  onRowClick(event: IRowEvent<OutputSampleDto>) {
    if (event.event === RowEventType.RowClick) {
      const id = encodeURIComponent(event.sender.row.sampleId);
      this.router.navigateByUrl("/samples/" + id);
    }
  }

  onTableEvent({ event, sender }: ITableEvent) {
    if (event === TableEventType.SortChanged) {
      const { active: column, direction: direction } = sender as Sort;

      this.store.dispatch(
        sortByColumnAction({
          column: direction ? column : "",
          direction,
        }),
      );
    }
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }
}

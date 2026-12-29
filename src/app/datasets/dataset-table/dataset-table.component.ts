import {
  Component,
  OnDestroy,
  OnInit,
  Output,
  EventEmitter,
  ViewEncapsulation,
  ViewChild,
  Input,
} from "@angular/core";
import { TableColumn } from "state-management/models";
import { MatCheckboxChange } from "@angular/material/checkbox";
import { MatPaginatorIntl } from "@angular/material/paginator";
import {
  BehaviorSubject,
  Subscription,
  combineLatest,
  combineLatestWith,
  filter,
} from "rxjs";
import { Store } from "@ngrx/store";
import {
  clearSelectionAction,
  selectDatasetAction,
  deselectDatasetAction,
  selectAllDatasetsAction,
  sortByColumnAction,
  setSearchTermsAction,
  setTextFilterAction,
  fetchFacetCountsAction,
  fetchDatasetsAction,
  fetchDatasetCountAction,
} from "state-management/actions/datasets.actions";
import { fetchInstrumentsAction } from "state-management/actions/instruments.actions";

import {
  selectDatasetsPage,
  selectDatasetCount,
  selectSelectedDatasets,
  selectDatasetsInBatch,
  selectTextFilter,
} from "state-management/selectors/datasets.selectors";
import { AppConfigService } from "app-config.service";
import { DatasetState } from "state-management/state/datasets.store";
import {
  selectColumnsWithHasFetchedSettings,
  selectCurrentUser,
} from "state-management/selectors/user.selectors";
import {
  Instrument,
  PartialOutputDatasetDto,
} from "@scicatproject/scicat-sdk-ts-angular";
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
import { ActivatedRoute } from "@angular/router";
import { actionMenu } from "shared/modules/dynamic-material-table/utilizes/default-table-settings";
import { TableConfigService } from "shared/services/table-config.service";
import { selectInstruments } from "state-management/selectors/instruments.selectors";
import { DatasetsListService } from "shared/services/datasets-list.service";
import { DatasetInlineEditCellComponent } from "./dataset-inline-edit-cell.component";
import { Router } from "@angular/router";
import { DynamicMatTableComponent } from "shared/modules/dynamic-material-table/table/dynamic-mat-table.component";

export interface SortChangeEvent {
  active: string;
  direction: "asc" | "desc" | "";
}

@Component({
  selector: "dataset-table",
  templateUrl: "dataset-table.component.html",
  styleUrls: ["dataset-table.component.scss"],
  encapsulation: ViewEncapsulation.None,
  standalone: false,
  viewProviders: [MatPaginatorIntl],
})
export class DatasetTableComponent implements OnInit, OnDestroy {
  private subscriptions: Subscription[] = [];
  private rangeLabel: string | undefined;

  @ViewChild("datasetTable")
  datasetTable: DynamicMatTableComponent<PartialOutputDatasetDto>;

  selectionIds: string[] = [];
  appConfig = this.appConfigService.getConfig();
  datasetCount$ = this.store.select(selectDatasetCount);
  currentUser$ = this.store.select(selectCurrentUser);
  datasetsPage$ = this.store.select(selectDatasetsPage);
  selectedDatasets$ = this.store.select(selectDatasetsInBatch);
  selectedRows$ = this.store.select(selectSelectedDatasets);
  selectColumnsWithFetchedSettings$ = this.store.select(
    selectColumnsWithHasFetchedSettings,
  );
  instruments$ = this.store.select(selectInstruments);

  @Input() selectedSets: PartialOutputDatasetDto[] | null = null;
  @Output() pageChange = new EventEmitter<{
    pageIndex: number;
    pageSize: number;
  }>();

  datasets: PartialOutputDatasetDto[] = [];
  instruments: Instrument[] = [];
  instrumentMap: Map<string, Instrument> = new Map();

  @Output() rowClick = new EventEmitter<PartialOutputDatasetDto>();
  @Output() textSearch = new EventEmitter<string>();

  tableDefaultSettingsConfig: ITableSetting = {
    visibleActionMenu: actionMenu,
    settingList: [
      {
        visibleActionMenu: actionMenu,
        isDefaultSetting: true,
        isCurrentSetting: true,
        columnSetting: [],
      },
    ],
    rowStyle: {
      "border-bottom": "1px solid #d2d2d2",
    },
  };

  tableName = "datasetsTable";

  localization = "dataset";

  columns: TableField<any>[];

  pending = true;

  setting: ITableSetting = {};

  paginationMode: TablePaginationMode = "server-side";

  dataSource: BehaviorSubject<PartialOutputDatasetDto[]> = new BehaviorSubject<
    PartialOutputDatasetDto[]
  >([]);

  pagination: TablePagination = {};

  rowSelectionMode: TableSelectionMode = "multi";

  showGlobalTextSearch = false;

  defaultPageSize = 10;

  defaultPageSizeOptions = this.appConfig.datasetPageSizeOptions;

  tablesSettings: object;

  globalTextSearch = "";

  constructor(
    public appConfigService: AppConfigService,
    private store: Store,
    private route: ActivatedRoute,
    private tableConfigService: TableConfigService,
    private datasetsListService: DatasetsListService,
    private router: Router,
    private paginatorIntl: MatPaginatorIntl,
  ) {
    const defaultRangeLabel = paginatorIntl.getRangeLabel;
    paginatorIntl.getRangeLabel = (page, pageSize, length) =>
      this.rangeLabel ?? defaultRangeLabel(page, pageSize, length);
  }

  private decorateColumns(columns: TableField<any>[] = []): TableField<any>[] {
    return columns.map((column) => {
      if (column.type !== "editable") {
        return column;
      }

      return {
        ...column,
        dynamicCellComponent: DatasetInlineEditCellComponent,
      };
    });
  }

  getTableSort(): ITableSetting["tableSort"] {
    const { queryParams } = this.route.snapshot;

    if (queryParams.sortDirection && queryParams.sortColumn) {
      return {
        sortColumn: queryParams.sortColumn,
        sortDirection: queryParams.sortDirection,
      };
    }

    return null;
  }

  getTablePaginationConfig(
    {
      pagination: { skip, limit },
      datasets,
      isLoading,
    }: ReturnType<typeof selectDatasetsPage>,
    { result, isLoading: isCountLoading }: DatasetState["datasetCount"],
  ): TablePagination & { rangeLabel?: string } {
    const pageSize = limit || this.defaultPageSize;
    const visibleCount = datasets.length;
    const pageEnd = skip + visibleCount;
    const exactCount = result && !result.isCapped ? result.total : null;
    const range = visibleCount > 0 ? `${skip + 1} – ${pageEnd}` : "0";
    // Material uses length for navigation. A full page may have a successor.
    const inferredLength = pageEnd + (visibleCount === pageSize ? 1 : 0);

    return {
      pageSizeOptions: this.defaultPageSizeOptions,
      pageIndex: skip / pageSize,
      pageSize,
      length: exactCount ?? inferredLength,
      isLoading: isCountLoading,
      disabled: isLoading,
      rangeLabel:
        exactCount === null
          ? `${range} of ${result ? `${result.total}+` : "?"}`
          : undefined,
    };
  }

  initTable(
    settingConfig: ITableSetting,
    {
      rangeLabel,
      ...paginationConfig
    }: TablePagination & { rangeLabel?: string },
  ): void {
    let currentColumnSetting = settingConfig.settingList.find(
      (s) => s.isCurrentSetting,
    )?.columnSetting;

    if (!currentColumnSetting && settingConfig.settingList.length > 0) {
      currentColumnSetting = settingConfig.settingList[0].columnSetting;
    }

    this.columns = this.decorateColumns(currentColumnSetting);
    this.setting = settingConfig;
    this.pagination = paginationConfig;
    if (this.rangeLabel !== rangeLabel) {
      this.rangeLabel = rangeLabel;
      this.paginatorIntl.changes.next();
    }
  }

  saveTableSettings(setting: ITableSetting) {
    this.pending = true;
    const columnsSetting = setting.columnSetting.map((column, index) => {
      const { name, header, display, width, type, format, path, tooltip } =
        column;

      return {
        name,
        header,
        enabled: !!(display === "visible"),
        order: index,
        width,
        path,
        userAdded: column.userAdded || undefined,
        type,
        format,
        tooltip,
      };
    });
    this.store.dispatch(
      updateUserSettingsAction({
        property: {
          fe_dataset_table_columns: columnsSetting,
        },
      }),
    );

    this.pending = false;
  }

  onSettingChange(event: {
    type: TableSettingEventType;
    setting: ITableSetting;
  }) {
    if (
      event.type === TableSettingEventType.save ||
      event.type === TableSettingEventType.create ||
      event.type === TableSettingEventType.reset
    ) {
      this.saveTableSettings(event.setting);
    }
  }

  onRowEvent({ event, sender }: IRowEvent<PartialOutputDatasetDto>) {
    if (event === RowEventType.RowClick) {
      const dataset = sender.row;
      this.rowClick.emit(dataset);
    } else if (event === RowEventType.RowSelectionChange) {
      const dataset = sender.row;
      if (sender.checked) {
        this.store.dispatch(selectDatasetAction({ dataset }));
      } else {
        this.store.dispatch(deselectDatasetAction({ dataset }));
      }
    } else if (event === RowEventType.MasterSelectionChange) {
      if (sender.checked) {
        this.store.dispatch(selectAllDatasetsAction());
      } else {
        this.store.dispatch(clearSelectionAction());
      }
    }
  }

  onTableEvent({ event, sender }: ITableEvent) {
    if (event === TableEventType.SortChanged) {
      const { active, direction } = sender as Sort;

      const column = active;

      this.store.dispatch(sortByColumnAction({ column, direction }));
    }
  }

  onPageChange({ pageIndex, pageSize }: TablePagination) {
    this.pageChange.emit({
      pageIndex,
      pageSize,
    });
  }

  onSelect(event: MatCheckboxChange, dataset: PartialOutputDatasetDto): void {
    if (event.checked) {
      this.store.dispatch(selectDatasetAction({ dataset }));
    } else {
      this.store.dispatch(deselectDatasetAction({ dataset }));
    }
  }

  onSelectAll(event: MatCheckboxChange): void {
    if (event.checked) {
      this.store.dispatch(selectAllDatasetsAction());
    } else {
      this.store.dispatch(clearSelectionAction());
    }
  }

  onSortChange(event: SortChangeEvent): void {
    const { active, direction } = event;
    const column = active.split("_")[1];
    this.store.dispatch(sortByColumnAction({ column, direction }));
  }

  ngOnInit() {
    this.store.dispatch(fetchInstrumentsAction({ limit: 1000, skip: 0 }));

    this.subscriptions.push(
      this.selectedDatasets$.subscribe((datasets) => {
        // NOTE: In the selectionIds we are storing either _id or pid. Dynamic material table works only with these two.
        this.selectionIds = datasets.map((dataset) => {
          return dataset.pid;
        });
      }),
    );

    this.subscriptions.push(
      combineLatest([this.selectedRows$, this.selectedDatasets$]).subscribe(
        ([selectedRows, datasetsInBatch]) => {
          // Only clear internal selection when neither active selection nor
          // cart membership remains; this preserves indeterminate header state
          // after "Add to Selection" while still resetting after submit success.
          if (selectedRows.length === 0 && datasetsInBatch.length === 0) {
            this.datasetTable?.clearSelection();
          }
        },
      ),
    );

    this.subscriptions.push(
      this.datasetsPage$
        .pipe(
          combineLatestWith(
            this.currentUser$,
            this.datasetCount$,
            this.selectColumnsWithFetchedSettings$.pipe(
              filter(
                ({ hasFetchedSettings, columns }) =>
                  hasFetchedSettings && columns.length > 0,
              ),
            ),
          ),
        )
        .subscribe(([page, currentUser, count, defaultTableColumns]) => {
          const userConfigColumns = defaultTableColumns.columns;

          this.rowSelectionMode = currentUser ? "multi" : "none";
          if (userConfigColumns) {
            if (this.dataSource.value !== page.datasets) {
              this.dataSource.next(page.datasets);
            }
            this.pending = false;

            const tableSort = this.getTableSort();
            const paginationConfig = this.getTablePaginationConfig(page, count);

            const defaultConfigColumns =
              this.appConfig?.defaultDatasetsListSettings?.columns;
            const userTableConfigColumns =
              this.datasetsListService.convertSavedDatasetColumns(
                userConfigColumns,
              );

            this.tableDefaultSettingsConfig.settingList[0].columnSetting =
              this.datasetsListService.convertSavedDatasetColumns(
                defaultConfigColumns as TableColumn[],
              );

            const tableSettingsConfig =
              this.tableConfigService.getTableSettingsConfig(
                this.tableName,
                this.tableDefaultSettingsConfig,
                userTableConfigColumns,
                tableSort,
              );
            if (tableSettingsConfig?.settingList.length) {
              this.initTable(tableSettingsConfig, paginationConfig);
            }
          }
        }),
    );
    this.subscriptions.push(
      this.route.queryParams
        .pipe(combineLatestWith(this.store.select(selectTextFilter)))
        .subscribe(([queryParams, storeSearchTerm]) => {
          const searchQuery = JSON.parse(queryParams.searchQuery || "{}");
          this.globalTextSearch = searchQuery.text || storeSearchTerm || "";
        }),
    );
  }

  onTextSearchChange(term: string) {
    this.globalTextSearch = term;
    this.store.dispatch(setSearchTermsAction({ terms: term }));
    this.store.dispatch(setTextFilterAction({ text: term }));

    const { queryParams } = this.route.snapshot;
    const searchQuery = JSON.parse(queryParams.searchQuery || "{}");

    this.router.navigate([], {
      queryParams: {
        searchQuery: JSON.stringify({
          ...searchQuery,
          text: term,
        }),
      },
      queryParamsHandling: "merge",
    });
  }

  onTextSearchAction() {
    this.store.dispatch(fetchDatasetsAction());
    this.store.dispatch(fetchDatasetCountAction());
    this.store.dispatch(fetchFacetCountsAction());
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }
}

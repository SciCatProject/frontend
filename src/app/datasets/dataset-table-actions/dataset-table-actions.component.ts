import { Component, OnInit, OnDestroy, Input } from "@angular/core";
import { ArchViewMode, DatasetViewMode } from "state-management/models";
import { Store } from "@ngrx/store";
import {
  setArchiveViewModeAction,
  clearSelectionAction,
  clearBatchAction,
} from "state-management/actions/datasets.actions";
import { combineLatest, Subscription } from "rxjs";
import { distinctUntilChanged } from "rxjs/operators";
import {
  selectArchiveViewMode,
  selectIsBatchNonEmpty,
  selectSelectedDatasets,
} from "state-management/selectors/datasets.selectors";
import {
  selectIsLoading,
  selectProfile,
} from "state-management/selectors/user.selectors";
import { MatDialog } from "@angular/material/dialog";
import { selectSubmitError } from "state-management/selectors/jobs.selectors";
import { AppConfigService } from "app-config.service";
import {
  ActionConfig,
  ActionButtonStyle,
  ActionItems,
} from "shared/modules/configurable-actions/configurable-action.interfaces";
import { PartialOutputDatasetDto } from "@scicatproject/scicat-sdk-ts-angular";

@Component({
  selector: "dataset-table-actions",
  templateUrl: "./dataset-table-actions.component.html",
  styleUrls: ["./dataset-table-actions.component.scss"],
  standalone: false,
})
export class DatasetTableActionsComponent implements OnInit, OnDestroy {
  appConfig = this.appConfigService.getConfig();
  loading$ = this.store.select(selectIsLoading);
  actionButtonsStyle: ActionButtonStyle = { raised: true, color: "accent" };
  actionItems: ActionItems = {
    datasets: [],
    shoppingCartEnabled: this.appConfig.shoppingCartEnabled,
    jupyterHubUrl: this.appConfig.jupyterHubUrl,
  };
  userProfile$ = this.store.select(selectProfile);
  selectSelectedDatasets$ = this.store.select(selectSelectedDatasets);
  selectIsBatchNonEmpty$ = this.store.select(selectIsBatchNonEmpty);
  batchActionsConfig: ActionConfig[] = this.appConfig.batchActions || [];
  datasetsListActionsConfig: ActionConfig[] =
    this.appConfig.datasetsListActions || [];

  @Input() selectedSets: PartialOutputDatasetDto[] | null = [];

  public currentArchViewMode: string = ArchViewMode.all;
  modes: DatasetViewMode[] = this.appConfig.datasetViews?.modes ?? [];

  searchPublicDataEnabled = this.appConfig.searchPublicDataEnabled;

  subscriptions: Subscription[] = [];

  constructor(
    private appConfigService: AppConfigService,
    public dialog: MatDialog,
    private store: Store,
  ) {}

  private buildBatchActionsConfig(isBatchNonEmpty: boolean): ActionConfig[] {
    const batchActions = this.appConfig.batchActions || [];
    if (!isBatchNonEmpty) {
      return batchActions;
    }

    return batchActions.map((action) => ({
      ...action,
      // a boolean disabled would take precedence and hide the tooltip
      disabled: undefined,
      enabled: {
        conditions: [
          {
            condition: "false",
            disabledTooltip:
              "Actions are disabled while datasets are in your Selection. Use the actions on the Selection page, or empty the Selection.",
          },
        ],
      },
    }));
  }

  /**
   * Handle changing of view mode and disabling selected rows
   * @param mode
   */
  onModeChange(mode: DatasetViewMode): void {
    this.store.dispatch(
      setArchiveViewModeAction({ modeToggle: mode.id, mode: mode.where }),
    );
    this.store.dispatch(clearSelectionAction());
  }

  ngOnInit() {
    this.subscriptions.push(
      this.selectIsBatchNonEmpty$
        .pipe(distinctUntilChanged())
        .subscribe((isBatchNonEmpty) => {
          this.batchActionsConfig =
            this.buildBatchActionsConfig(isBatchNonEmpty);
        }),
    );

    this.subscriptions.push(
      this.store
        .select(selectSubmitError)
        .pipe(distinctUntilChanged())
        .subscribe((err) => {
          if (!err) {
            this.store.dispatch(clearSelectionAction());
          }
        }),
    );
    this.subscriptions.push(
      combineLatest([
        this.userProfile$.pipe(distinctUntilChanged()),
        this.store.select(selectArchiveViewMode).pipe(distinctUntilChanged()),
        this.selectSelectedDatasets$.pipe(distinctUntilChanged()),
      ]).subscribe(([profile, mode, datasets]) => {
        this.selectedSets = datasets;
        this.currentArchViewMode = mode;
        this.actionItems = {
          datasets: datasets,
          user: profile,
          currentArchViewMode: mode,
          shoppingCartEnabled: this.appConfig.shoppingCartEnabled,
          jupyterHubUrl: this.appConfig.jupyterHubUrl,
        };
      }),
    );
  }

  onActionFinished(event: { success: boolean }) {
    if (!event.success) return;
    this.store.dispatch(clearSelectionAction());
    this.store.dispatch(clearBatchAction());
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }
}

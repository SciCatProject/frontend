import { Component, OnDestroy, OnInit, ViewChild } from "@angular/core";
import {
  ActivatedRoute,
  NavigationStart,
  Params,
  Router,
} from "@angular/router";
import { Store, ActionsSubject } from "@ngrx/store";

import deepEqual from "deep-equal";

import { DatasetFilters } from "state-management/models";

import {
  fetchDatasetsAction,
  fetchFacetCountsAction,
  fetchFacetCountsFailedAction,
  prefillBatchAction,
  fetchMetadataKeysAction,
  prefillFiltersAction,
  fetchDatasetCompleteAction,
  changePageAction,
  clearBatchAction,
  setSearchTermsAction,
  setTextFilterAction,
  setPublicViewModeAction,
  setArchiveViewModeAction,
} from "state-management/actions/datasets.actions";

import {
  selectHasPrefilledFilters,
  selectCurrentDataset,
  selectPagination,
  selectFullfacetParams,
  selectConditionsCountQuery,
  selectIsBatchNonEmpty,
} from "state-management/selectors/datasets.selectors";
import { distinctUntilChanged, filter, map, take } from "rxjs/operators";
import { MatDialog } from "@angular/material/dialog";
import { MatSidenav } from "@angular/material/sidenav";
import { combineLatest, Subscription } from "rxjs";
import {
  selectProfile,
  selectCurrentUser,
  selectColumns,
  selectIsLoggedIn,
  selectHasFetchedSettings,
} from "state-management/selectors/user.selectors";
import {
  PartialOutputDatasetDto,
  ReturnedUserDto,
} from "@scicatproject/scicat-sdk-ts-angular";
import { loadDefaultSettings } from "state-management/actions/user.actions";
import { AppConfigService } from "app-config.service";
import { IngestorCreationComponent } from "ingestor/ingestor-page/ingestor-creation.component";

@Component({
  selector: "dashboard",
  templateUrl: "dashboard.component.html",
  styleUrls: ["dashboard.component.scss"],
  standalone: false,
})
export class DashboardComponent implements OnInit, OnDestroy {
  private lastFacetFetchKey: string | null = null;
  private pagination$ = this.store.select(selectPagination);
  private readyToFetch$ = this.store
    .select(selectHasPrefilledFilters)
    .pipe(filter((has) => has));

  loggedIn$ = this.store.select(selectIsLoggedIn);
  selectColumns$ = this.store.select(selectColumns);
  selectHasFetchedSettings$ = this.store.select(selectHasFetchedSettings);

  public nonEmpty$ = this.store.select(selectIsBatchNonEmpty);

  subscriptions: Subscription[] = [];

  appConfig = this.appConfigService.getConfig();

  currentUser: ReturnedUserDto;
  userGroups: string[] = [];
  clearColumnSearch = false;

  @ViewChild(MatSidenav, { static: false }) sideNav!: MatSidenav;
  @ViewChild("ingestor") ingestor: IngestorCreationComponent;

  constructor(
    public appConfigService: AppConfigService,
    private actionsSubj: ActionsSubject,
    public dialog: MatDialog,
    private store: Store,
    private router: Router,
    private route: ActivatedRoute,
  ) {}

  private getLinkFilters(params: Params): Partial<DatasetFilters> {
    const filters: Partial<DatasetFilters> = JSON.parse(params.args || "{}");
    if (this.appConfig.advancedSearchEnabled === false) {
      return filters;
    }
    const shown = ["text", "skip", "limit", "sortField"];
    const { text } = JSON.parse(params.searchQuery || "{}");
    return Object.fromEntries(
      Object.entries({ ...filters, ...(text && { text }) }).filter(([key]) =>
        shown.includes(key),
      ),
    );
  }

  private getFacetFetchKey(): string {
    let loggedIn: boolean;
    let params: unknown;
    let countQuery: unknown;
    this.store
      .select(selectIsLoggedIn)
      .pipe(take(1))
      .subscribe((value) => (loggedIn = value));
    this.store
      .select(selectFullfacetParams)
      .pipe(take(1))
      .subscribe((value) => (params = value));
    this.store
      .select(selectConditionsCountQuery)
      .pipe(take(1))
      .subscribe((value) => (countQuery = value));
    return JSON.stringify([loggedIn, params, countQuery]);
  }

  onTextChange(term: string) {
    this.store.dispatch(setSearchTermsAction({ terms: term }));
    this.store.dispatch(setTextFilterAction({ text: term }));
  }

  onSearchAction() {
    this.store.dispatch(fetchDatasetsAction());
    this.store.dispatch(fetchFacetCountsAction());
  }

  onPageChange(event: { pageIndex: number; pageSize: number }) {
    this.store.dispatch(
      changePageAction({ page: event.pageIndex, limit: event.pageSize }),
    );
  }

  onRowClick(dataset: PartialOutputDatasetDto): void {
    const pid = encodeURIComponent(dataset.pid);
    this.router.navigateByUrl("/datasets/" + pid);
  }

  openDialog(): void {
    if (this.ingestor) {
      this.ingestor.onClickAddIngestion();
    }
  }

  ngOnInit() {
    const facetCountsTriggers: string[] = [
      fetchFacetCountsAction.type,
      setPublicViewModeAction.type,
      setArchiveViewModeAction.type,
    ];

    this.store.dispatch(prefillBatchAction());
    if (this.appConfig.advancedSearchEnabled === false) {
      this.store.dispatch(fetchMetadataKeysAction({}));
    }

    this.subscriptions.push(
      combineLatest([
        this.pagination$,
        this.readyToFetch$,
        this.loggedIn$,
        this.selectHasFetchedSettings$,
      ])
        .pipe(
          map(([pagination, , loggedIn, hasFetchedSettings]) => [
            pagination,
            loggedIn,
            hasFetchedSettings,
          ]),
          distinctUntilChanged(deepEqual),
        )
        .subscribe(async ([pagination, loggedIn, hasFetchedSettings]) => {
          if (!hasFetchedSettings) {
            return;
          }

          this.store.dispatch(fetchDatasetsAction());
          const facetFetchKey = this.getFacetFetchKey();
          if (facetFetchKey !== this.lastFacetFetchKey) {
            this.lastFacetFetchKey = facetFetchKey;
            this.store.dispatch(fetchFacetCountsAction());
          }
          this.router.navigate([this.router.url.split("?")[0]], {
            queryParams: { args: JSON.stringify(pagination) },
            queryParamsHandling: "merge",
          });
          if (!loggedIn) {
            this.store.dispatch(
              loadDefaultSettings({ config: this.appConfig }),
            );
          }
        }),
    );

    this.subscriptions.push(
      this.route.queryParams
        .pipe(
          take(1),
          map((params) => this.getLinkFilters(params)),
        )
        .subscribe((filters) =>
          this.store.dispatch(prefillFiltersAction({ values: filters })),
        ),
    );

    this.subscriptions.push(
      this.store.select(selectCurrentUser).subscribe((user) => {
        if (user) {
          this.currentUser = user;
        }
      }),
    );

    this.subscriptions.push(
      this.store.select(selectProfile).subscribe((profile) => {
        if (profile) {
          this.userGroups = profile.accessGroups;
        }
      }),
    );

    this.subscriptions.push(
      this.actionsSubj.subscribe((data) => {
        if (facetCountsTriggers.includes(data.type)) {
          this.lastFacetFetchKey = this.getFacetFetchKey();
        }
        if (data.type === fetchFacetCountsFailedAction.type) {
          this.lastFacetFetchKey = null;
        }
        if (data.type === fetchDatasetCompleteAction.type) {
          this.store
            .select(selectCurrentDataset)
            .subscribe((dataset) => {
              if (dataset) {
                const pid = encodeURIComponent(dataset.pid);
                this.router.navigateByUrl("/datasets/" + pid);
              }
            })
            .unsubscribe();
        }
      }),
    );

    this.subscriptions.push(
      this.router.events.subscribe((event) => {
        const currentUrl = this.router.url.split("?")[0];
        if (
          event instanceof NavigationStart &&
          event.url !== currentUrl + "/edit" &&
          !this.fullyDecodeURI(event.url).startsWith(
            this.fullyDecodeURI(currentUrl),
          )
        ) {
          localStorage.removeItem("editingPublishedDataDoi");
          localStorage.removeItem("editingDatasetList");
          this.store.dispatch(clearBatchAction());
        }
      }),
    );
  }

  isEncoded(uri: string | undefined): boolean {
    uri = uri || "";

    return uri !== decodeURIComponent(uri);
  }

  fullyDecodeURI(uri: string | undefined): string {
    while (this.isEncoded(uri)) {
      uri = decodeURIComponent(uri);
    }

    return uri;
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }
}

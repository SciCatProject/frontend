import { Component, OnInit, OnDestroy } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { ActionsSubject, Store } from "@ngrx/store";
import { ProposalClass } from "@scicatproject/scicat-sdk-ts-angular";
import { Subscription, BehaviorSubject, combineLatest } from "rxjs";
import { fetchInstrumentsAction } from "state-management/actions/instruments.actions";
import {
  fetchFacetCountsAction,
  fetchFacetCountsFailedAction,
  fetchProposalsAction,
  setInitialProposalsFiltersAction,
} from "state-management/actions/proposals.actions";

@Component({
  selector: "app-proposal-dashboard",
  templateUrl: "./proposal-dashboard.component.html",
  styleUrls: ["./proposal-dashboard.component.scss"],
  standalone: false,
})
export class ProposalDashboardComponent implements OnInit, OnDestroy {
  private lastSearchQuery: string | null = null;
  subscriptions: Subscription[] = [];
  dataSource$ = new BehaviorSubject<ProposalClass[]>([]);
  params$ = this.route.queryParams;
  defaultPageSize = 10;
  sideFilterCollapsed = false;

  constructor(
    private actionsSubj: ActionsSubject,
    private store: Store,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.store.dispatch(fetchInstrumentsAction({ skip: 0, limit: 1000 }));

    this.subscriptions.push(
      this.actionsSubj.subscribe((action) => {
        if (action.type === fetchFacetCountsFailedAction.type) {
          this.lastSearchQuery = null;
        }
      }),
    );

    this.subscriptions.push(
      combineLatest([this.params$]).subscribe(([queryParams]) => {
        const limit = queryParams.pageSize
          ? +queryParams.pageSize
          : this.defaultPageSize;
        const skip = queryParams.pageIndex ? +queryParams.pageIndex * limit : 0;
        const searchQuery = JSON.parse(queryParams.searchQuery || "{}");
        this.store.dispatch(
          setInitialProposalsFiltersAction({ fields: searchQuery }),
        );
        this.store.dispatch(
          fetchProposalsAction({
            limit,
            skip,
            search: searchQuery,
            sortColumn: queryParams.sortColumn,
            sortDirection: queryParams.sortDirection,
          }),
        );

        const searchQueryKey = JSON.stringify(searchQuery);
        if (searchQueryKey !== this.lastSearchQuery) {
          this.lastSearchQuery = searchQueryKey;
          this.store.dispatch(fetchFacetCountsAction());
        }
      }),
    );
  }

  onSideFilterCollapsedChange(collapsed: boolean) {
    this.sideFilterCollapsed = collapsed;
  }

  ngOnDestroy() {
    this.subscriptions.forEach((sub) => {
      sub.unsubscribe();
    });
  }
}

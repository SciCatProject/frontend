import { ProposalDashboardComponent } from "./proposal-dashboard.component";
import { ActivatedRoute } from "@angular/router";
import { ActionsSubject, Store } from "@ngrx/store";
import { BehaviorSubject, of } from "rxjs";
import { fetchFacetCountsFailedAction } from "state-management/actions/proposals.actions";

describe("ProposalDashboardComponent", () => {
  let component: ProposalDashboardComponent;
  let storeSpy: jasmine.SpyObj<Store<any>>;
  let actionsSubject: ActionsSubject;
  let activatedRouteStub: Partial<ActivatedRoute>;

  beforeEach(() => {
    storeSpy = jasmine.createSpyObj("Store", ["dispatch"]);
    actionsSubject = new ActionsSubject();
    activatedRouteStub = {
      queryParams: of({
        pageSize: "5",
        pageIndex: "2",
        searchQuery: '{"proposalId":"123"}',
        sortColumn: "proposalId",
        sortDirection: "asc",
      }),
    };

    component = new ProposalDashboardComponent(
      actionsSubject,
      storeSpy as Store<any>,
      activatedRouteStub as ActivatedRoute,
    );
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should dispatch fetchProposalsAction and fetchFacetCountsAction on ngOnInit", () => {
    component.ngOnInit();

    expect(storeSpy.dispatch).toHaveBeenCalledWith(
      jasmine.objectContaining({
        type: jasmine.stringMatching(/\[Proposal\] Fetch Proposals/),
      }),
    );

    expect(storeSpy.dispatch).toHaveBeenCalledWith(
      jasmine.objectContaining({
        type: jasmine.stringMatching(/\[Proposal\] Fetch Facet Counts/),
      }),
    );
  });

  it("should unsubscribe from all subscriptions on ngOnDestroy", () => {
    const sub1 = jasmine.createSpyObj("Subscription", ["unsubscribe"]);
    const sub2 = jasmine.createSpyObj("Subscription", ["unsubscribe"]);
    component.subscriptions = [sub1, sub2];

    component.ngOnDestroy();

    expect(sub1.unsubscribe).toHaveBeenCalled();
    expect(sub2.unsubscribe).toHaveBeenCalled();
  });

  it("should use defaultPageSize if pageSize is not provided", () => {
    activatedRouteStub.queryParams = of({
      pageIndex: "1",
      searchQuery: "{}",
      sortColumn: "proposalId",
      sortDirection: "desc",
    });
    component = new ProposalDashboardComponent(
      actionsSubject,
      storeSpy as Store<any>,
      activatedRouteStub as ActivatedRoute,
    );
    component.ngOnInit();

    expect(storeSpy.dispatch).toHaveBeenCalledWith(
      jasmine.objectContaining({
        limit: component.defaultPageSize,
      }),
    );
  });

  it("should parse searchQuery as JSON", () => {
    activatedRouteStub.queryParams = of({
      searchQuery: '{"email":"test@example.com"}',
    });
    component = new ProposalDashboardComponent(
      actionsSubject,
      storeSpy as Store<any>,
      activatedRouteStub as ActivatedRoute,
    );
    component.ngOnInit();

    expect(storeSpy.dispatch).toHaveBeenCalledWith(
      jasmine.objectContaining({
        search: { email: "test@example.com" },
      }),
    );
  });

  describe("facet counts", () => {
    const facetCountDispatches = () =>
      (storeSpy.dispatch as jasmine.Spy).calls
        .allArgs()
        .filter(([action]) =>
          /\[Proposal\] Fetch Facet Counts$/.test(action.type),
        );

    let params$: BehaviorSubject<any>;

    beforeEach(() => {
      params$ = new BehaviorSubject({
        pageIndex: "0",
        searchQuery: '{"text":"a"}',
      });
      activatedRouteStub.queryParams = params$;
      component = new ProposalDashboardComponent(
        actionsSubject,
        storeSpy as Store<any>,
        activatedRouteStub as ActivatedRoute,
      );
      component.ngOnInit();
    });

    it("should not refetch when only the page changes", () => {
      params$.next({ pageIndex: "1", searchQuery: '{"text":"a"}' });

      expect(facetCountDispatches().length).toBe(1);
    });

    it("should refetch when the search query changes", () => {
      params$.next({ pageIndex: "0", searchQuery: '{"text":"b"}' });

      expect(facetCountDispatches().length).toBe(2);
    });

    it("should retry on the next update after a failed fetch", () => {
      actionsSubject.next(fetchFacetCountsFailedAction());
      params$.next({ pageIndex: "1", searchQuery: '{"text":"a"}' });

      expect(facetCountDispatches().length).toBe(2);
    });
  });
});

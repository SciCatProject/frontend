import { Component, OnInit, OnDestroy } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { Router } from "@angular/router";
import { Store } from "@ngrx/store";
import { PublishedData } from "@scicatproject/scicat-sdk-ts-angular";
import { Subscription } from "rxjs";
import { pluck } from "rxjs/operators";

import { AppConfigService } from "app-config.service";
import {
  clearCurrentPublishedDataAction,
  fetchPublishedDataAction,
} from "state-management/actions/published-data.actions";
import { selectCurrentPublishedData } from "state-management/selectors/published-data.selectors";
import {
  selectCurrentUser,
  selectIsAdmin,
  selectIsLoading,
  selectIsLoggedIn,
  selectUserAccessGroups,
} from "state-management/selectors/user.selectors";
import { DetailsSectionConfig } from "shared/modules/configurable-details/configurable-details.models";
import {
  PublishedDataDetailsAdapter,
  PublishedDataEntity,
} from "../published-data-details.adapter";

/**
 * Host component for the customized published data details view. It owns the
 * published-data state (fetch by route id) and renders the record through
 * the shared configurable details engine (`configurable-details`) using the
 * `publishedDataDetailComponent` configuration and the published data
 * adapter.
 */
@Component({
  selector: "publisheddata-detail-dynamic",
  templateUrl: "./publisheddata-detail-dynamic.component.html",
  styleUrls: ["./publisheddata-detail-dynamic.component.scss"],
  standalone: false,
})
export class PublisheddataDetailDynamicComponent implements OnInit, OnDestroy {
  currentData$ = this.store.select(selectCurrentPublishedData);
  isLoggedIn$ = this.store.select(selectIsLoggedIn);
  isAdmin$ = this.store.select(selectIsAdmin);
  loading$ = this.store.select(selectIsLoading);
  user$ = this.store.select(selectCurrentUser);
  userGroups$ = this.store.select(selectUserAccessGroups);

  publishedData: PublishedDataEntity | undefined;
  subscriptions: Subscription[] = [];
  appConfig = this.appConfigService.getConfig();
  adapter: PublishedDataDetailsAdapter;
  doi = "";

  localization = "publishedData";
  tileRestrictedIconVisible: boolean;
  tileRestrictedIconGroups: string[];

  get sections(): DetailsSectionConfig[] {
    return this.appConfig.publishedDataDetailComponent?.customization || [];
  }

  constructor(
    private appConfigService: AppConfigService,
    private route: ActivatedRoute,
    private router: Router,
    private store: Store,
  ) {
    this.tileRestrictedIconVisible =
      this.appConfig.publishedDataDetailComponent?.tileRestrictedIconVisible ??
      false;
    this.tileRestrictedIconGroups =
      this.appConfig.publishedDataDetailComponent?.tileRestrictedIconGroups ??
      [];
    this.adapter = new PublishedDataDetailsAdapter(
      this.store,
      this.router,
      this.appConfigService,
    );
  }

  ngOnInit() {
    this.subscriptions.push(
      this.route.params.pipe(pluck("id")).subscribe((id: string) => {
        this.doi = id;
        this.store.dispatch(clearCurrentPublishedDataAction());
        this.store.dispatch(fetchPublishedDataAction({ id }));
      }),
    );

    this.subscriptions.push(
      this.currentData$.subscribe((data) => {
        this.publishedData = data as PublishedDataEntity;
      }),
    );
  }

  ngOnDestroy() {
    this.store.dispatch(clearCurrentPublishedDataAction());
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }
}

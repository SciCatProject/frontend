import { Component, OnInit, OnDestroy } from "@angular/core";
import {
  PublishedData,
  ReturnedUserDto,
} from "@scicatproject/scicat-sdk-ts-angular";
import { Store } from "@ngrx/store";
import { ActivatedRoute, Router } from "@angular/router";
import {
  amendPublishedDataAction,
  publishPublishedDataAction,
  registerPublishedDataAction,
  clearCurrentPublishedDataAction,
  deletePublishedDataAction,
  fetchPublishedDataAction,
  fetchRelatedDatasetsAndAddToBatchAction,
} from "state-management/actions/published-data.actions";
import { Subscription, combineLatest } from "rxjs";
import { ClipboardService } from "shared/services/clipboard.service";
import { pluck } from "rxjs/operators";
import { selectCurrentPublishedData } from "state-management/selectors/published-data.selectors";
import { AppConfigService } from "app-config.service";
import {
  selectCurrentUser,
  selectIsAdmin,
  selectIsLoading,
  selectIsLoggedIn,
} from "state-management/selectors/user.selectors";
import {
  ActionItems,
  ActionButtonStyle,
} from "shared/modules/configurable-actions/configurable-action.interfaces";

@Component({
  selector: "publisheddata-details",
  templateUrl: "./publisheddata-details.component.html",
  styleUrls: ["./publisheddata-details.component.scss"],
  standalone: false,
})
export class PublisheddataDetailsComponent implements OnInit, OnDestroy {
  currentData$ = this.store.select(selectCurrentPublishedData);
  isAdmin$ = this.store.select(selectIsAdmin);
  isLoggedIn$ = this.store.select(selectIsLoggedIn);
  publishedData: (PublishedData & { metadata?: any }) | undefined;
  subscriptions: Subscription[] = [];
  loading$ = this.store.select(selectIsLoading);
  appConfig = this.appConfigService.getConfig();
  show = false;
  user: ReturnedUserDto | undefined;
  landingPageUrl = "";
  doi = "";

  actionItems: ActionItems = {
    datasets: [],
    publisheddata: [],
  };
  actionButtonsStyle: ActionButtonStyle = { raised: true, color: "accent" };

  constructor(
    private appConfigService: AppConfigService,
    private route: ActivatedRoute,
    private router: Router,
    private store: Store,
    private clipboardService: ClipboardService,
  ) {}

  ngOnInit() {
    this.subscriptions.push(
      this.route.params.pipe(pluck("id")).subscribe((id: string) => {
        this.doi = id;
        this.store.dispatch(clearCurrentPublishedDataAction());
        this.store.dispatch(fetchPublishedDataAction({ id }));
      }),
    );

    this.subscriptions.push(
      combineLatest([
        this.store.select(selectCurrentUser),
        this.currentData$,
      ]).subscribe(([user, data]) => {
        this.user = user;
        if (data) {
          this.publishedData = data;
          this.actionItems = {
            datasets: [],
            publisheddata: [data],
            encodedDoi: encodeURIComponent(data.doi),
            user,
          };

          if (this.appConfig.landingPage) {
            this.landingPageUrl =
              this.appConfig.landingPage + encodeURIComponent(data.doi);
          }
        } else {
          this.publishedData = undefined;
          this.actionItems = { datasets: [], publisheddata: [], user };
          this.landingPageUrl = "";
        }
      }),
    );
  }

  ngOnDestroy() {
    this.store.dispatch(clearCurrentPublishedDataAction());
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }

  onActionFinished(event: { success: boolean }) {
    if (event.success) {
      this.store.dispatch(fetchPublishedDataAction({ id: this.doi }));
    }
  }

  onPublishClick(doi: string) {
    this.store.dispatch(publishPublishedDataAction({ doi }));
  }

  onRegisterClick(doi: string) {
    if (
      confirm(
        "Are you sure you want to register this published data? Keep in mind that no further changes can be made after this action.",
      )
    ) {
      this.store.dispatch(registerPublishedDataAction({ doi }));
    }
  }

  onAmendClick(doi: string) {
    this.store.dispatch(amendPublishedDataAction({ doi }));
  }

  onDeleteClick(doi: string) {
    if (confirm("Are you sure you want to delete this published data?")) {
      this.store.dispatch(deletePublishedDataAction({ doi }));
    }
  }

  onEditClick() {
    const id = encodeURIComponent(this.doi);
    this.router.navigateByUrl("/publishedDatasets/" + id + "/edit");
  }

  onEditDatasetList() {
    this.store.dispatch(
      fetchRelatedDatasetsAndAddToBatchAction({
        datasetPids: this.publishedData.datasetPids,
        publishedDataDoi: this.publishedData.doi,
      }),
    );
  }

  onCopyClick(doi: string): void {
    this.clipboardService.copyToClipboard(doi, "copied to your clipboard.");
  }

  isUrl(dataDescription: string): boolean {
    return dataDescription.includes("http");
  }
}

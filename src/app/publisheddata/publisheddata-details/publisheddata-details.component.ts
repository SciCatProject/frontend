import { Component, OnInit, OnDestroy } from "@angular/core";
import { PublishedData } from "@scicatproject/scicat-sdk-ts-angular";
import { Store } from "@ngrx/store";
import { MatDialog } from "@angular/material/dialog";
import { ActivatedRoute, Router } from "@angular/router";
import {
  amendPublishedDataAction,
  deletePublishedDataAction,
  fetchPublishedDataAction,
  fetchPublishedDataConfigAction,
  fetchRelatedDatasetsAndAddToBatchAction,
  publishPublishedDataAction,
  registerPublishedDataAction,
} from "state-management/actions/published-data.actions";
import { combineLatest, Subscription } from "rxjs";
import { ClipboardService } from "shared/services/clipboard.service";
import { filter, pluck, take } from "rxjs/operators";
import {
  selectCurrentPublishedData,
  selectPublishedDataConfig,
} from "state-management/selectors/published-data.selectors";
import type { ErrorObject, ValidateFunction } from "ajv";
import { cloneDeep, isEmpty } from "lodash-es";
import { AjvService } from "shared/services/ajv.service";
import { getReadiness } from "shared/modules/published-data-form/published-data-form.utils";
import { AppConfigService } from "app-config.service";
import { PublisheddataEditComponent } from "publisheddata/publisheddata-edit/publisheddata-edit.component";
import { PUBLISHED_DATA_DIALOG_CONFIG } from "shared/modules/published-data-form/published-data-dialog.config";
import {
  selectIsAdmin,
  selectIsLoggedIn,
} from "state-management/selectors/user.selectors";

@Component({
  selector: "publisheddata-details",
  templateUrl: "./publisheddata-details.component.html",
  styleUrls: ["./publisheddata-details.component.scss"],
  standalone: false,
})
export class PublisheddataDetailsComponent implements OnInit, OnDestroy {
  // set by the ":id/edit" route so old edit links still open the form
  private openEditOnLoad = false;
  // compiled once per schema object, compiling is the slow part
  private validatorFor: object | undefined;
  private validator: ValidateFunction | undefined;

  currentData$ = this.store.select(selectCurrentPublishedData);
  publishedDataConfig$ = this.store.select(selectPublishedDataConfig);
  // labels of what is still needed before a private record can be published
  missingForPublish: string[] | null = null;
  isAdmin$ = this.store.select(selectIsAdmin);
  publishedData: PublishedData & { metadata?: any };
  subscriptions: Subscription[] = [];
  isLoggedIn$ = this.store.select(selectIsLoggedIn);
  appConfig = this.appConfigService.getConfig();
  show = false;
  landingPageUrl = "";
  doi = "";

  constructor(
    private appConfigService: AppConfigService,
    private route: ActivatedRoute,
    private router: Router,
    private store: Store,
    private clipboardService: ClipboardService,
    private dialog: MatDialog,
    private ajvService: AjvService,
  ) {}

  private getMissingForPublish(
    data: PublishedData & { metadata?: any },
    metadataSchema: object | undefined,
  ): string[] | null {
    if (data.status !== "private") {
      return null;
    }

    const schema = isEmpty(metadataSchema)
      ? undefined
      : this.ajvService.cleanupSchema(metadataSchema);
    // validation fills in defaults, so it must not touch the stored record
    const metadata = cloneDeep(data.metadata ?? {});
    let errors: ErrorObject[] = [];

    if (schema) {
      try {
        if (this.validatorFor !== metadataSchema) {
          this.validator = this.ajvService.getAjv().compile(schema);
          this.validatorFor = metadataSchema;
        }
        this.validator(metadata);
        errors = this.validator.errors ?? [];
      } catch (error) {
        // a schema the browser cannot check must not break the page
        console.error("Could not check publish readiness", error);
        return null;
      }
    }

    return getReadiness({
      title: data.title,
      abstract: data.abstract,
      schema,
      metadata,
      errors,
    })
      .filter((item) => !item.done)
      .map((item) => item.label);
  }

  ngOnInit() {
    this.openEditOnLoad = !!this.route.snapshot?.data?.["edit"];

    // the schema is only needed by people who can publish
    this.subscriptions.push(
      this.isLoggedIn$
        .pipe(filter(Boolean), take(1))
        .subscribe(() => this.store.dispatch(fetchPublishedDataConfigAction())),
    );

    this.subscriptions.push(
      combineLatest([
        this.currentData$,
        this.publishedDataConfig$,
        this.isLoggedIn$,
      ]).subscribe(([data, config, isLoggedIn]) => {
        this.missingForPublish =
          data && isLoggedIn
            ? this.getMissingForPublish(data, config?.metadataSchema)
            : null;
      }),
    );

    this.subscriptions.push(
      this.route.params.pipe(pluck("id")).subscribe((id: string) => {
        this.doi = id;
        this.store.dispatch(fetchPublishedDataAction({ id }));
      }),
    );

    this.subscriptions.push(
      this.currentData$.subscribe((data) => {
        if (data) {
          this.publishedData = data;

          if (this.appConfig.landingPage) {
            this.landingPageUrl =
              this.appConfig.landingPage + encodeURIComponent(data.doi);
          }

          if (this.openEditOnLoad && data.doi === this.doi) {
            this.openEditOnLoad = false;
            this.onEditClick();
          }
        }
      }),
    );
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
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

  onPublishClick(doi: string) {
    this.store.dispatch(publishPublishedDataAction({ doi }));
  }

  onEditClick() {
    const dialogRef = this.dialog.open(
      PublisheddataEditComponent,
      PUBLISHED_DATA_DIALOG_CONFIG,
    );

    dialogRef.afterClosed().subscribe(() => {
      // show what was saved in the dialog
      this.store.dispatch(fetchPublishedDataAction({ id: this.doi }));

      if (this.route.snapshot?.data?.["edit"]) {
        this.router.navigateByUrl(
          "/publishedDatasets/" + encodeURIComponent(this.doi),
          { replaceUrl: true },
        );
      }
    });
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

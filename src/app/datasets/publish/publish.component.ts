import { Component, OnDestroy, OnInit } from "@angular/core";

import { ActionsSubject, Store } from "@ngrx/store";
import { first, tap } from "rxjs/operators";

import { prefillBatchAction } from "state-management/actions/datasets.actions";
import {
  createPublishedDataAction,
  createPublishedDataCompleteAction,
  fetchPublishedDataConfigAction,
  resyncPublishedDataAction,
  savePublishedDataAction,
  savePublishedDataCompleteAction,
  updatePublishedDataAction,
} from "state-management/actions/published-data.actions";
import { selectDatasetsInBatch } from "state-management/selectors/datasets.selectors";

import { MatDialogRef } from "@angular/material/dialog";
import { Router } from "@angular/router";
import {
  CreatePublishedDataV4Dto,
  PublishedData,
  PublishedDataV4Service,
} from "@scicatproject/scicat-sdk-ts-angular";
import { AppConfigService } from "app-config.service";
import { EditableComponent } from "app-routing/pending-changes.guard";
import { isEmpty } from "lodash-es";
import { fromEvent, Subscription } from "rxjs";
import { selectPublishedDataConfig } from "state-management/selectors/published-data.selectors";
import { AjvService } from "shared/services/ajv.service";

@Component({
  selector: "publish",
  templateUrl: "./publish.component.html",
  styleUrls: ["./publish.component.scss"],
  standalone: false,
})
export class PublishComponent implements OnInit, OnDestroy, EditableComponent {
  private _hasUnsavedChanges = false;
  private datasets$ = this.store.select(selectDatasetsInBatch);
  private publishedDataConfig$ = this.store.select(selectPublishedDataConfig);
  private countSubscription: Subscription;
  private publishedDataConfigSubscription: Subscription;
  private beforeUnloadSubscription: Subscription;

  appConfig = this.appConfigService.getConfig();
  schema: any = {};
  uiSchema: any = {};
  metadata: any = {};
  public datasetCount: number;
  today: number = Date.now();
  public metadataFormErrors = [];
  savedPublishedDataDoi: string | null = null;
  initialMetadata = JSON.stringify({});

  public form = {
    title: undefined,
    abstract: undefined,
    datasetPids: [],
  };

  public formData = null;
  actionSubjectSubscription: Subscription;

  constructor(
    private appConfigService: AppConfigService,
    private store: Store,
    private publishedDataApi: PublishedDataV4Service,
    private actionsSubj: ActionsSubject,
    private router: Router,
    protected ajvService: AjvService,
    private dialogRef: MatDialogRef<PublishComponent>,
  ) {}

  public formIsValid() {
    if (!Object.values(this.form).includes(undefined)) {
      return this.form.title.length > 0 && this.form.abstract.length > 0;
    } else {
      return false;
    }
  }

  public metadataIsValid() {
    return this.metadataFormErrors.length === 0;
  }

  onErrors(errors) {
    this.metadataFormErrors = errors;
  }

  onMetadataChange(data: any) {
    this.metadata = data;

    if (JSON.stringify(data) !== this.initialMetadata) {
      this._hasUnsavedChanges = true;
    }
  }

  onFormFieldChange() {
    this._hasUnsavedChanges = true;
  }

  onTitleChange(title: string) {
    this.form.title = title;
    this.onFormFieldChange();
  }

  onAbstractChange(abstract: string) {
    this.form.abstract = abstract;
    this.onFormFieldChange();
  }

  ngOnInit() {
    this.store.dispatch(prefillBatchAction());
    this.store.dispatch(fetchPublishedDataConfigAction());

    this.datasets$
      .pipe(
        first(),
        tap((datasets) => {
          if (datasets) {
            this.form.datasetPids = datasets.map((dataset) => dataset.pid);
          }
        }),
      )
      .subscribe();

    this.publishedDataConfigSubscription = this.publishedDataConfig$.subscribe(
      (publishedDataConfig) => {
        if (!isEmpty(publishedDataConfig)) {
          this.schema = this.ajvService.cleanupSchema(
            publishedDataConfig.metadataSchema,
          );
          this.uiSchema = publishedDataConfig.uiSchema;
        }
      },
    );

    this.countSubscription = this.datasets$.subscribe((datasets) => {
      if (datasets) {
        this.datasetCount = datasets.length;
      }
    });

    this.publishedDataApi
      .publishedDataV4ControllerFormPopulateV4(this.form.datasetPids)
      .subscribe((result) => {
        this.form.abstract = result.abstract;
        this.form.title = result.title;
        this.metadata = result.metadata;
      });

    this.actionSubjectSubscription = this.actionsSubj.subscribe((data) => {
      if (data.type === createPublishedDataCompleteAction.type) {
        const { publishedData } = data as {
          type: string;
          publishedData: PublishedData;
        };

        const doi = encodeURIComponent(publishedData.doi);
        this.dialogRef.close();
        this.router.navigateByUrl("/publishedDatasets/" + doi);
      }

      if (data.type === savePublishedDataCompleteAction.type) {
        const { publishedData } = data as {
          type: string;
          publishedData: PublishedData;
        };

        this.savedPublishedDataDoi = publishedData.doi;
      }
    });

    // Prevent user from reloading page if there are unsave changes
    this.beforeUnloadSubscription = fromEvent(window, "beforeunload").subscribe(
      (event) => {
        if (this.hasUnsavedChanges()) {
          event.preventDefault();
        }
      },
    );
  }

  ngOnDestroy() {
    this.actionSubjectSubscription.unsubscribe();
    this.countSubscription.unsubscribe();
    this.publishedDataConfigSubscription.unsubscribe();
    this.beforeUnloadSubscription.unsubscribe();
  }

  getPublishedDataForCreation() {
    const { title, abstract, datasetPids } = this.form;
    const metadata = {
      ...this.metadata,
      landingPage: this.appConfig.landingPage,
    };
    return {
      title: title,
      abstract: abstract,
      datasetPids: datasetPids,
      metadata: metadata,
    } as CreatePublishedDataV4Dto;
  }

  public onSaveAndContinue() {
    const publishedData = this.getPublishedDataForCreation();

    this._hasUnsavedChanges = false;

    if (this.savedPublishedDataDoi) {
      this.store.dispatch(
        resyncPublishedDataAction({
          doi: this.savedPublishedDataDoi,
          data: publishedData,
          redirect: true,
        }),
      );
    } else {
      this.store.dispatch(createPublishedDataAction({ data: publishedData }));
    }
  }

  public onSaveChanges() {
    const publishedData = this.getPublishedDataForCreation();

    if (this.savedPublishedDataDoi) {
      this.store.dispatch(
        updatePublishedDataAction({
          doi: this.savedPublishedDataDoi,
          data: publishedData,
        }),
      );
    } else {
      this.store.dispatch(savePublishedDataAction({ data: publishedData }));
    }

    this._hasUnsavedChanges = false;
  }

  public onCancel() {
    if (
      this.hasUnsavedChanges() &&
      !confirm(
        "You have unsaved changes. Press Cancel to go back and save these changes, or OK to leave without saving.",
      )
    ) {
      return;
    }

    this.dialogRef.close();
  }

  hasUnsavedChanges() {
    return this._hasUnsavedChanges;
  }
}

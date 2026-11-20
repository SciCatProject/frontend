import { COMMA, ENTER } from "@angular/cdk/keycodes";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { MatDialogRef } from "@angular/material/dialog";
import { ActionsSubject, Store } from "@ngrx/store";
import {
  Attachment,
  PublishedData,
} from "@scicatproject/scicat-sdk-ts-angular";
import { AppConfigService } from "app-config.service";
import { EditableComponent } from "app-routing/pending-changes.guard";
import { isEmpty } from "lodash-es";
import { fromEvent, Observable, Subscription } from "rxjs";
import { filter, tap } from "rxjs/operators";
import {
  fetchPublishedDataConfigAction,
  resyncPublishedDataAction,
  resyncPublishedDataCompleteAction,
} from "state-management/actions/published-data.actions";
import {
  selectCurrentPublishedData,
  selectPublishedDataConfig,
} from "state-management/selectors/published-data.selectors";
import { AjvService } from "shared/services/ajv.service";

@Component({
  selector: "publisheddata-edit",
  templateUrl: "./publisheddata-edit.component.html",
  styleUrls: ["./publisheddata-edit.component.scss"],
  standalone: false,
})
export class PublisheddataEditComponent
  implements OnInit, OnDestroy, EditableComponent
{
  private _hasUnsavedChanges = false;
  private publishedDataConfig$ = this.store.select(selectPublishedDataConfig);
  schema: any = {};
  uiSchema: any = {};
  metadataData: any = {};
  public metadataFormErrors = [];
  actionsSubscription = new Subscription();
  publishedData$: Observable<PublishedData> = new Observable();
  attachments: Attachment[] = [];

  form: FormGroup = this.formBuilder.group({
    doi: [""],
    title: ["", Validators.required],
    abstract: ["", Validators.required],
    datasetPids: [[""], Validators.minLength(1)],
  });

  public separatorKeysCodes: number[] = [ENTER, COMMA];
  publishedDataConfigSubscription: Subscription;
  beforeUnloadSubscription: Subscription;
  formValueChangesSubscription: Subscription;
  initialMetadata: string;
  appConfig = this.appConfigService.getConfig();

  constructor(
    private formBuilder: FormBuilder,
    private store: Store,
    private actionsSubj: ActionsSubject,
    private appConfigService: AppConfigService,
    protected ajvService: AjvService,
    private dialogRef: MatDialogRef<PublisheddataEditComponent>,
  ) {}

  public onPublishedDataUpdate(shouldRedirect = false) {
    if (this.form.valid) {
      const { doi, ...rest } = this.form.value;
      const metadata = {
        ...this.metadataData,
        landingPage: this.appConfig.landingPage,
      };

      if (doi) {
        this.store.dispatch(
          resyncPublishedDataAction({
            doi,
            data: { ...rest, metadata },
            redirect: shouldRedirect,
          }),
        );
      }

      this._hasUnsavedChanges = false;
    }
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

  public metadataDataIsValid() {
    return this.metadataFormErrors.length === 0;
  }

  onErrors(errors) {
    this.metadataFormErrors = errors;
  }

  onFieldChange(field: "title" | "abstract", value: string) {
    const control = this.form.get(field)!;
    control.markAsDirty();
    control.setValue(value);
  }

  onMetadataChange(data: any) {
    this.metadataData = data;
    if (JSON.stringify(data) !== this.initialMetadata) {
      this._hasUnsavedChanges = true;
    }
  }

  hasUnsavedChanges() {
    return this._hasUnsavedChanges;
  }

  ngOnInit() {
    this.store.dispatch(fetchPublishedDataConfigAction());

    // "Save and continue" closes the dialog once the record is saved
    this.actionsSubscription = this.actionsSubj
      .pipe(
        filter(
          (action) =>
            action.type === resyncPublishedDataCompleteAction.type &&
            (action as { type: string; redirect?: boolean }).redirect,
        ),
      )
      .subscribe(() => this.dialogRef.close(true));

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

    this.publishedData$ = this.store.select(selectCurrentPublishedData).pipe(
      tap((publishedData) => {
        this.form.patchValue(publishedData);
        this.initialMetadata = JSON.stringify(this.form.value);

        if (publishedData?.metadata) {
          this.initialMetadata = JSON.stringify(publishedData.metadata);
          this.metadataData = publishedData.metadata;
        }
      }),
    );

    // Prevent user from reloading page if there are unsave changes
    this.beforeUnloadSubscription = fromEvent(window, "beforeunload").subscribe(
      (event) => {
        if (this.hasUnsavedChanges()) {
          event.preventDefault();
        }
      },
    );

    this.formValueChangesSubscription = this.form.valueChanges.subscribe(() => {
      if (this.form.dirty) {
        this._hasUnsavedChanges = true;
      }
    });
  }

  ngOnDestroy() {
    this.actionsSubscription.unsubscribe();
    this.publishedDataConfigSubscription.unsubscribe();
    this.beforeUnloadSubscription.unsubscribe();
    this.formValueChangesSubscription.unsubscribe();
  }
}

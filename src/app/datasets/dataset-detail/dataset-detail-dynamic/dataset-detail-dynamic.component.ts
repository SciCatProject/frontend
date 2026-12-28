import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectionStrategy,
} from "@angular/core";

import { MatDialog } from "@angular/material/dialog";
import { Store } from "@ngrx/store";
import { Subscription, Observable } from "rxjs";
import { filter } from "rxjs/operators";

import {
  selectCurrentAttachments,
  selectCurrentDataset,
  selectCurrentDatasetWithoutFileInfo,
} from "state-management/selectors/datasets.selectors";
import {
  selectCurrentUser,
  selectIsLoading,
  selectUserAccessGroups,
} from "state-management/selectors/user.selectors";

import { AppConfigService } from "app-config.service";

import { FormBuilder, FormGroup } from "@angular/forms";

import { AttachmentService } from "shared/services/attachment.service";
import { ReturnedUserDto } from "@scicatproject/scicat-sdk-ts-angular";
import { ActivatedRoute, Router } from "@angular/router";
import { MatSnackBar } from "@angular/material/snack-bar";
import {
  ActionItemDataset,
  ActionItems,
} from "shared/modules/configurable-actions/configurable-action.interfaces";
import { CurrentDataset } from "state-management/state/datasets.store";
import { DetailsSectionConfig } from "shared/modules/configurable-details/configurable-details.models";
import { DatasetDetailsAdapter } from "./dataset-details.adapter";

/**
 * Host component for the customized dataset details view. It owns the
 * dataset-specific state and renders the sections through the shared
 * configurable details engine (`configurable-details`), providing the
 * dataset adapter and the templates for dataset-specific section types
 * (statusBanner, attachments, datasetJsonView).
 * @export
 * @class DatasetDetailDynamicComponent
 */
@Component({
  selector: "dataset-detail-dynamic",
  templateUrl: "./dataset-detail-dynamic.component.html",
  styleUrls: ["./dataset-detail-dynamic.component.scss"],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetDetailDynamicComponent implements OnInit, OnDestroy {
  private subscriptions: Subscription[] = [];

  form: FormGroup;

  appConfig = this.appConfigService.getConfig();

  localization = "dataset";
  tileRestrictedIconVisible: boolean;
  tileRestrictedIconGroups: string[];

  adapter: DatasetDetailsAdapter;

  dataset$ = this.store.select(selectCurrentDataset);
  datasetWithout$ = this.store.select(selectCurrentDatasetWithoutFileInfo);
  attachments$ = this.store.select(selectCurrentAttachments);
  loading$ = this.store.select(selectIsLoading);
  userGroups$ = this.store.select(selectUserAccessGroups);
  user$!: Observable<ReturnedUserDto | undefined>;

  showJsonMetadata = false;

  dataset: CurrentDataset | undefined;

  actionItems: ActionItems = {
    datasets: [],
    instruments: [],
  };

  get sections(): DetailsSectionConfig[] {
    return this.appConfig.datasetDetailComponent?.customization || [];
  }

  constructor(
    public appConfigService: AppConfigService,
    public dialog: MatDialog,
    private attachmentService: AttachmentService,
    private store: Store,
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar,
  ) {
    this.tileRestrictedIconVisible =
      this.appConfig.datasetDetailComponent?.tileRestrictedIconVisible ?? false;
    this.tileRestrictedIconGroups =
      this.appConfig.datasetDetailComponent?.tileRestrictedIconGroups ?? [];
    this.adapter = new DatasetDetailsAdapter(
      this.router,
      this.snackBar,
      this.appConfigService,
    );
  }

  ngOnInit() {
    this.form = this.fb.group({});

    this.user$ = this.store.select(selectCurrentUser);

    this.subscriptions.push(
      this.dataset$.pipe(filter(Boolean)).subscribe((dataset) => {
        this.dataset = dataset;
        this.actionItems.datasets = <ActionItemDataset[]>[dataset];
        this.actionItems.instruments = dataset.instruments ?? [];
      }),
    );
  }

  navigateToAttachmentsTab() {
    this.router.navigate(["attachments"], {
      relativeTo: this.route,
    });
  }

  base64MimeType(encoded: string): string {
    return this.attachmentService.base64MimeType(encoded);
  }

  getImageUrl(encoded: string) {
    return this.attachmentService.getImageUrl(encoded);
  }

  openAttachment(encoded: string) {
    this.attachmentService.openAttachment(encoded);
  }

  getThumbnailSize(value: string): string {
    return value ? `thumbnail-image--${value}` : "";
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }
}

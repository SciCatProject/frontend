import { Component, OnInit, OnDestroy } from "@angular/core";
import { ENTER, COMMA, SPACE } from "@angular/cdk/keycodes";
import { MatChipInputEvent } from "@angular/material/chips";

import { MatDialog } from "@angular/material/dialog";
import { DialogComponent } from "shared/modules/dialog/dialog.component";
import { combineLatest, Observable, Subscription } from "rxjs";
import { Store } from "@ngrx/store";

import {
  selectCurrentAttachments,
  selectCurrentDataset,
  selectCurrentDatasetWithoutFileInfo,
} from "state-management/selectors/datasets.selectors";
import {
  selectCurrentUser,
  selectIsAdmin,
  selectIsLoading,
  selectProfile,
} from "state-management/selectors/user.selectors";
import { map } from "rxjs/operators";
import {
  addDatasetFilterAction,
  clearFacetsAction,
  setScientificConditionsAction,
  updatePropertyAction,
} from "state-management/actions/datasets.actions";
import { ConditionConfig } from "state-management/state/user.store";
import { toActiveConditions } from "shared/modules/advanced-search/advanced-search.utils";
import { Router } from "@angular/router";
import { MatSlideToggleChange } from "@angular/material/slide-toggle";
import { AppConfigService } from "app-config.service";
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
} from "@angular/forms";
import {
  Instrument,
  ProposalClass,
  ReturnedUserDto,
  OutputSampleDto,
} from "@scicatproject/scicat-sdk-ts-angular";
import { AttachmentService } from "shared/services/attachment.service";
import { ClipboardService } from "shared/services/clipboard.service";
import { AdvancedSearchService } from "shared/modules/advanced-search/advanced-search.service";
import { CurrentDataset } from "state-management/state/datasets.store";
import { selectCurrentDatasetInstruments } from "state-management/selectors/instruments.selectors";
import { selectCurrentDatasetProposals } from "state-management/selectors/proposals.selectors";
import { selectCurrentDatasetSamples } from "state-management/selectors/samples.selectors";

/**
 * Component to show details for a data set, using the
 * form component
 * @export
 * @class DatasetDetailComponent
 */
@Component({
  selector: "dataset-detail",
  templateUrl: "./dataset-detail.component.html",
  styleUrls: ["./dataset-detail.component.scss"],
  standalone: false,
})
export class DatasetDetailComponent implements OnInit, OnDestroy {
  private subscriptions: Subscription[] = [];

  form: FormGroup;
  userProfile$ = this.store.select(selectProfile);
  isAdmin$ = this.store.select(selectIsAdmin);
  accessGroups$: Observable<string[]> = this.userProfile$.pipe(
    map((profile) => (profile ? profile.accessGroups : [])),
  );

  appConfig = this.appConfigService.getConfig();

  localization = "dataset";
  dataset: CurrentDataset | undefined;
  datasetWithout$ = this.store.select(selectCurrentDatasetWithoutFileInfo);
  attachments$ = this.store.select(selectCurrentAttachments);
  loading$ = this.store.select(selectIsLoading);
  instruments: Instrument[];
  proposals: ProposalClass[];
  samples: OutputSampleDto[];
  user: ReturnedUserDto | undefined;
  editingAllowed = false;
  editEnabled = false;
  show = false;
  readonly separatorKeyCodes: number[] = [ENTER, COMMA, SPACE];

  constructor(
    public appConfigService: AppConfigService,
    public dialog: MatDialog,
    private attachmentService: AttachmentService,
    private store: Store,
    private router: Router,
    private fb: FormBuilder,
    private clipboardService: ClipboardService,
    private advancedSearchService: AdvancedSearchService,
  ) {}

  ngOnInit() {
    this.form = this.fb.group({
      datasetName: new FormControl("", [Validators.required]),
      description: new FormControl("", [Validators.required]),
      keywords: this.fb.array([]),
    });

    this.subscriptions.push(
      this.store.select(selectCurrentDataset).subscribe((dataset) => {
        this.dataset = dataset;
        if (this.dataset) {
          combineLatest([this.accessGroups$, this.isAdmin$]).subscribe(
            ([groups, isAdmin]) => {
              this.editingAllowed =
                (this.appConfig.editDatasetEnabled &&
                  groups.indexOf(this.dataset.ownerGroup) !== -1) ||
                isAdmin;
            },
          );
        }
      }),
    );

    this.subscriptions.push(
      this.store
        .select(selectCurrentDatasetInstruments)
        .subscribe((instruments) => {
          this.instruments = instruments;
        }),
    );

    this.subscriptions.push(
      this.store
        .select(selectCurrentDatasetProposals)
        .subscribe((proposals) => {
          this.proposals = proposals;
        }),
    );

    this.subscriptions.push(
      this.store.select(selectCurrentDatasetSamples).subscribe((samples) => {
        this.samples = samples;
      }),
    );

    this.subscriptions.push(
      this.store.select(selectCurrentUser).subscribe((user) => {
        if (user) {
          this.user = user;
        }
      }),
    );
  }

  onEditModeEnable() {
    this.form = this.fb.group({
      datasetName: this.dataset.datasetName || "",
      description: this.dataset.description || "",
      keywords: this.fb.array(this.dataset.keywords || []),
    });
    this.editEnabled = true;
  }

  onClickKeyword(keyword: string) {
    this.store.dispatch(clearFacetsAction());
    if (this.appConfig.advancedSearchEnabled !== false) {
      // the advanced search has no side panel, the keyword becomes its only filter and a chip
      const configs: ConditionConfig[] = [
        {
          condition: {
            lhs: "keywords",
            relation: "IN",
            rhs: [keyword],
            unit: "",
            source: "dataset",
          },
        },
      ];
      this.advancedSearchService.save("dataset", configs);
      this.store.dispatch(
        setScientificConditionsAction({
          conditions: toActiveConditions(configs),
        }),
      );
    } else {
      // the old condition filter keeps its conditions, as it always did
      this.store.dispatch(
        addDatasetFilterAction({
          filterType: "multiSelect",
          key: "keywords",
          value: keyword,
        }),
      );
    }
    this.router.navigateByUrl("/datasets");
  }

  get keywords(): FormArray {
    return this.form.controls.keywords as FormArray;
  }

  onAddKeyword(event: MatChipInputEvent): void {
    const input = event.chipInput.inputElement;
    const value = event.value;

    if ((value || "").trim() && this.dataset) {
      const keyword = value.trim();
      if (this.keywords.value.indexOf(keyword) === -1) {
        this.keywords.push(this.fb.control(keyword));

        // Reset the input value
        if (input) {
          input.value = "";
        }
      }
    }
  }

  onRemoveKeyword(keyword: string): void {
    const index = this.keywords.value.indexOf(keyword);
    if (index >= 0) {
      this.keywords.removeAt(index);
    }
  }

  onSaveGeneralInformationChanges() {
    const pid = this.dataset.pid;

    if (pid) {
      const property = {
        datasetName: this.form.value.datasetName,
        description: this.form.value.description,
        keywords: this.keywords.value,
      };

      this.store.dispatch(updatePropertyAction({ pid, property }));
    }

    this.editEnabled = false;
  }

  onRemoveShare(share: string): void {
    const dialogRef = this.dialog.open(DialogComponent, {
      width: "auto",
      data: {
        title: `Really remove ${share}?`,
        question: `If you click 'Ok', ${share} will no longer be able to access this Dataset.`,
      },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result && this.dataset) {
        const index = this.dataset.sharedWith.indexOf(share);
        if (index >= 0) {
          const pid = this.dataset.pid;
          const sharedWith: string[] = [...this.dataset.sharedWith];
          sharedWith.splice(index, 1);
          const property = { sharedWith };
          this.store.dispatch(updatePropertyAction({ pid, property }));
        }
      }
    });
  }

  onClickInstrument(instrumentId: string): void {
    const pid = encodeURIComponent(instrumentId);
    this.router.navigateByUrl("/instruments/" + pid);
  }

  onClickProposal(proposalId: string): void {
    const id = encodeURIComponent(proposalId);
    this.router.navigateByUrl("/proposals/" + id);
  }

  onClickSample(sampleId: string): void {
    const id = encodeURIComponent(sampleId);
    this.router.navigateByUrl("/samples/" + id);
  }

  onSlidePublic(event: MatSlideToggleChange) {
    if (this.dataset) {
      const pid = this.dataset.pid;
      const property = { isPublished: event.checked };
      this.store.dispatch(updatePropertyAction({ pid, property }));
    }
  }

  onSaveMetadata(metadata: Record<string, any>) {
    if (this.dataset) {
      const pid = this.dataset.pid;
      const property = { scientificMetadata: metadata };
      this.store.dispatch(updatePropertyAction({ pid, property }));
    }
  }

  ngOnDestroy() {
    this.subscriptions.forEach((subscription) => {
      subscription.unsubscribe();
    });
  }

  onCopy(pid: string) {
    this.clipboardService.copyToClipboard(
      pid,
      "Dataset PID has been copied to your clipboard",
      5000,
    );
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
  emptyMetadataTable(): boolean {
    if (this.appConfig.hideEmptyMetadataTable) {
      return (
        !!this.dataset?.scientificMetadata &&
        Object.keys(this.dataset.scientificMetadata).length > 0
      );
    }
    return true;
  }
}

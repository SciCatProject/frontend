import { Router } from "@angular/router";
import { Store } from "@ngrx/store";
import { PublishedData } from "@scicatproject/scicat-sdk-ts-angular";

import { AppConfigService } from "app-config.service";
import {
  amendPublishedDataAction,
  fetchRelatedDatasetsAndAddToBatchAction,
  publishPublishedDataAction,
  registerPublishedDataAction,
} from "state-management/actions/published-data.actions";
import {
  DetailsAction,
  DetailsActionContext,
  DetailsFieldConfig,
  InternalLinkItem,
  InternalLinkType,
} from "shared/modules/configurable-details/configurable-details.models";
import { DetailsEntityAdapter } from "shared/modules/configurable-details/details-entity-adapter.interface";
import { getNestedValue } from "shared/modules/configurable-details/configurable-details.utils";

export type PublishedDataEntity = PublishedData & { metadata?: any };

// metadata fields holding arrays of { name } objects that are displayed as a
// comma-separated list of names
const NAME_LIST_SOURCES = ["metadata.creators", "metadata.contributors"];

/**
 * Published-data-specific adapter for the configurable details engine:
 * resolves field values against the published data record (including the
 * computed landing page URL), normalizes creator/contributor name lists,
 * maps `datasetPids` to dataset links and provides the publication workflow
 * actions (publish/register/amend/edit/edit-dataset-list).
 */
export class PublishedDataDetailsAdapter implements DetailsEntityAdapter<PublishedDataEntity> {
  constructor(
    private store: Store,
    private router: Router,
    private appConfigService: AppConfigService,
  ) {}

  getValue(entity: PublishedDataEntity | undefined, source: string): unknown {
    if (source === "landingPageUrl") {
      const landingPage = this.appConfigService.getConfig().landingPage;
      return landingPage && entity?.doi
        ? landingPage + encodeURIComponent(entity.doi)
        : null;
    }
    if (source === "registeredTime" && entity?.status !== "registered") {
      return null;
    }
    return getNestedValue(entity, source);
  }

  formatValue(
    entity: PublishedDataEntity | undefined,
    field: DetailsFieldConfig,
    value: unknown,
  ): string | string[] | InternalLinkItem[] | undefined {
    if (NAME_LIST_SOURCES.includes(field.source) && Array.isArray(value)) {
      return value
        .map((entry) =>
          typeof entry === "object" && entry !== null ? entry.name : entry,
        )
        .filter((name) => name != null && name !== "")
        .join(", ");
    }
    return undefined;
  }

  getInternalLinkItems(
    entity: PublishedDataEntity | undefined,
    source: string,
  ): InternalLinkItem[] {
    const raw = this.getValue(entity, source);
    const ids = Array.isArray(raw) ? raw : raw != null ? [raw] : [];
    return ids.map((id) => ({ id, label: id }));
  }

  onInternalLink(internalLinkType: string, id: string): void {
    const encodedId = encodeURIComponent(id);
    let path: string;

    switch (internalLinkType) {
      case InternalLinkType.DATASET_PIDS:
      case InternalLinkType.DATASETS:
        path = "/datasets/" + encodedId;
        break;
      default:
        return;
    }
    window.open(
      this.router.serializeUrl(this.router.parseUrl(path)),
      "_blank",
      "noopener",
    );
  }

  getActions(
    entity: PublishedDataEntity | undefined,
    context: DetailsActionContext,
  ): DetailsAction[] {
    const isLoggedIn = !!context.user;
    const status = entity?.status;
    const doi = entity?.doi ?? "";

    return [
      {
        id: "amend",
        label: "Amend",
        visible: isLoggedIn && status === "registered",
        handler: () => this.store.dispatch(amendPublishedDataAction({ doi })),
      },
      {
        id: "register",
        label: "Register",
        dataCy: "registerButton",
        visible: isLoggedIn && status === "public",
        handler: () => {
          if (
            confirm(
              "Are you sure you want to register this published data? Keep in mind that no further changes can be made after this action.",
            )
          ) {
            this.store.dispatch(registerPublishedDataAction({ doi }));
          }
        },
      },
      {
        id: "publish",
        label: "Publish",
        dataCy: "publishButton",
        visible: isLoggedIn && status === "private",
        handler: () => this.store.dispatch(publishPublishedDataAction({ doi })),
      },
      {
        id: "editDatasetList",
        label: "Edit",
        icon: "edit",
        buttonStyle: "stroked",
        dataCy: "editDatasetList",
        visible: status === "private",
        handler: () =>
          this.store.dispatch(
            fetchRelatedDatasetsAndAddToBatchAction({
              datasetPids: entity?.datasetPids ?? [],
              publishedDataDoi: doi,
            }),
          ),
      },
      {
        id: "edit",
        label: "Edit",
        buttonId: "editBtn",
        buttonClass: "edit-button",
        visible:
          status === "private" || (status === "public" && context.isAdmin),
        handler: () =>
          this.router.navigateByUrl(
            "/publishedDatasets/" + encodeURIComponent(doi) + "/edit",
          ),
      },
    ];
  }
}

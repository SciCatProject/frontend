import { Router } from "@angular/router";
import { MatSnackBar } from "@angular/material/snack-bar";

import { AppConfigService } from "app-config.service";
import { CurrentDataset } from "state-management/state/datasets.store";
import {
  InternalLinkItem,
  InternalLinkType,
} from "shared/modules/configurable-details/configurable-details.models";
import { DetailsEntityAdapter } from "shared/modules/configurable-details/details-entity-adapter.interface";
import { getNestedValue } from "shared/modules/configurable-details/configurable-details.utils";

const RELATION_CONFIG: Record<
  string,
  { lookupField: string; idField: string }
> = {
  proposalIds: {
    lookupField: "proposals",
    idField: "proposalId",
  },
  sampleIds: {
    lookupField: "samples",
    idField: "sampleId",
  },
  instrumentIds: {
    lookupField: "instruments",
    idField: "pid",
  },
};

/**
 * Dataset-specific adapter for the configurable details engine: resolves
 * field values against the current dataset, maps internal-link sources to
 * related records, navigates internal links and exposes scientific metadata.
 */
export class DatasetDetailsAdapter implements DetailsEntityAdapter<CurrentDataset> {
  constructor(
    private router: Router,
    private snackBar: MatSnackBar,
    private appConfigService: AppConfigService,
  ) {}

  getValue(entity: CurrentDataset | undefined, source: string): unknown {
    return getNestedValue(entity, source);
  }

  getInternalLinkItems(
    entity: CurrentDataset | undefined,
    source: string,
    internalLinkLabel = "id",
  ): InternalLinkItem[] {
    const raw = this.getValue(entity, source);
    const ids = Array.isArray(raw) ? raw : raw != null ? [raw] : [];

    const relation = RELATION_CONFIG[source];
    if (!relation || internalLinkLabel === "id") {
      return ids.map((id) => ({ id, label: id }));
    }

    const related = ((entity as any)?.[relation.lookupField] as any[]) ?? [];
    return ids.map((id) => ({
      id,
      label:
        related.find((r) => r[relation.idField] === id)?.[internalLinkLabel] ??
        id,
    }));
  }

  onInternalLink(internalLinkType: string, id: string): void {
    const encodedId = encodeURIComponent(id);
    let path: string;

    switch (internalLinkType) {
      case InternalLinkType.DATASETS:
      case InternalLinkType.DATASET_PIDS:
        path = "/datasets/" + encodedId;
        break;
      case InternalLinkType.SAMPLES:
        path = "/samples/" + encodedId;
        break;
      case InternalLinkType.PROPOSALS:
        path = "/proposals/" + encodedId;
        break;
      case InternalLinkType.INSTRUMENTS:
        path = "/instruments/" + encodedId;
        break;
      default:
        this.snackBar.open("The URL is not valid", "Close", { duration: 2000 });
        return;
    }
    window.open(
      this.router.serializeUrl(this.router.parseUrl(path)),
      "_blank",
      "noopener",
    );
  }

  getScientificMetadata(
    dataset: CurrentDataset | undefined,
    source?: string,
  ): any {
    const meta = dataset?.scientificMetadata;
    if (!meta) return null;
    if (!source) return meta;

    const path = source.replace(/^scientificMetadata\./, "");
    if (!path || source === "scientificMetadata") return meta;

    const result =
      path.split(".").reduce((acc, key) => (acc as any)?.[key], meta) ?? null;

    // Ensure the result is a valid object for metadata display
    return result && typeof result === "object" ? result : null;
  }

  emptyMetadataTable(dataset: CurrentDataset | undefined): boolean {
    if (this.appConfigService.getConfig().hideEmptyMetadataTable) {
      return (
        !!dataset?.scientificMetadata &&
        Object.keys(dataset.scientificMetadata).length > 0
      );
    }
    return true;
  }
}

import {
  DetailsAction,
  DetailsActionContext,
  DetailsFieldConfig,
  InternalLinkItem,
} from "./configurable-details.models";

/**
 * Seam between the generic configurable details engine and an entity
 * (dataset, published data, proposal, ...). The engine owns layout and
 * rendering; the adapter owns how values are read from the entity, how
 * internal links resolve and navigate, and entity-specific extras such as
 * scientific metadata.
 */
export interface DetailsEntityAdapter<T> {
  /**
   * Resolve a dot-path `source` (e.g. "scientificMetadata.run_number.value")
   * against the entity.
   */
  getValue(entity: T | undefined, source: string): unknown;

  /**
   * Normalize a field value of type `internalLink` into link items.
   */
  getInternalLinkItems(
    entity: T | undefined,
    source: string,
    internalLinkLabel?: string,
  ): InternalLinkItem[];

  /**
   * Navigate to an internal link target (usually opens a new tab).
   */
  onInternalLink(source: string, id: string): void;

  /**
   * Optional: resolve scientific-metadata-like content for a section source.
   */
  getScientificMetadata?(entity: T | undefined, source?: string): unknown;

  /**
   * Optional: whether the scientific metadata section should render at all.
   */
  emptyMetadataTable?(entity: T | undefined): boolean;

  /**
   * Optional: override how a configured field value is formatted for
   * display. When omitted the engine's default formatting is used.
   */
  formatValue?(
    entity: T | undefined,
    field: DetailsFieldConfig,
    value: unknown,
  ): string | string[] | InternalLinkItem[];

  /**
   * Optional: the actions available for the entity (workflow buttons etc.).
   * Sections reference them by id through their `actions` list.
   */
  getActions?(
    entity: T | undefined,
    context: DetailsActionContext,
  ): DetailsAction[];
}

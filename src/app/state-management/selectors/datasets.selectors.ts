import { DatasetState } from "state-management/state/datasets.store";
import { createFeatureSelector, createSelector } from "@ngrx/store";
import { selectFilters as selectUserFilters } from "state-management/selectors/user.selectors";
import {
  conditionsToQuery,
  isPlainConditionList,
  withPlainDates,
  toFacetConditions,
} from "shared/modules/advanced-search/advanced-search.utils";
import { DateRange, DateRangeFilter } from "state-management/models";

const selectDatasetState = createFeatureSelector<DatasetState>("datasets");

export const selectDatasets = createSelector(
  selectDatasetState,
  (state) => state.datasets,
);

export const selectSelectedDatasets = createSelector(
  selectDatasetState,
  (state) => state.selectedSets,
);

export const selectMetadataKeys = createSelector(
  selectDatasetState,
  (state) => state.metadataKeys,
);

export const selectDatasetsFacetCountsIsLoading = createSelector(
  selectDatasetState,
  (state) => state.facetCountsIsLoading,
);

export const selectOrigDatablocksCountIsLoading = createSelector(
  selectDatasetState,
  (state) => state.origDatablocksCountIsLoading,
);

export const selectRelatedDatasetsCountIsLoading = createSelector(
  selectDatasetState,
  (state) => state.relatedDatasetsCountIsLoading,
);

export const selectCurrentDataset = createSelector(
  selectDatasetState,
  (state) => state.currentSet,
);

export const selectCurrentDatasetWithoutFileInfo = createSelector(
  selectCurrentDataset,
  (currentSet) => {
    if (currentSet) {
      const { origdatablocks, datablocks, ...theRest } = currentSet;
      // trimmed for the raw json view, drops datablocks and base64 thumbnails
      if (currentSet.attachments) {
        theRest.attachments = currentSet.attachments.map((attachment) => ({
          ...attachment,
          thumbnail: "raw binary data",
        }));
      }
      return theRest;
    }
    return undefined;
  },
);

export const selectCurrentDatasetWithOnlyScientificMetadataKey = createSelector(
  selectCurrentDataset,
  (currentSet) => {
    if (currentSet) {
      return currentSet?.scientificMetadata;
    }
    return undefined;
  },
);

export const selectCurrentOrigDatablocks = createSelector(
  selectCurrentDataset,
  (dataset) => (dataset ? dataset.origdatablocks : []),
);

export const selectCurrentDatablocks = createSelector(
  selectCurrentDataset,
  (dataset) => (dataset ? dataset.datablocks : []),
);

export const selectCurrentAttachments = createSelector(
  selectCurrentDataset,
  (dataset) => (dataset ? dataset.attachments : []),
);

export const selectCurrentRelationships = createSelector(
  selectCurrentDataset,
  (dataset) => dataset?.relationships ?? [],
);

export const selectPagination = createSelector(
  selectDatasetState,
  (state) => state.pagination,
);

// === Filters ===

export const selectFilters = createSelector(
  selectDatasetState,
  (state) => state.filters,
);

export const selectTextFilter = createSelector(
  selectFilters,
  (filters) => filters.text || "",
);

export const selectFilterByKey = (key: string) =>
  createSelector(selectFilters, (filters) => filters[key] || []);

export const selectLocationFilter = createSelector(
  selectFilters,
  (filters) => filters.creationLocation,
);

export const selectGroupFilter = createSelector(
  selectFilters,
  (filters) => filters.ownerGroup,
);

export const selectTypeFilter = createSelector(
  selectFilters,
  (filters) => filters.type,
);

export const selectKeywordsFilter = createSelector(
  selectFilters,
  (filters) => filters.keywords,
);

export const selectCreationTimeFilter = createSelector(
  selectFilters,
  (filters) => filters.creationTime,
);

export const selectArchiveViewMode = createSelector(
  selectFilters,
  (filters) => filters.modeToggle,
);

export const selectPublicViewMode = createSelector(
  selectFilters,
  (filters) => filters.isPublished,
);

export const selectHasAppliedFilters = createSelector(
  selectFilters,
  (filters) =>
    filters.text !== "" ||
    filters.creationLocation.length > 0 ||
    filters.ownerGroup.length > 0 ||
    filters.type.length > 0 ||
    filters.keywords.length > 0 ||
    filters.scientific.length > 0 ||
    (filters.creationTime &&
      (filters.creationTime.$gte !== null ||
        filters.creationTime.$lte !== null)),
);

export const selectScientificConditions = createSelector(
  selectFilters,
  (filters) => filters.scientific,
);

// === Facet Counts ===

const selectFacetCounts = createSelector(
  selectDatasetState,
  (state) => state.facetCounts || {},
);

export const selectFacetCountByKey = (key: string) =>
  createSelector(selectFacetCounts, (counts) => counts[key] || []);

export const selectLocationFacetCounts = createSelector(
  selectFacetCounts,
  (counts) => counts.creationLocation || [],
);

export const selectGroupFacetCounts = createSelector(
  selectFacetCounts,
  (counts) => counts.ownerGroup || [],
);

export const selectTypeFacetCounts = createSelector(
  selectFacetCounts,
  (counts) => counts.type || [],
);

export const selectKeywordFacetCounts = createSelector(
  selectFacetCounts,
  (counts) => counts.keywords || [],
);

// === Querying ===

// Returns copy with null/undefined values and empty arrays removed
const restrictFilter = (
  filter: any,
  allowedKeys?: string[],
  wrapArrays = false,
) => {
  const isNully = (value: any) => {
    const hasLength = typeof value === "string" || Array.isArray(value);
    return value == null || (hasLength && value.length === 0);
  };

  const convert = (val: any) => {
    if (Array.isArray(val)) return wrapArrays ? { $in: val } : val;
    if (!wrapArrays && isMongoDateRange(val)) return toLegacyDateRange(val);
    return val;
  };

  const keys = allowedKeys || Object.keys(filter);
  return keys.reduce((obj, key) => {
    const val = filter[key];
    if (isNully(val)) return obj;
    return {
      ...obj,
      [key]: convert(val),
    };
  }, {});
};

export const selectFullqueryParams = createSelector(
  selectDatasetState,
  (state) => {
    const filter = state.filters;
    const pagination = state.pagination;
    // don't query with modeToggle, it's only in filters for persistent routing
    const {
      text,
      skip,
      limit,
      sortField,
      modeToggle,
      mode,
      scientific,
      ...theRest
    } = filter;

    const [sortKey, sortDirection] = sortField.split(":");

    const sort = sortKey && sortDirection ? { [sortKey]: sortDirection } : {};

    const limits = { ...pagination, sort };

    const baseQuery = restrictFilter(theRest, undefined, true);

    const textQuery = text && text.trim() ? { $text: { $search: text } } : {};

    const query: Record<string, unknown> = {
      ...baseQuery,
      ...(mode || {}),
      ...textQuery,
    };

    // The conditions have a $and, which the mode of the archive view can
    // have too, so they are added as one more condition to match
    const conditionsQuery = conditionsToQuery(scientific ?? []);
    if (Object.keys(conditionsQuery).length) {
      query.$and = [...((query.$and as unknown[]) ?? []), conditionsQuery];
    }

    return { query, limits };
  },
);

export const selectFullfacetParams = createSelector(
  selectDatasetState,
  selectUserFilters,
  (state, userFilters) => {
    const filter = state.filters;
    const pagination = state.pagination;
    const { skip, limit, sortField, modeToggle, scientific, ...theRest } = {
      ...filter,
      ...pagination,
    };
    const fields: Record<string, unknown> = restrictFilter(theRest);
    // the facets only understand plain conditions on scientific metadata,
    // see selectConditionsCountQuery for the other ones
    const plain = (scientific ?? []).filter((condition) =>
      isPlainConditionList([condition]),
    );
    if (plain.length) {
      fields.scientific = toFacetConditions(plain);
    }
    const facets = userFilters
      .filter(
        (f) => f.enabled && (f.type === "multiSelect" || f.type === "checkbox"),
      )
      .map((f) => f.key);

    return { fields, facets };
  },
);

/**
 * The facets can't take conditions with NOT or on dataset fields,
 * the total of datasets is counted with the query of the datasets instead.
 * It is null when the facets take all conditions.
 */
export const selectConditionsCountQuery = createSelector(
  selectFullqueryParams,
  selectScientificConditions,
  ({ query }, conditions) =>
    isPlainConditionList(conditions) ? null : withPlainDates(query),
);

// === Misc. ===

export const selectTotalSets = createSelector(
  selectDatasetState,
  (state) => state.totalCount,
);

export const selectPage = createSelector(selectPagination, (pagination) => {
  const { skip, limit } = pagination;
  return skip / limit;
});

export const selectDatasetsPerPage = createSelector(
  selectPagination,
  (pagination) => pagination.limit,
);

export const selectSearchTerms = createSelector(
  selectDatasetState,
  (state) => state.searchTerms,
);

export const selectPidTerms = createSelector(
  selectDatasetState,
  (state) => state.pidTerms,
);

export const selectKeywordsTerms = createSelector(
  selectDatasetState,
  (state) => state.keywordsTerms,
);

export const selectHasPrefilledFilters = createSelector(
  selectDatasetState,
  (state) => state.hasPrefilledFilters,
);

export const selectDatasetsInBatch = createSelector(
  selectDatasetState,
  (state) => state.batch,
);

export const selectIsCurrentDatasetInBatch = createSelector(
  selectDatasetState,
  (state) => {
    const current = state.currentSet;
    return !!current && state.batch.some((d) => d?.pid === current.pid);
  },
);

export const selectIsBatchNonEmpty = createSelector(
  selectDatasetsInBatch,
  (batch) => batch.length > 0,
);

export const selectDatasetsInBatchIndicator = createSelector(
  selectDatasetsInBatch,
  (datasets) => {
    const inBatchCount = datasets.length;

    if (inBatchCount === 0) {
      return null;
    }

    if (inBatchCount > 99) {
      return "99+";
    }

    return String(inBatchCount);
  },
);

export const selectOpenwhiskResult = createSelector(
  selectDatasetState,
  (state) => state.openwhiskResult,
);

export const selectRelatedDatasetsPageViewModel = createSelector(
  selectDatasetState,
  selectCurrentDataset,
  ({ relatedDatasets, relatedDatasetsCount }, dataset) => ({
    relatedDatasets,
    relatedDatasetsCount,
    dataset,
  }),
);

export const selectRelatedDatasetsFilters = createSelector(
  selectDatasetState,
  (state) => state.relatedDatasetsFilters,
);

export const selectRelatedDatasetsCurrentPage = createSelector(
  selectRelatedDatasetsFilters,
  (filters) => filters.skip / filters.limit,
);

export const selectRelatedDatasetsPerPage = createSelector(
  selectRelatedDatasetsFilters,
  (filters) => filters.limit,
);

const isMongoDateRange = (value: any): value is DateRangeFilter => {
  return (
    value != null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    ("$gte" in value || "$lte" in value)
  );
};

// filters are stored in the v4 mongo shape, but fullfacet still goes
// through the v3 translation layer which only understands begin/end
const toLegacyDateRange = (value: DateRangeFilter): DateRange => ({
  begin: value.$gte?.$date,
  end: value.$lte?.$date,
});

export const selectCurrentOrigDatablocksCount = createSelector(
  selectDatasetState,
  (state) => state.origDatablocksCount ?? 0,
);

export const selectDefaultDatafilesColumns = createSelector(
  selectDatasetState,
  (state) => state.datafilesColumns ?? [],
);

export const selectDatafilesPageViewModel = createSelector(
  selectCurrentOrigDatablocks,
  selectCurrentOrigDatablocksCount,
  selectCurrentDataset,
  selectOrigDatablocksCountIsLoading,
  (datablocks, totalCount, dataset, isLoading) => ({
    datablocks,
    totalCount,
    dataset,
    isLoading,
  }),
);

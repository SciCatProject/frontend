import * as fromDatasets from "./datasets.reducer";
import * as fromActions from "../actions/datasets.actions";
import { fetchUserSettingsCompleteAction } from "../actions/user.actions";
import { initialDatasetState } from "state-management/state/datasets.store";
import { FacetCounts, FilterCondition } from "../models";
import { createMock, mockAttachmentV4 as attachment } from "shared/MockStubs";
import {
  OrigDatablock,
  OutputDatasetDto,
  UserSettings,
} from "@scicatproject/scicat-sdk-ts-angular";

const derivedDataset = createMock<OutputDatasetDto>({
  pid: "testPid",
  inputDatasets: [],
  usedSoftware: [],
  owner: "",
  contactEmail: "",
  sourceFolder: "",
  creationTime: new Date().toString(),
  type: "derived",
  ownerGroup: "",
  datasetName: "test name",
  numberOfFilesArchived: 0,
  accessGroups: [],
  createdAt: "",
  createdBy: "",
  creationLocation: "",
  principalInvestigators: [],
  updatedAt: "",
  updatedBy: "",
});

const dataset = createMock<OutputDatasetDto>({
  ...derivedDataset,
  type: "raw",
  datasetName: "test name",
});

describe("DatasetsReducer", () => {
  const onThirdPage = {
    ...initialDatasetState,
    pagination: { skip: 50, limit: 25 },
  };

  describe("on fetchDatasetsCompleteAction", () => {
    it("should set datasets property", () => {
      const datasets = [dataset];
      const action = fromActions.fetchDatasetsCompleteAction({ datasets });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.datasets).toEqual(datasets);
    });
  });

  describe("on fetchDatasetsFailedAction", () => {
    it("should clear the datasets of the previous query and their selection", () => {
      const action = fromActions.fetchDatasetsFailedAction();
      const state = fromDatasets.datasetsReducer(
        {
          ...initialDatasetState,
          datasets: [dataset],
          selectedSets: [dataset],
        },
        action,
      );

      expect(state.datasets).toEqual([]);
      expect(state.selectedSets).toEqual([]);
    });
  });

  describe("on fetchFacetCountsCompleteAction", () => {
    it("should set facetCounts and totalCount properties", () => {
      const facetCounts: FacetCounts = {};
      const allCounts = 0;
      const action = fromActions.fetchFacetCountsCompleteAction({
        facetCounts,
        allCounts,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.facetCounts).toEqual(facetCounts);
      expect(state.totalCount).toEqual(allCounts);
    });
  });

  describe("on fetchFacetCountsFailedAction", () => {
    it("should clear the facet counts of the previous query but keep the total", () => {
      const action = fromActions.fetchFacetCountsFailedAction();
      const state = fromDatasets.datasetsReducer(
        {
          ...initialDatasetState,
          facetCounts: { type: [{ _id: "raw", count: 3 }] },
          totalCount: 3,
          facetCountsIsLoading: true,
        },
        action,
      );

      expect(state.facetCounts).toEqual({});
      expect(state.totalCount).toEqual(3);
      expect(state.facetCountsIsLoading).toBeFalse();
    });
  });

  describe("on fetchMetadataKeysCompleteAction", () => {
    it("should set metadataKeys property", () => {
      const metadataKeys = ["test"];
      const action = fromActions.fetchMetadataKeysCompleteAction({
        metadataKeys,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.metadataKeys).toEqual(metadataKeys);
    });
  });

  describe("on fetchDatasetCompleteAction", () => {
    it("should set currentSet property", () => {
      const action = fromActions.fetchDatasetCompleteAction({ dataset });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.currentSet).toEqual(dataset);
    });

    it("should keep the loaded origdatablocks page of the same dataset", () => {
      const origdatablocks = [createMock<OrigDatablock>({})];
      const action = fromActions.fetchDatasetCompleteAction({ dataset });
      const state = fromDatasets.datasetsReducer(
        { ...initialDatasetState, currentSet: { ...dataset, origdatablocks } },
        action,
      );

      expect(state.currentSet).toEqual({ ...dataset, origdatablocks });
    });

    it("should drop the origdatablocks of a different dataset", () => {
      const origdatablocks = [createMock<OrigDatablock>({})];
      const action = fromActions.fetchDatasetCompleteAction({ dataset });
      const state = fromDatasets.datasetsReducer(
        {
          ...initialDatasetState,
          currentSet: { ...dataset, pid: "otherPid", origdatablocks },
        },
        action,
      );

      expect(state.currentSet).toEqual(dataset);
    });
  });

  describe("on fetchRelatedDatasetsCompleteAction", () => {
    it("should set relatedDatasets property", () => {
      const relatedDatasets = [dataset];
      const action = fromActions.fetchRelatedDatasetsCompleteAction({
        relatedDatasets,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.relatedDatasets).toEqual(relatedDatasets);
    });
  });

  describe("on fetchRelatedDatasetsCountCompleteAction", () => {
    it("should set relatedDatasetsCount property", () => {
      const count = 0;
      const action = fromActions.fetchRelatedDatasetsCountCompleteAction({
        count,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.relatedDatasetsCount).toEqual(count);
    });
  });

  describe("on changeRelatedDatasetsPageAction", () => {
    it("should set relatedDatasetsFilters skip and limit property", () => {
      const page = 0;
      const limit = 25;
      const skip = page * limit;
      const action = fromActions.changeRelatedDatasetsPageAction({
        page,
        limit,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.relatedDatasetsFilters.skip).toEqual(skip);
      expect(state.relatedDatasetsFilters.limit).toEqual(limit);
    });
  });

  describe("on prefillBatchCompleteAction", () => {
    it("should set batch property", () => {
      const batch = [];
      const action = fromActions.prefillBatchCompleteAction({ batch });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.batch).toEqual(batch);
    });
  });

  describe("on addToBatchAction", () => {
    const stateWith = (
      batch: { pid: string; addedFrom?: string }[],
      selectedSets: { pid: string }[],
    ) =>
      ({
        ...initialDatasetState,
        batch,
        selectedSets,
        filters: { ...initialDatasetState.filters, modeToggle: "all" },
      }) as typeof initialDatasetState;

    it("should add the selected datasets that are not yet in the batch", () => {
      const state = fromDatasets.datasetsReducer(
        stateWith([{ pid: "in-cart" }], [{ pid: "in-cart" }, { pid: "new" }]),
        fromActions.addToBatchAction({}),
      );

      expect(state.batch.map((d) => d.pid)).toEqual(["in-cart", "new"]);
    });

    it("should stamp only the newly added datasets with the given addedFrom", () => {
      const state = fromDatasets.datasetsReducer(
        stateWith(
          [{ pid: "in-cart", addedFrom: "retrievable" }],
          [{ pid: "in-cart" }, { pid: "new" }],
        ),
        fromActions.addToBatchAction({ addedFrom: "archivable" }),
      );

      expect(state.batch).toEqual([
        { pid: "in-cart", addedFrom: "retrievable" },
        { pid: "new", addedFrom: "archivable" },
      ] as typeof state.batch);
    });

    it("should not use the current view when addedFrom is not given", () => {
      const state = fromDatasets.datasetsReducer(
        stateWith([], [{ pid: "unknown-origin" }]),
        fromActions.addToBatchAction({}),
      );

      expect(state.batch).toEqual([
        { pid: "unknown-origin" },
      ] as typeof state.batch);
    });
  });

  describe("on addCurrentToBatchAction", () => {
    it("should add currentSet to batch when not already present", () => {
      const stateIn = JSON.parse(JSON.stringify(initialDatasetState));
      stateIn.currentSet = dataset;
      stateIn.batch = [];

      const action = fromActions.addCurrentToBatchAction();
      const state = fromDatasets.datasetsReducer(stateIn, action);

      expect(state.batch).toEqual([{ ...dataset, addedFrom: "details" }]);
    });

    it("should not duplicate currentSet if already present in batch", () => {
      const stateIn = JSON.parse(JSON.stringify(initialDatasetState));
      stateIn.currentSet = dataset;
      stateIn.batch = [dataset];

      const action = fromActions.addCurrentToBatchAction();
      const state = fromDatasets.datasetsReducer(stateIn, action);

      expect(state.batch).toEqual([dataset]);
    });
  });

  describe("on removeFromBatchAction", () => {
    it("should remove dataset from batch", () => {
      const action = fromActions.removeFromBatchAction({ dataset });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.batch).not.toEqual([dataset]);
    });
  });

  describe("on clearBatchAction", () => {
    it("should clear batch", () => {
      const initialBatch = initialDatasetState.batch;
      expect(initialBatch).toEqual([]);

      initialDatasetState.batch.push(dataset);

      expect(initialDatasetState.batch).toContain(dataset);

      const action = fromActions.clearBatchAction();
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.batch).not.toEqual([dataset]);
    });
  });

  describe("on addDatasetCompleteAction", () => {
    it("should set currentSet", () => {
      const action = fromActions.addDatasetCompleteAction({
        dataset: derivedDataset,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.currentSet).toEqual(derivedDataset);
    });
  });

  describe("on addAttachmentCompleteAction", () => {
    it("should add attachment to currentSet property", () => {
      initialDatasetState.currentSet = dataset;

      const action = fromActions.addAttachmentCompleteAction({ attachment });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.currentSet?.attachments).toContain(attachment);
    });
  });

  describe("on updateAttachmentCaptionCompleteAction", () => {
    it("should add new caption to an attachment", () => {
      initialDatasetState.currentSet = dataset;

      const action = fromActions.updateAttachmentCaptionCompleteAction({
        attachment,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.currentSet?.attachments).toContain(attachment);
    });
  });

  describe("on removeAttachmentCompleteAction", () => {
    it("should add attachment to currentSet property", () => {
      initialDatasetState.currentSet = dataset;

      const attachmentId = "testId";
      attachment.aid = attachmentId;
      initialDatasetState.currentSet.attachments = [attachment];

      const action = fromActions.removeAttachmentCompleteAction({
        attachmentId,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.currentSet?.attachments).toEqual([]);
    });
  });

  describe("on selectDatasetAction", () => {
    it("should check if data is selected in selectedSets", () => {
      const action = fromActions.selectDatasetAction({ dataset });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.selectedSets).toEqual([dataset]);
    });
  });

  describe("on deselectDatasetAction", () => {
    it("should check that data is not in selectedSets", () => {
      const action = fromActions.deselectDatasetAction({ dataset });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.selectedSets).not.toEqual([dataset]);
    });
  });

  describe("on selectAllDatasetsAction", () => {
    it("should set selectedSets", () => {
      initialDatasetState.datasets = [dataset];

      const action = fromActions.selectAllDatasetsAction();
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.selectedSets).toEqual([dataset]);
    });
  });

  describe("on clearSelectionAction", () => {
    it("should set selectedSets to an empty array", () => {
      const action = fromActions.clearSelectionAction();
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.selectedSets).toEqual([]);
    });
  });

  describe("on setDatasetsLimitFilterAction", () => {
    it("should set limit filter and set skip to 0", () => {
      const limit = 10;
      const action = fromActions.setDatasetsLimitFilterAction({ limit });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.pagination.limit).toEqual(limit);
      expect(state.pagination.skip).toEqual(0);
    });
  });

  describe("on changePageAction", () => {
    it("should set filters limit and skip", () => {
      const page = 1;
      const limit = 1;
      const skip = page * limit;

      const action = fromActions.changePageAction({ page, limit });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.pagination.limit).toEqual(limit);
      expect(state.pagination.skip).toEqual(skip);
    });
  });

  describe("on sortByColumnAction", () => {
    it("should set sortField and set skip to 0", () => {
      const column = "test";
      const direction = "asc";
      const sortField = column + (direction ? ":" + direction : "");

      const action = fromActions.sortByColumnAction({ column, direction });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.filters.sortField).toEqual(sortField);
      expect(state.filters.skip).toEqual(0);
    });

    it("should go back to the first page, keeping the page size", () => {
      const action = fromActions.sortByColumnAction({
        column: "test",
        direction: "asc",
      });
      const state = fromDatasets.datasetsReducer(onThirdPage, action);

      expect(state.pagination).toEqual({ skip: 0, limit: 25 });
    });
  });

  describe("on setSearchTermsAction", () => {
    it("should set searchTerms", () => {
      const terms = "abc";

      const action = fromActions.setSearchTermsAction({ terms });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.searchTerms).toEqual(terms);
    });
  });

  describe("on setArchiveViewModeAction", () => {
    it("should set mode and modeToggle from the action and set skip to 0", () => {
      const modeToggle = "on-tape";
      const mode = { "datasetlifecycle.retrievable": true };

      const action = fromActions.setArchiveViewModeAction({ modeToggle, mode });
      const state = fromDatasets.datasetsReducer(
        {
          ...initialDatasetState,
          filters: { ...initialDatasetState.filters, skip: 50 },
        },
        action,
      );

      expect(state.filters.mode).toEqual(mode);
      expect(state.filters.modeToggle).toEqual(modeToggle);
      expect(state.filters.skip).toEqual(0);
    });

    it("should go back to the first page, keeping the page size", () => {
      const action = fromActions.setArchiveViewModeAction({
        modeToggle: "on-tape",
        mode: { "datasetlifecycle.retrievable": true },
      });
      const state = fromDatasets.datasetsReducer(onThirdPage, action);

      expect(state.pagination).toEqual({ skip: 0, limit: 25 });
    });
  });

  describe("on setPublicViewMode", () => {
    it("should set isPublished", () => {
      const isPublished = true;

      const action = fromActions.setPublicViewModeAction({ isPublished });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.filters.isPublished).toEqual(isPublished);
    });
  });

  describe("on prefillFiltersAction", () => {
    it("should set searchTerms and set hasPrefilledFilters to true", () => {
      const values = {
        text: "test",
      };
      const action = fromActions.prefillFiltersAction({ values });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.filters.text).toEqual(values.text);
      expect(state.searchTerms).toEqual(values.text);
      expect(state.hasPrefilledFilters).toEqual(true);
    });
  });

  describe("on clearFacetsAction", () => {
    it("should clear filters while saving the filters limit and set searchTerms to an empty string", () => {
      const limit = 10;
      const page = 1;
      const skip = limit * page;

      const act = fromActions.changePageAction({ page, limit });
      const sta = fromDatasets.datasetsReducer(initialDatasetState, act);

      expect(sta.pagination.skip).toEqual(skip);

      const action = fromActions.clearFacetsAction();
      const state = fromDatasets.datasetsReducer(sta, action);

      expect(state.pagination.skip).toEqual(0);
      expect(state.pagination.limit).toEqual(limit);
      expect(state.searchTerms).toEqual("");
    });
  });

  describe("on setTextFilterAction", () => {
    it("should set text filter and set skip to 0", () => {
      const text = "test";

      const action = fromActions.setTextFilterAction({ text });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.filters.text).toEqual(text);
      expect(state.filters.skip).toEqual(0);
    });

    it("should go back to the first page, keeping the page size", () => {
      const action = fromActions.setTextFilterAction({ text: "test" });
      const state = fromDatasets.datasetsReducer(onThirdPage, action);

      expect(state.pagination).toEqual({ skip: 0, limit: 25 });
    });
  });

  describe("on addDatasetFilterAction", () => {
    it("should set location filter and set skip to 0", () => {
      const location = "test";

      const action = fromActions.addDatasetFilterAction({
        filterType: "multiSelect",
        key: "creationLocation",
        value: location,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.filters.creationLocation).toContain(location);
      expect(state.filters.skip).toEqual(0);
    });
  });

  describe("on removeDatasetFilterAction", () => {
    it("should remove location filter and set skip to 0", () => {
      const location = "test";

      const action = fromActions.removeDatasetFilterAction({
        filterType: "multiSelect",
        key: "creationLocation",
        value: location,
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.filters.creationLocation).not.toContain(location);
      expect(state.filters.skip).toEqual(0);
    });
  });

  describe("on setDateRangeFilterAction", () => {
    it("should set creationTime filter", () => {
      const begin = new Date(2018, 1, 2).toISOString();
      const end = new Date(2018, 1, 3).toISOString();

      const action = fromActions.addDatasetFilterAction({
        filterType: "dateRange",
        key: "creationTime",
        value: { $gte: { $date: begin }, $lte: { $date: end } },
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.filters.creationTime).toEqual({
        $gte: { $date: begin },
        $lte: { $date: end },
      });
    });
  });

  describe("on setScientificConditionsAction", () => {
    const condition: FilterCondition = {
      lhs: "lhsTest",
      relation: "EQUAL_TO_STRING",
      rhs: "rhsTest",
      unit: "",
    };

    it("should set the scientific filter", () => {
      const action = fromActions.setScientificConditionsAction({
        conditions: [condition],
      });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.filters.scientific).toEqual([condition]);
    });

    it("should replace the conditions that were set before", () => {
      const first = fromDatasets.datasetsReducer(
        initialDatasetState,
        fromActions.setScientificConditionsAction({ conditions: [condition] }),
      );
      const state = fromDatasets.datasetsReducer(
        first,
        fromActions.setScientificConditionsAction({ conditions: [] }),
      );

      expect(state.filters.scientific).toEqual([]);
    });

    it("should go back to the first page", () => {
      const onPage3 = {
        ...initialDatasetState,
        pagination: { skip: 50, limit: 25 },
      };
      const state = fromDatasets.datasetsReducer(
        onPage3,
        fromActions.setScientificConditionsAction({ conditions: [condition] }),
      );

      expect(state.pagination).toEqual({ skip: 0, limit: 25 });
    });

    it("should stay on the page while the old filter removes and adds its conditions", () => {
      const onPage3 = {
        ...initialDatasetState,
        filters: { ...initialDatasetState.filters, scientific: [condition] },
        pagination: { skip: 50, limit: 25 },
      };
      const state = [[], [condition]].reduce(
        (previous, conditions) =>
          fromDatasets.datasetsReducer(
            previous,
            fromActions.setScientificConditionsAction({
              conditions,
              keepPage: true,
            }),
          ),
        onPage3,
      );

      expect(state.filters.scientific).toEqual([condition]);
      expect(state.pagination).toBe(onPage3.pagination);
    });

    it("should tell 0 from an empty value", () => {
      const set = (state: typeof initialDatasetState, rhs: string | number) =>
        fromDatasets.datasetsReducer(
          state,
          fromActions.setScientificConditionsAction({
            conditions: [{ ...condition, rhs }],
          }),
        );

      const state = set(set(initialDatasetState, ""), 0);

      expect(state.filters.scientific[0].rhs).toBe(0);
    });

    it("should stay on the page when the conditions are the same", () => {
      const onPage3 = {
        ...initialDatasetState,
        filters: { ...initialDatasetState.filters, scientific: [condition] },
        pagination: { skip: 50, limit: 25 },
      };
      const state = fromDatasets.datasetsReducer(
        onPage3,
        fromActions.setScientificConditionsAction({ conditions: [condition] }),
      );

      expect(state.pagination).toEqual({ skip: 50, limit: 25 });
    });
  });

  describe("on clearDatasetsStateAction", () => {
    it("should set dataset state to initialDatasetStata", () => {
      const action = fromActions.clearDatasetsStateAction();
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state).toEqual(initialDatasetState);
    });
  });

  describe("on setPidTermsAction", () => {
    it("should set dataset state to initialDatasetStata", () => {
      const pid = "1";
      const action = fromActions.setPidTermsAction({ pid });
      const state = fromDatasets.datasetsReducer(initialDatasetState, action);

      expect(state.pidTerms).toEqual(pid);
    });
  });

  describe("on fetchUserSettingsCompleteAction", () => {
    const saved = (rhs: string, enabled?: boolean) => ({
      ...(enabled !== undefined && { enabled }),
      condition: {
        lhs: "temperature",
        relation: "EQUAL_TO" as const,
        rhs,
        unit: "",
      },
    });
    const complete = (conditions: unknown) =>
      fetchUserSettingsCompleteAction({
        userSettings: {
          externalSettings: { fe_dataset_table_conditions: conditions },
        } as unknown as UserSettings,
      });

    it("should filter by the saved conditions that are applied, in the same step as the settings", () => {
      const state = fromDatasets.datasetsReducer(
        initialDatasetState,
        complete([saved("20"), saved("30", false), saved("")]),
      );

      expect(state.filters.scientific).toEqual([
        {
          lhs: "temperature",
          relation: "EQUAL_TO_NUMERIC",
          rhs: 20,
          unit: "",
        },
      ]);
    });

    it("should not filter without saved conditions", () => {
      expect(
        fromDatasets.datasetsReducer(initialDatasetState, complete([])).filters
          .scientific,
      ).toEqual([]);
      expect(
        fromDatasets.datasetsReducer(initialDatasetState, complete(undefined))
          .filters.scientific,
      ).toEqual([]);
    });

    it("should leave the other filters as they are", () => {
      const before = {
        ...initialDatasetState,
        filters: { ...initialDatasetState.filters, text: "beam" },
      };

      const state = fromDatasets.datasetsReducer(
        before,
        complete([saved("1")]),
      );

      expect(state.filters.text).toBe("beam");
    });

    it("should stay on the page of the URL", () => {
      const onPage3 = {
        ...initialDatasetState,
        pagination: { skip: 50, limit: 25 },
      };

      const state = fromDatasets.datasetsReducer(
        onPage3,
        complete([saved("1")]),
      );

      expect(state.pagination).toEqual({ skip: 50, limit: 25 });
    });
  });
});

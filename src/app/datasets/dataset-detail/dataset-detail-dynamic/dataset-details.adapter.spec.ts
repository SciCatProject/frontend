import { Router } from "@angular/router";
import { MatSnackBar } from "@angular/material/snack-bar";

import { AppConfigService } from "app-config.service";
import { InternalLinkType } from "state-management/models";

import { DatasetDetailsAdapter } from "./dataset-details.adapter";

describe("DatasetDetailsAdapter", () => {
  let adapter: DatasetDetailsAdapter;

  const router = {
    navigateByUrl: jasmine.createSpy("navigateByUrl"),
    parseUrl: jasmine.createSpy("parseUrl").and.callFake((url: string) => url),
    serializeUrl: jasmine
      .createSpy("serializeUrl")
      .and.callFake((url: string) => url),
  };
  const snackBar = { open: jasmine.createSpy("open") };

  const getConfig = () => ({});

  beforeEach(() => {
    adapter = new DatasetDetailsAdapter(
      router as unknown as Router,
      snackBar as unknown as MatSnackBar,
      { getConfig } as unknown as AppConfigService,
    );
  });

  describe("getValue", () => {
    it("should read a top-level property", () => {
      const dataset = { pid: "test-pid" } as any;
      expect(adapter.getValue(dataset, "pid")).toBe("test-pid");
    });

    it("should read a nested property path", () => {
      const dataset = { nested: { property: "nested-value" } } as any;
      expect(adapter.getValue(dataset, "nested.property")).toBe("nested-value");
    });

    it("should return undefined for a non-existent path", () => {
      const dataset = { pid: "test-pid" } as any;
      expect(adapter.getValue(dataset, "nonexistent.path")).toBeUndefined();
    });

    it("should return a message when the path is empty", () => {
      expect(adapter.getValue({} as any, "")).toBe("field source is missing");
    });

    it("should return null when the dataset is null", () => {
      expect(adapter.getValue(null, "any.path")).toBeNull();
    });
  });

  describe("getInternalLinkItems", () => {
    it("should use the id as label by default", () => {
      const dataset = {
        proposalIds: ["p1"],
        proposals: [{ proposalId: "p1", title: "My Proposal" }],
      } as any;
      expect(adapter.getInternalLinkItems(dataset, "proposalIds")).toEqual([
        { id: "p1", label: "p1" },
      ]);
    });

    it("should use the configured field from the related document", () => {
      const dataset = {
        proposalIds: ["p1"],
        proposals: [{ proposalId: "p1", title: "My Proposal" }],
      } as any;
      expect(
        adapter.getInternalLinkItems(dataset, "proposalIds", "title"),
      ).toEqual([{ id: "p1", label: "My Proposal" }]);
    });

    it("should fall back to the id when no relation record matches", () => {
      const dataset = { proposalIds: ["p1"], proposals: [] } as any;
      expect(
        adapter.getInternalLinkItems(dataset, "proposalIds", "title"),
      ).toEqual([{ id: "p1", label: "p1" }]);
    });

    it("should use the id as label when the source has no relation config", () => {
      const dataset = { inputDatasets: ["d1"] } as any;
      expect(adapter.getInternalLinkItems(dataset, "inputDatasets")).toEqual([
        { id: "d1", label: "d1" },
      ]);
    });

    it("should fall back to the id when the configured field is missing", () => {
      const dataset = {
        proposalIds: ["p1"],
        proposals: [{ proposalId: "p1", title: "My Proposal" }],
      } as any;
      expect(
        adapter.getInternalLinkItems(dataset, "proposalIds", "name"),
      ).toEqual([{ id: "p1", label: "p1" }]);
    });

    it("should allow a different label field for the same document type", () => {
      const dataset = {
        proposalIds: ["p1"],
        proposals: [
          { proposalId: "p1", title: "My Proposal", summary: "Summary" },
        ],
      } as any;
      expect(
        adapter.getInternalLinkItems(dataset, "proposalIds", "summary"),
      ).toEqual([{ id: "p1", label: "Summary" }]);
    });

    it("should resolve the configured instrument name without changing its id", () => {
      const dataset = {
        instrumentIds: ["i1"],
        instruments: [{ pid: "i1", name: "My Instrument" }],
      } as any;
      expect(
        adapter.getInternalLinkItems(dataset, "instrumentIds", "name"),
      ).toEqual([{ id: "i1", label: "My Instrument" }]);
    });

    it("should normalize a scalar value into a single item", () => {
      const dataset = { inputDatasets: "d1" } as any;
      expect(adapter.getInternalLinkItems(dataset, "inputDatasets")).toEqual([
        { id: "d1", label: "d1" },
      ]);
    });

    it("should return an empty array when the source is missing", () => {
      expect(adapter.getInternalLinkItems({} as any, "proposalIds")).toEqual(
        [],
      );
    });
  });

  describe("onInternalLink", () => {
    beforeEach(() => {
      (router.navigateByUrl as jasmine.Spy).calls.reset();
      spyOn(window, "open");
    });

    it("should navigate to the instruments page", () => {
      adapter.onInternalLink(InternalLinkType.INSTRUMENTS, "instrument123");
      expect(window.open).toHaveBeenCalledWith(
        "/instruments/instrument123",
        "_blank",
        "noopener",
      );
    });

    it("should navigate to the datasets page", () => {
      adapter.onInternalLink(InternalLinkType.DATASETS, "dataset123");
      expect(window.open).toHaveBeenCalledWith(
        "/datasets/dataset123",
        "_blank",
        "noopener",
      );
    });

    it("should encode special characters in the id", () => {
      adapter.onInternalLink(
        InternalLinkType.INSTRUMENTS,
        "instrument with spaces",
      );
      expect(window.open).toHaveBeenCalledWith(
        "/instruments/instrument%20with%20spaces",
        "_blank",
        "noopener",
      );
    });

    it("should show an error for an invalid link type", () => {
      adapter.onInternalLink("invalid", "test123");
      expect(window.open).not.toHaveBeenCalled();
      expect(snackBar.open).toHaveBeenCalledWith(
        "The URL is not valid",
        "Close",
        {
          duration: 2000,
        },
      );
    });
  });

  describe("getScientificMetadata", () => {
    type TestCase = {
      desc: string;
      dataset: any;
      path?: string;
      expected: any;
    };

    const testCases: TestCase[] = [
      {
        desc: "return null when dataset is null",
        dataset: null,
        path: "any.path",
        expected: null,
      },
      {
        desc: "return null when dataset is undefined",
        dataset: undefined,
        path: "any.path",
        expected: null,
      },
      {
        desc: "return null when dataset has no scientificMetadata",
        dataset: { pid: "test" },
        path: "any.path",
        expected: null,
      },
      {
        desc: "return entire scientificMetadata when no source is provided",
        dataset: { scientificMetadata: { key1: "value1", key2: "value2" } },
        expected: { key1: "value1", key2: "value2" },
      },
      {
        desc: "return entire scientificMetadata when empty source is provided",
        dataset: { scientificMetadata: { key1: "value1", key2: "value2" } },
        path: "",
        expected: { key1: "value1", key2: "value2" },
      },
      {
        desc: "return entire scientificMetadata when source is 'scientificMetadata'",
        dataset: { scientificMetadata: { key1: "value1", key2: "value2" } },
        path: "scientificMetadata",
        expected: { key1: "value1", key2: "value2" },
      },
      {
        desc: "return nested metadata when valid path is provided",
        dataset: {
          scientificMetadata: {
            sampleProperties: { temperature: "25°C", pressure: "1 atm" },
            otherData: "test",
          },
        },
        path: "scientificMetadata.sampleProperties",
        expected: { temperature: "25°C", pressure: "1 atm" },
      },
      {
        desc: "return nested metadata when path without 'scientificMetadata' prefix is provided",
        dataset: {
          scientificMetadata: {
            sampleProperties: { temperature: "25°C", pressure: "1 atm" },
          },
        },
        path: "sampleProperties",
        expected: { temperature: "25°C", pressure: "1 atm" },
      },
      {
        desc: "return deeply nested metadata",
        dataset: {
          scientificMetadata: {
            experiment: { conditions: { environmental: { humidity: "60%" } } },
          },
        },
        path: "experiment.conditions.environmental",
        expected: { humidity: "60%" },
      },
      {
        desc: "return null when path does not exist",
        dataset: {
          scientificMetadata: { sampleProperties: { temperature: "25°C" } },
        },
        path: "nonExistentPath",
        expected: null,
      },
      {
        desc: "return null when partial path exists but final key does not",
        dataset: {
          scientificMetadata: { sampleProperties: { temperature: "25°C" } },
        },
        path: "sampleProperties.nonExistentKey",
        expected: null,
      },
      {
        desc: "return null when path leads to non-object value",
        dataset: {
          scientificMetadata: { sampleProperties: { temperature: "25°C" } },
        },
        path: "sampleProperties.temperature",
        expected: null,
      },
      {
        desc: "return null when path leads to null value",
        dataset: { scientificMetadata: { sampleProperties: null } },
        path: "sampleProperties",
        expected: null,
      },
      {
        desc: "return null when path leads to undefined value",
        dataset: { scientificMetadata: { sampleProperties: undefined } },
        path: "sampleProperties",
        expected: null,
      },
      {
        desc: "handle array values correctly",
        dataset: {
          scientificMetadata: {
            measurements: [
              { value: 1, unit: "cm" },
              { value: 2, unit: "cm" },
            ],
          },
        },
        path: "measurements",
        expected: [
          { value: 1, unit: "cm" },
          { value: 2, unit: "cm" },
        ],
      },
      {
        desc: "handle empty object values",
        dataset: { scientificMetadata: { emptySection: {} } },
        path: "emptySection",
        expected: {},
      },
    ];

    testCases.forEach(({ desc, dataset, path, expected }) => {
      it(`should ${desc}`, () => {
        expect(adapter.getScientificMetadata(dataset, path)).toEqual(expected);
      });
    });
  });

  describe("emptyMetadataTable", () => {
    it("should return true when hideEmptyMetadataTable is not configured", () => {
      expect(adapter.emptyMetadataTable({ pid: "test" } as any)).toBeTrue();
    });

    it("should return false when hideEmptyMetadataTable is set and metadata is empty", () => {
      const hidingAdapter = new DatasetDetailsAdapter(
        router as unknown as Router,
        snackBar as unknown as MatSnackBar,
        {
          getConfig: () => ({ hideEmptyMetadataTable: true }),
        } as unknown as AppConfigService,
      );
      expect(
        hidingAdapter.emptyMetadataTable({ pid: "test" } as any),
      ).toBeFalse();
      expect(
        hidingAdapter.emptyMetadataTable({
          scientificMetadata: { key: "value" },
        } as any),
      ).toBeTrue();
    });
  });
});

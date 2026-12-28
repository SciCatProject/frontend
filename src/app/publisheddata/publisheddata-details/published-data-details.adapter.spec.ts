import { Router } from "@angular/router";
import { Store } from "@ngrx/store";

import { AppConfigService } from "app-config.service";
import {
  amendPublishedDataAction,
  fetchRelatedDatasetsAndAddToBatchAction,
  publishPublishedDataAction,
  registerPublishedDataAction,
} from "state-management/actions/published-data.actions";

import { PublishedDataDetailsAdapter } from "./published-data-details.adapter";

describe("PublishedDataDetailsAdapter", () => {
  let adapter: PublishedDataDetailsAdapter;
  let store: { dispatch: jasmine.Spy };
  const router = {
    navigateByUrl: jasmine.createSpy("navigateByUrl"),
    parseUrl: jasmine.createSpy("parseUrl").and.callFake((url: string) => url),
    serializeUrl: jasmine
      .createSpy("serializeUrl")
      .and.callFake((url: string) => url),
  };

  const getConfig = () => ({ landingPage: "https://landing.example/" });

  beforeEach(() => {
    store = { dispatch: jasmine.createSpy("dispatch") };
    adapter = new PublishedDataDetailsAdapter(
      store as unknown as Store,
      router as unknown as Router,
      { getConfig } as unknown as AppConfigService,
    );
  });

  describe("getValue", () => {
    it("should resolve dot-path sources", () => {
      const entity = { metadata: { publicationYear: 2024 } } as any;
      expect(adapter.getValue(entity, "metadata.publicationYear")).toBe(2024);
    });

    it("should compute landingPageUrl from the landingPage config and the doi", () => {
      const entity = { doi: "10.123/abc" } as any;
      expect(adapter.getValue(entity, "landingPageUrl")).toBe(
        "https://landing.example/10.123%2Fabc",
      );
    });

    it("should return null for landingPageUrl when landingPage is not configured", () => {
      const noLanding = new PublishedDataDetailsAdapter(
        store as unknown as Store,
        router as unknown as Router,
        { getConfig: () => ({}) } as unknown as AppConfigService,
      );
      expect(
        noLanding.getValue({ doi: "10.123/abc" } as any, "landingPageUrl"),
      ).toBeNull();
    });

    it("should expose registeredTime only when status is registered", () => {
      const entity = {
        status: "registered",
        registeredTime: "2024-01-01",
      } as any;
      expect(adapter.getValue(entity, "registeredTime")).toBe("2024-01-01");
      expect(
        adapter.getValue(
          { ...entity, status: "public" } as any,
          "registeredTime",
        ),
      ).toBeNull();
    });
  });

  describe("formatValue", () => {
    it("should join creator names", () => {
      const entity = {
        metadata: {
          creators: [{ name: "Alice" }, { name: "Bob" }],
        },
      } as any;
      expect(
        adapter.formatValue(entity, { source: "metadata.creators" } as any, [
          { name: "Alice" },
          { name: "Bob" },
        ]),
      ).toBe("Alice, Bob");
    });

    it("should join contributor names and skip entries without a name", () => {
      expect(
        adapter.formatValue(
          {} as any,
          { source: "metadata.contributors" } as any,
          [{ name: "Carol" }, {}, "Dave"],
        ),
      ).toBe("Carol, Dave");
    });

    it("should return undefined for other sources so the engine default applies", () => {
      expect(
        adapter.formatValue({} as any, { source: "title" } as any, "hello"),
      ).toBeUndefined();
    });
  });

  describe("getInternalLinkItems", () => {
    it("should map datasetPids to id/label items", () => {
      const entity = { datasetPids: ["pid1", "pid2"] } as any;
      expect(adapter.getInternalLinkItems(entity, "datasetPids")).toEqual([
        { id: "pid1", label: "pid1" },
        { id: "pid2", label: "pid2" },
      ]);
    });

    it("should return an empty array when the source is missing", () => {
      expect(adapter.getInternalLinkItems({} as any, "datasetPids")).toEqual(
        [],
      );
    });
  });

  describe("onInternalLink", () => {
    beforeEach(() => {
      spyOn(window, "open");
    });

    it("should open the dataset page for datasetPids", () => {
      adapter.onInternalLink("datasetPids", "pid with spaces");
      expect(window.open).toHaveBeenCalledWith(
        "/datasets/pid%20with%20spaces",
        "_blank",
        "noopener",
      );
    });

    it("should do nothing for unknown link types", () => {
      adapter.onInternalLink("somethingElse", "x");
      expect(window.open).not.toHaveBeenCalled();
    });
  });

  describe("getActions", () => {
    const entity = {
      doi: "10.123/abc",
      status: "private",
      datasetPids: ["pid1"],
    } as any;

    it("should only show publish when logged in and private", () => {
      const actions = adapter.getActions(entity, {
        user: { id: "u1" },
        userGroups: [],
        isAdmin: false,
      });
      const byId = Object.fromEntries(actions.map((a) => [a.id, a]));
      expect(byId["publish"].visible).toBeTrue();
      expect(byId["register"].visible).toBeFalse();
      expect(byId["amend"].visible).toBeFalse();
      expect(byId["editDatasetList"].visible).toBeTrue();
      expect(byId["edit"].visible).toBeTrue();
    });

    it("should only show register when logged in and public", () => {
      const actions = adapter.getActions(
        { ...entity, status: "public" } as any,
        { user: { id: "u1" }, userGroups: [], isAdmin: false },
      );
      const byId = Object.fromEntries(actions.map((a) => [a.id, a]));
      expect(byId["register"].visible).toBeTrue();
      expect(byId["publish"].visible).toBeFalse();
      expect(byId["edit"].visible).toBeFalse();
    });

    it("should show edit for public records only to admins", () => {
      const publicEntity = { ...entity, status: "public" } as any;
      const adminActions = adapter.getActions(publicEntity, {
        user: { id: "u1" },
        userGroups: ["admin"],
        isAdmin: true,
      });
      const userActions = adapter.getActions(publicEntity, {
        user: { id: "u1" },
        userGroups: [],
        isAdmin: false,
      });
      expect(adminActions.find((a) => a.id === "edit").visible).toBeTrue();
      expect(userActions.find((a) => a.id === "edit").visible).toBeFalse();
    });

    it("should hide workflow actions when logged out", () => {
      const actions = adapter.getActions(entity, {
        user: undefined,
        userGroups: [],
        isAdmin: false,
      });
      const byId = Object.fromEntries(actions.map((a) => [a.id, a]));
      expect(byId["publish"].visible).toBeFalse();
      expect(byId["editDatasetList"].visible).toBeTrue();
    });

    it("should dispatch publishPublishedDataAction on publish", () => {
      const actions = adapter.getActions(entity, {
        user: { id: "u1" },
        userGroups: [],
        isAdmin: false,
      });
      actions.find((a) => a.id === "publish").handler();
      expect(store.dispatch).toHaveBeenCalledWith(
        publishPublishedDataAction({ doi: "10.123/abc" }),
      );
    });

    it("should ask for confirmation before registering", () => {
      spyOn(window, "confirm").and.returnValue(true);
      const actions = adapter.getActions(
        { ...entity, status: "public" } as any,
        { user: { id: "u1" }, userGroups: [], isAdmin: false },
      );
      actions.find((a) => a.id === "register").handler();
      expect(store.dispatch).toHaveBeenCalledWith(
        registerPublishedDataAction({ doi: "10.123/abc" }),
      );
    });

    it("should not register when the confirmation is cancelled", () => {
      spyOn(window, "confirm").and.returnValue(false);
      const actions = adapter.getActions(
        { ...entity, status: "public" } as any,
        { user: { id: "u1" }, userGroups: [], isAdmin: false },
      );
      actions.find((a) => a.id === "register").handler();
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it("should dispatch amendPublishedDataAction on amend", () => {
      const actions = adapter.getActions(
        { ...entity, status: "registered" } as any,
        { user: { id: "u1" }, userGroups: [], isAdmin: false },
      );
      actions.find((a) => a.id === "amend").handler();
      expect(store.dispatch).toHaveBeenCalledWith(
        amendPublishedDataAction({ doi: "10.123/abc" }),
      );
    });

    it("should dispatch fetchRelatedDatasetsAndAddToBatchAction on editDatasetList", () => {
      const actions = adapter.getActions(entity, {
        user: undefined,
        userGroups: [],
        isAdmin: false,
      });
      actions.find((a) => a.id === "editDatasetList").handler();
      expect(store.dispatch).toHaveBeenCalledWith(
        fetchRelatedDatasetsAndAddToBatchAction({
          datasetPids: ["pid1"],
          publishedDataDoi: "10.123/abc",
        }),
      );
    });

    it("should navigate to the edit page on edit", () => {
      const actions = adapter.getActions(entity, {
        user: { id: "u1" },
        userGroups: [],
        isAdmin: false,
      });
      actions.find((a) => a.id === "edit").handler();
      expect(router.navigateByUrl).toHaveBeenCalledWith(
        "/publishedDatasets/10.123%2Fabc/edit",
      );
    });

    it("should carry the expected selectors on the actions", () => {
      const actions = adapter.getActions(entity, {
        user: { id: "u1" },
        userGroups: [],
        isAdmin: true,
      });
      const byId = Object.fromEntries(actions.map((a) => [a.id, a]));
      expect(byId["publish"].dataCy).toBe("publishButton");
      expect(byId["register"].dataCy).toBe("registerButton");
      expect(byId["editDatasetList"].dataCy).toBe("editDatasetList");
      expect(byId["editDatasetList"].buttonStyle).toBe("stroked");
      expect(byId["edit"].buttonId).toBe("editBtn");
      expect(byId["edit"].buttonClass).toBe("edit-button");
    });
  });
});

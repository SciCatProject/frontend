import { testData } from "../../fixtures/testData";
import { replacementActions } from "../../support/published-data-actions";

describe("Datasets general", () => {
  const title = "publishedDataTitle";
  const abstract = "publishedDataAbstract";
  const userPublishedDataTitle = "userSpecificPublishedDataTitle";
  const userPublishedDataAbstract = "userSpecificPublishedDataAbstract";
  beforeEach(() => {
    cy.login(Cypress.env("username"), Cypress.env("password"));
    cy.readFile("CI/e2e/frontend.config.e2e.json").then((base) => {
      cy.intercept("GET", "**/admin/config", {
        body: {
          ...base,
          publishedDataLegacyActionsEnabled: false,
          publishedDataActionsEnabled: true,
          publishedDataActions: replacementActions(),
        },
      });
    });
  });

  after(() => {
    cy.removeDatasets();
  });

  describe("Published data creation, update and registration", () => {
    it("should be able to create new published data in private state", () => {
      cy.createDataset({ type: "raw" });

      cy.visit("/datasets");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type("Cypress");
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get(".dataset-table mat-row input[type='checkbox']").first().click();

      cy.get("#addToBatchButton").click();

      cy.get("#cartOnHeaderButton").click();

      cy.get("#publishButton").click();

      cy.get("#titleInput").type(title);

      cy.get("#abstractInput").type(abstract);

      cy.get("#saveAndContinueButton").click();

      cy.get("#doiRow").should("exist");

      cy.get("[data-cy='status']").contains("private");
    });

    it("should prevent leaving published data form unsaved", () => {
      cy.createDataset({ type: "raw" });

      cy.visit("/datasets");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type("Cypress");
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get(".dataset-table mat-row input[type='checkbox']").first().click();

      cy.get("#addToBatchButton").click();

      cy.get("#cartOnHeaderButton").click();

      cy.get("#publishButton").click();

      cy.get("#titleInput").type(title);

      cy.get("#abstractInput").type(abstract);

      cy.get("#cancelButton").click();

      cy.on("window:confirm", (str) => {
        expect(str).to.equal(
          "You have unsaved changes. Press Cancel to go back and save these changes, or OK to leave without saving.",
        );

        return false;
      });

      cy.get("#saveButton").click();

      cy.get("#cancelButton").click();

      cy.get('[data-cy="batch-table"] mat-row').should("exist");
    });

    // TODO: Skipping this test due to flakiness. To be fixed in future.
    it.skip("should be able to edit dataset list after creating the published data - 1", () => {
      const testDatasetName1 = "Test_Published_Dataset_1";
      const testDatasetName2 = "Test_Published_Dataset_2";
      cy.createDataset({ type: "raw", datasetName: testDatasetName1 });
      cy.createDataset({ type: "raw", datasetName: testDatasetName2 });

      cy.visit("/datasets");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(testDatasetName2);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get(".dataset-table mat-row input[type='checkbox']").first().click();

      cy.get("#addToBatchButton").click();

      cy.get("#cartOnHeaderButton").click();

      cy.get("#publishButton").click();

      cy.get("#titleInput").type(title);

      cy.get("#abstractInput").type(abstract);

      cy.get("#saveButton").click();

      cy.get("#cancelButton").click();

      cy.get('[data-cy="batch-table"] mat-row').should("exist");

      cy.visit("/datasets");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(testDatasetName1);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get(".dataset-table mat-row input[type='checkbox']").first().click();

      cy.get("#addToBatchButton").click();

      cy.get("#cartOnHeaderButton").click();

      cy.finishedLoading();

      cy.get('[data-cy="batch-table"] mat-row').its("length").should("eq", 2);

      cy.get("#saveChangesButton").click();

      cy.get('[data-cy="editPublishedDataForm"]').should("exist");
      cy.get("#titleInput").should("have.value", title);
      cy.get("#abstractInput").should("have.value", abstract);
    });

    it("other users should not be able to see private published data that they do not own", () => {
      cy.login(Cypress.env("guestUsername"), Cypress.env("guestPassword"));

      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(title);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table").should(
        "not.contain",
        title,
      );
    });

    it("should not be able to publish invalid private published data", () => {
      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(title);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table mat-row")
        .contains(title)
        .first()
        .click();

      cy.get('[data-cy="status"]').contains("private");

      cy.intercept("POST", "**/api/v4/publisheddata/*/publish").as(
        "publishInvalidData",
      );
      cy.contains("configurable-action button", "Publish")
        .should("be.enabled")
        .click();

      cy.wait("@publishInvalidData")
        .its("response.statusCode")
        .should("eq", 400);
      cy.get(".snackbar-error")
        .should("be.visible")
        .and(($snackbar) => {
          expect($snackbar.text().trim()).to.match(
            /^Invalid metadata rejected:/,
          );
        });
      cy.get('[data-cy="status"]').should("contain", "private");
    });

    it("admins should be able to edit their private published data", () => {
      const creatorName = "Creator name";
      const resourceType = "resource type";
      const publisherName = "publisher name";
      const publisherIndetifierScheme = "publisher identifier scheme";
      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(title);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table mat-row")
        .contains(title)
        .first()
        .click();

      cy.get('[data-cy="status"]').contains("private");

      cy.get("#editBtn").click();

      cy.get('[data-cy="editPublishedDataForm"]').should("exist");

      cy.get('[data-cy="metadata"]').click();
      cy.get("jsonforms").should("exist");

      cy.get('[aria-label="Add to Creators button"]').click();

      cy.get('[aria-label="Add to Creators button"]')
        .closest(".expand-panel-array-layout")
        .find('input[id^="#/properties/name"]')
        .first()
        .clear()
        .type(creatorName);

      cy.get('[id="#/properties/resourceType"]').clear().type(resourceType);

      cy.get("label")
        .contains("Publisher")
        .first()
        .closest("mat-card")
        .find('[id="#/properties/name"]')
        .clear()
        .type(publisherName);

      cy.get("label")
        .contains("Publisher")
        .first()
        .closest("mat-card")
        .should("contain", "is a required property");
      cy.get("label")
        .contains("Publisher")
        .first()
        .closest("mat-card")
        .find('input[id="#/properties/publisherIdentifierScheme"]')
        .clear()
        .type(publisherIndetifierScheme);

      cy.get("button.save-and-continue").should("not.be.disabled");

      cy.get("button.save-and-continue").click();

      cy.get('[data-cy="status"]').contains("private");

      cy.get('[data-cy="showHideMetadata"]').click();

      cy.get("ngx-json-viewer section").contains("metadata").click();

      cy.get("ngx-json-viewer section").contains(creatorName);
      cy.get("ngx-json-viewer section").contains(publisherName);
      cy.get("ngx-json-viewer section").contains(publisherIndetifierScheme);
      cy.get("ngx-json-viewer section").contains(resourceType);
    });

    it("should be able to edit dataset list after creating the published data - 2", () => {
      const newDatasetName = "Test dataset name";
      cy.createDataset({ type: "raw", datasetName: newDatasetName });
      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(title);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table mat-row")
        .contains(title)
        .first()
        .click();

      cy.get('[data-cy="status"]').contains("private");

      cy.get('[data-cy="editDatasetList"]').click();

      cy.get('[data-cy="batch-table"] mat-row').should("exist");

      cy.get('button[id="changeSelectionButton"]').click();

      cy.url().should("include", "publishedDatasets");
      cy.url().should("include", "datasetList");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(newDatasetName);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get(".dataset-table mat-row input[type='checkbox']").first().click();

      cy.get("#addToBatchButton").click();

      cy.get("#cartOnHeaderButton").click();

      cy.get('[data-cy="batch-table"] mat-row').its("length").should("eq", 2);

      cy.get("#saveChangesButton").click();
    });

    it("should be able to publish their private published data", () => {
      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(title);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table mat-row")
        .contains(title)
        .first()
        .click();

      cy.get('[data-cy="status"]').contains("private");

      cy.get("configurable-action button").contains("Publish").click();

      cy.get('[data-cy="status"]').contains("public");
    });

    it("should not be able to edit dataset list on a published data that is public", () => {
      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(title);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table mat-row")
        .contains(title)
        .first()
        .click();

      cy.get('[data-cy="status"]').contains("public");

      cy.get("#editDatasetList").should("not.exist");
    });

    it("other users should be able to see public published data that they do not own", () => {
      cy.login(Cypress.env("guestUsername"), Cypress.env("guestPassword"));
      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(title);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table mat-row").should(
        "contain",
        title,
      );
    });

    it.skip("should be able to register their public published data", () => {
      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(title);
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table mat-row")
        .contains(title)
        .first()
        .click();

      cy.get('[data-cy="status"]').contains("public");

      cy.get("configurable-action button").contains("Register").click();
      cy.get("mat-dialog-container").contains("button", "Ok").click();

      cy.get('[data-cy="status"]').contains("registered");
    });

    it("regular users should be able to create and edit their private published data but not after it gets public", () => {
      cy.login(Cypress.env("guestUsername"), Cypress.env("guestPassword"));
      const creatorName = "Creator name";
      const resourceType = "resource type";
      const publisherName = "publisher name";
      const publisherIndetifierScheme = "publisher identifier scheme";
      cy.createDataset({ type: "raw" });

      cy.visit("/datasets");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type("Cypress");
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get(".dataset-table mat-row input[type='checkbox']").first().click();

      cy.get("#addToBatchButton").click();

      cy.get("#cartOnHeaderButton").click();

      cy.get("#publishButton").click();

      cy.get("#titleInput").type(userPublishedDataTitle);

      cy.get("#abstractInput").type(userPublishedDataAbstract);

      cy.get("#saveAndContinueButton").click();

      cy.get("#doiRow").should("exist");

      cy.get("[data-cy='status']").contains("private");

      cy.get("#editBtn").click();

      cy.get('[data-cy="editPublishedDataForm"]').should("exist");

      cy.get('[data-cy="metadata"]').click();
      cy.get("jsonforms").should("exist");

      cy.get('[aria-label="Add to Creators button"]').click();

      cy.get('[aria-label="Add to Creators button"]')
        .closest(".expand-panel-array-layout")
        .find('input[id^="#/properties/name"]')
        .first()
        .clear()
        .type(creatorName);

      cy.get('[id="#/properties/resourceType"]').clear().type(resourceType);

      cy.get("label")
        .contains("Publisher")
        .first()
        .closest("mat-card")
        .find('[id="#/properties/name"]')
        .clear()
        .type(publisherName);

      cy.get("label")
        .contains("Publisher")
        .first()
        .closest("mat-card")
        .should("contain", "is a required property");
      cy.get("label")
        .contains("Publisher")
        .first()
        .closest("mat-card")
        .find('input[id="#/properties/publisherIdentifierScheme"]')
        .clear()
        .type(publisherIndetifierScheme);

      cy.get("button.save-and-continue").should("not.be.disabled");

      cy.get("button.save-and-continue").click();

      cy.get('[data-cy="status"]').contains("private");

      cy.get("configurable-action button").contains("Publish").click();

      cy.get('[data-cy="status"]').contains("public");

      cy.get("#editBtn").should("not.exist");
    });

    it("admins should be able to edit public published data", () => {
      const newCreatorName = "new creator name";
      cy.visit("/publishedDatasets");

      cy.get("app-publisheddata-dashboard mat-table mat-header-row").should(
        "exist",
      );

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type(userPublishedDataTitle);

      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("app-publisheddata-dashboard mat-table mat-row")
        .contains(userPublishedDataTitle)
        .first()
        .click();

      cy.get('[data-cy="status"]').contains("public");

      cy.get("#editBtn").click();

      cy.get('[data-cy="editPublishedDataForm"]').should("exist");

      cy.get('[data-cy="metadata"]').click();
      cy.get("jsonforms").should("exist");

      cy.get("button.save-and-continue").should("not.be.disabled");

      cy.get('[aria-label="Add to Creators button"]')
        .closest(".expand-panel-array-layout")
        .find("mat-accordion")
        .click();

      cy.get('[aria-label="Add to Creators button"]')
        .closest(".expand-panel-array-layout")
        .find('input[id^="#/properties/name"]')
        .first()
        .clear()
        .type(newCreatorName);

      cy.get("button.save-and-continue").should("not.be.disabled");

      cy.get("button.save-and-continue").click();

      cy.get('[data-cy="status"]').contains("public");

      cy.get('[data-cy="showHideMetadata"]').click();

      cy.get("ngx-json-viewer section").contains("metadata").click();
      cy.get("ngx-json-viewer section").contains(newCreatorName);
    });
  });
});

import { testData } from "../../fixtures/testData";

describe("Datasets general", () => {
  beforeEach(() => {
    cy.login(Cypress.env("username"), Cypress.env("password"));
  });

  afterEach(() => {
    cy.removeDatasets();
  });

  describe("Show dataset table after logout and login", () => {
    it("should be able to see datasets after visiting details page logout and login again", () => {
      const username = Cypress.env("username");
      const password = Cypress.env("password");

      cy.createDataset({ type: "raw" });

      cy.visit("/datasets");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type("Cypress");
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("mat-row").contains("Cypress Dataset").click();

      cy.get('[data-cy="edit-general-information"]').should("exist");

      cy.get(".user-button").should("contain.text", username).click();

      cy.get("[data-cy=logout-button]").click();

      cy.finishedLoading();

      cy.get("login-form").should("exist");

      cy.reload();
      // Without reloading, the user will land on last visited page before logout
      // i.e. the dataset detail page, because the login page "remembers" the previousRoute.

      cy.url().should("include", "/login");

      cy.get('mat-tab-group [role="tab"]').contains("Local").click();

      cy.get("#usernameInput").type(username).should("have.value", username);
      cy.get("#passwordInput").type(password).should("have.value", password);

      cy.get("button[type=submit]").click();

      cy.url().should("include", "/datasets");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get("mat-row").contains("Cypress Dataset").click();
    });
  });

  describe("Proposal connection and link from dataset details", () => {
    it("should be able to see and click proposal connection link from dataset details page", () => {
      const proposalId = Math.floor(100000 + Math.random() * 900000).toString();
      cy.createProposal({ ...testData.proposal, proposalId });
      cy.createDataset({
        type: "raw",
        dataFileSize: "small",
        proposalIds: [proposalId],
      });
      cy.visit("/datasets");

      cy.get(".dataset-table mat-table mat-header-row").should("exist");

      cy.finishedLoading();

      cy.get('[data-cy="text-search"]').clear().type("Cypress");
      cy.get('[data-cy="search-button"]').click();

      cy.isLoading();

      cy.get("mat-row").contains("Cypress Dataset").click();

      cy.get('[data-cy="edit-general-information"]').should("exist");

      cy.contains(testData.proposal.title).click();

      cy.url().should("include", "/proposals");

      cy.contains(testData.proposal.title);

      cy.login(
        Cypress.env("secondaryUsername"),
        Cypress.env("secondaryPassword"),
      );

      cy.deleteProposal(proposalId);
    });
  });

  describe("Dataset page filter and scientific condition UI test", () => {
    beforeEach(() => {
      cy.createDataset({
        type: "raw",
        dataFileSize: "small",
        scientificMetadata: {
          extra_entry_end_time: { type: "number", value: 2, unit: "" },
          temperature: {
            type: "number",
            value: 25,
            unit: "celsius",
            human_name: "Temperature Human Name",
          },
          test_number: { type: "number", value: 5, unit: "km" },
          test_string: { type: "string", value: "hello", unit: "" },
        },
        isPublished: true,
      });
    });

    it("should not be able to add duplicated conditions ", () => {
      cy.visit("/datasets");

      cy.get(".user-button").click();

      cy.get("[data-cy=logout-button]").click();

      cy.finishedLoading();

      cy.visit("/datasets");

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("extra_entry_end_time");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("mat-select").click();
        });

      cy.get("mat-option").contains(">").click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("1");
        });

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("extra_entry_end_time");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".snackbar-warning")
        .should("contain", "Field already used")
        .contains("Close")
        .click();
    });

    it("should be able to manage conditions using expansion panels", () => {
      cy.visit("/datasets");

      cy.get(".user-button").click();

      cy.get("[data-cy=logout-button]").click();

      cy.finishedLoading();

      cy.visit("/datasets");

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("extra_entry_end_time");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      // expand the condition
      cy.get(".condition-panel").first().click();
      // change operator
      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("mat-select").click();
        });

      cy.get("mat-option").contains("<").click();

      // change value
      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("3");
        });

      // disable the condition
      cy.get("mat-slide-toggle").click();
      cy.get(".condition-panel").should("have.class", "disabled");

      // enable it again
      cy.get("mat-slide-toggle").click();

      // remove the condition
      cy.get('[data-cy="remove-condition-button"]').click();

      cy.get('[data-cy="scientific-condition-filter-list"]')
        .find(".condition-panel")
        .should("have.length", 0);
    });

    it("should search by human name", () => {
      cy.visit("/datasets");

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("Temperature Human Name");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get('[data-cy="remove-condition-button"]').click();
    });

    it("should search by metadata name", () => {
      cy.visit("/datasets");

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("temperature");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get('[data-cy="remove-condition-button"]').click();
    });

    it("should be able to add a field outside the capped list", () => {
      cy.visit("/datasets");

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("invalid_field_name");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get('[data-cy="remove-condition-button"]').click();
    });

    it("should display equal sign in condition preview", () => {
      cy.visit("/datasets");

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("test_number");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("mat-select").click();
        });

      cy.get("mat-option").contains("is equal to").click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("5");
          cy.get("input[matInput]").eq(1).clear().type("km");
        });

      cy.get(".condition-panel")
        .first()
        .find("mat-panel-title")
        .should("contain", "=")
        .and("contain", "5");

      cy.get('[data-cy="remove-condition-button"]').click();
    });

    it("should display range values correctly when switching from equal to", () => {
      cy.visit("/datasets");

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("test_number");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("mat-select").click();
        });

      cy.get("mat-option").contains("is equal to").click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("abcdefgh");
        });

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("mat-select").click();
        });

      cy.get("mat-option").contains("is in range").click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("6");
          cy.get("input[matInput]").eq(1).clear().type("10");
        });

      // Verify that condition does not show all dataset when wrong range is given

      cy.get(".condition-panel")
        .first()
        .find("mat-panel-title")
        .should("contain", "6")
        .and("contain", "<->")
        .and("contain", "10");

      cy.get('[data-cy="filter-search-button"]').click();

      cy.get(".dataset-table mat-table").should("exist");

      cy.get('[data-cy="remove-condition-button"]').click();
    });

    it("should be able to add a condition with range values that contains decimals", () => {
      cy.visit("/datasets");

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("temperature");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("mat-select").click();
        });

      cy.get("mat-option").contains("is in range").click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("24.5");
          cy.get("input[matInput]").eq(1).clear().type("25.5");
          cy.get("input[matInput]").eq(2).clear().type("celsius");
        });

      cy.get('[data-cy="filter-search-button"]').click();

      cy.get(".dataset-table mat-table").should("exist");

      cy.get('[data-cy="remove-condition-button"]').click();
    });

    it("should search a metadata key when pressing Enter", () => {
      cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
        const testConfig = {
          ...baseConfig,
          autoApplyFilters: true,
        };
        cy.intercept("GET", "**/admin/config", testConfig).as("getConfig");
      });

      cy.visit("/datasets");
      cy.wait("@getConfig", { timeout: 20000 });
      cy.finishedLoading();

      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("extra_entry_end_time{enter}");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get('[data-cy="remove-condition-button"]').click();
    });
  });

  describe("Units options in condition panel units dropdown", () => {
    beforeEach(() => {
      cy.createDataset({
        type: "raw",
        datasetName: testData.rawDataset.datasetName,
        dataFileSize: "small",

        scientificMetadata: {
          outgassing_values_after_1h: {
            type: "quantity",
            value: 2,
            unit: "mbar l/s/cm^2",
          },
        },
        isPublished: true,
      });
      cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
        const testConfig = {
          ...baseConfig,
          defaultDatasetsListSettings: {
            ...baseConfig.defaultDatasetsListSettings,
            conditions: [
              {
                condition: {
                  lhs: "outgassing_values_after_1h",
                  relation: "GREATER_THAN",
                  rhs: 1,
                  unit: "",
                  unitsOptions: [
                    "mbar l/s/cm^2",
                    "Pa m^3/s/m^2",
                    "bar m^3/s/m^2",
                  ],
                },
                enabled: false,
              },
            ],
          },
        };

        cy.intercept("GET", "**/admin/config", testConfig).as("getConfig");
      });
      cy.visit("/datasets");
      cy.wait("@getConfig", { timeout: 20000 });
      cy.finishedLoading();
    });

    it("should display limited options in units dropdown", () => {
      cy.get(".condition-panel").first().click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").last().click();
        });

      cy.get("mat-option").eq(0).should("contain.text", "mbar l/s/cm^2");
      cy.get("mat-option").eq(1).should("contain.text", "Pa m^3/s/m^2");
      cy.get("mat-option").eq(2).should("contain.text", "bar m^3/s/m^2");

      cy.get("mat-option").eq(0).click();

      cy.get("mat-slide-toggle").click();

      cy.get('[data-cy="filter-search-button"]').click();

      cy.get(".condition-panel").first().click();

      cy.get('[data-cy="remove-condition-button"]').click();
    });
  });

  describe("Pre-configured filters test", () => {
    beforeEach(() => {
      cy.clearCookies();
      cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
        const testConfig = {
          ...baseConfig,
          defaultDatasetsListSettings: {
            ...baseConfig.defaultDatasetsListSettings,
            filters: [
              {
                key: "type",
                label: "Type",
                type: "multiSelect",
                description: "Filter by dataset type",
                enabled: true,
              },
              {
                key: "keywords",
                label: "Keyword",
                type: "multiSelect",
                description: "Filter by keywords in the dataset",
                enabled: false,
              },
            ],
          },
        };

        cy.intercept("GET", "**/admin/config", testConfig).as("getConfig");
      });

      cy.visit("/datasets");
      cy.wait("@getConfig");
      cy.finishedLoading();
    });

    it("should automatically apply pre-configured filters from config", () => {
      cy.get('[data-cy="shared-filter-form"]').should("contain", "Type");
      cy.get('[data-cy="shared-filter-form"]').should(
        "not.contain",
        "Location",
      );
    });

    it("should hide disabled filters in the list", () => {
      cy.get('[data-cy="shared-filter-form"]').should("not.contain", "Keyword");
      cy.get('[data-cy="shared-filter-form"]').should("contain", "Type");
    });
  });

  describe("Pre-configured conditions test", () => {
    beforeEach(() => {
      cy.createDataset({
        type: "raw",
        dataFileSize: "small",
        scientificMetadata: {
          extra_entry_end_time: { type: "number", value: 2, unit: "" },
        },
        isPublished: true,
      });

      cy.clearCookies();

      cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
        const testConfig = {
          ...baseConfig,
          defaultDatasetsListSettings: {
            ...baseConfig.defaultDatasetsListSettings,
            conditions: [
              {
                condition: {
                  lhs: "extra_entry_end_time",
                  relation: "GREATER_THAN",
                  rhs: 1,
                  unit: "",
                },
                enabled: true,
              },
            ],
          },
        };

        cy.intercept("GET", "**/admin/config", testConfig).as("getConfig");
      });

      cy.visit("/datasets");
      cy.wait("@getConfig", { timeout: 20000 });

      cy.finishedLoading();
    });

    it("should check if pre-configured conditions are applied", () => {
      cy.scrollTo("bottom");
      cy.get('[data-cy="scientific-condition-filter-list"] .condition-panel')
        .should("contain.text", "extra_entry_end_time")
        .and("contain.text", ">")
        .and("contain.text", "1");

      cy.get(".dataset-table mat-table").should("exist");
      cy.get(".dataset-table mat-row").first().click();
      cy.get(".metadataTable", { timeout: 10000 }).scrollIntoView();

      cy.get(".metadataTable mat-row .mat-column-value label")
        .invoke("text")
        .then((valueText) => {
          const value = parseFloat(valueText.trim());
          expect(value).to.be.greaterThan(1);
        });

      cy.visit("/datasets");

      cy.finishedLoading();

      cy.get(".condition-panel").first().click();
      cy.get('[data-cy="remove-condition-button"]').click();
    });
  });

  describe("Dataset filter end date auto-set", () => {
    it("should set end date to today if only start date is provided", () => {
      cy.createDataset({
        type: "raw",
        creationTime: "2025-10-08T15:00:00.000Z",
      });
      cy.visit("/datasets");

      cy.get('[data-cy="creation-time-begin"]').type("2025-10-07");

      cy.get('[data-cy="filter-search-button"]').click();

      cy.get(".dataset-table mat-row")
        .contains("Cypress Dataset")
        .should("exist");
    });
  });

  it("matches string and boolean metadata values in an equality condition", () => {
    const fixtures = [
      ["Cypress flag string true", "true"],
      ["Cypress flag boolean true", true],
      ["Cypress flag string false", "false"],
      ["Cypress flag boolean false", false],
    ];
    fixtures.forEach(([datasetName, value]) => {
      cy.createDataset({
        datasetName,
        scientificMetadata: { cypress_flag: { value, unit: "" } },
      });
    });

    cy.visit("/datasets");
    cy.finishedLoading();
    cy.get('[data-cy="add-condition-button"]').click();
    cy.get('input[name="lhs"]').type("cypress_flag");
    cy.get("mat-dialog-container").find('button[type="submit"]').click();
    cy.contains(
      ".condition-panel mat-expansion-panel-header",
      "cypress_flag",
    ).click();
    cy.get(".condition-panel mat-select").click();
    cy.contains("mat-option", "is equal to").click();

    ["false", "true"].forEach((literal) => {
      cy.get(".condition-panel input[matInput]").first().clear().type(literal);
      cy.get('[data-cy="filter-search-button"]').click();

      cy.get(".dataset-table mat-row").should("have.length", 2);
      cy.contains(
        ".dataset-table mat-row",
        `Cypress flag string ${literal}`,
      ).should("exist");
      cy.contains(
        ".dataset-table mat-row",
        `Cypress flag boolean ${literal}`,
      ).should("exist");
      cy.get(".dataset-table .mat-mdc-paginator-range-label")
        .first()
        .should("contain.text", "of 2");
    });

    cy.get('[data-cy="remove-condition-button"]').click();
  });

  describe("Scientific notation in condition panel test", () => {
    beforeEach(() => {
      cy.createDataset({
        type: "raw",
        dataFileSize: "small",
        scientificMetadata: {
          extra_entry_end_time: { type: "number", value: 310000, unit: "" },
        },
        isPublished: true,
      });

      cy.visit("/datasets");
    });
    it("should be able to add condition with scientific notation value", () => {
      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("extra_entry_end_time");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("mat-select").click();
        });

      cy.get("mat-option").contains("=").click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("3.1e4");
        });

      cy.get('[data-cy="filter-search-button"]').click();

      cy.get(".dataset-table mat-table").should("exist");

      cy.get('[data-cy="remove-condition-button"]').click();
    });
  });

  describe("Datasets collapsible filters", () => {
    beforeEach(() => {
      cy.clearLocalStorage();
      cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
        const testConfig = {
          ...baseConfig,
          defaultDatasetsListSettings: {
            ...baseConfig.defaultDatasetsListSettings,
            filters: [
              {
                key: "type",
                label: "Type",
                type: "checkbox",
                description: "Filter by dataset type",
                enabled: true,
              },
              {
                key: "keywords",
                label: "Keyword",
                type: "checkbox",
                description: "Filter by keywords in the dataset",
                enabled: false,
              },
            ],
          },
        };
        cy.intercept("GET", "**/admin/config", testConfig).as("getConfig");
      });

      cy.createDataset({ type: "raw" });

      cy.visit("/datasets");

      cy.wait("@getConfig", { timeout: 20000 });

      cy.finishedLoading();
    });

    it("should collapse and expand checkbox filters", () => {
      cy.get(".collapsible-filter-wrapper .icon-collapse").first().click();

      cy.get(".collapsible-filter-wrapper .checkbox-list")
        .first()
        .should("not.be.visible");

      cy.get(".collapsible-filter-wrapper .icon-collapse").first().click();

      cy.get(".collapsible-filter-wrapper .checkbox-list")
        .first()
        .should("be.visible");
    });
  });

  describe("Conditions in multiple pages", () => {
    it("should preverse dataset conditions when clearing sample conditions", () => {
      cy.createDataset({
        type: "raw",
        scientificMetadata: {
          extra_entry_end_time: { type: "number", value: 5, unit: "" },
        },
      });
      const sampleId = Math.floor(100000 + Math.random() * 900000).toString();
      cy.createSample({ ...testData.sample, sampleId });

      cy.visit("/datasets");
      cy.finishedLoading();

      cy.get('[data-cy="add-condition-button"]').click();
      cy.get('input[name="lhs"]').type("extra_entry_end_time");
      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").should("have.length", 1);

      cy.visit("/samples");
      cy.finishedLoading();

      cy.get('[data-cy="add-condition-button"]').click();
      cy.get('input[name="lhs"]').type("test_characteristic");
      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").should("have.length", 1);

      cy.get(".condition-panel").first().click();
      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("10");
        });
      cy.get('[data-cy="samples-filters-search-button"]').click();

      // Clear conditions on samples page
      cy.get('[data-cy="samples-filters-clear-button"]').click();

      cy.get(".condition-panel").should("have.length", 0);

      // Navigate back to datasets and verify condition is still there
      cy.visit("/datasets");
      cy.finishedLoading();

      cy.get(".condition-panel").should("have.length", 1);
      cy.get(".condition-panel").should("contain.text", "extra_entry_end_time");

      cy.get(".condition-panel").first().click();
      cy.get('[data-cy="remove-condition-button"]').click();
    });
    afterEach(() => {
      cy.removeSamples();
    });
  });

  describe("Condition value persistence after navigation", () => {
    beforeEach(() => {
      cy.createDataset({
        type: "raw",
        dataFileSize: "small",
        scientificMetadata: {
          run_number: { type: "number", value: 76129, unit: "" },
        },
      });
      cy.visit("/datasets");
    });

    it("should persist condition values after navigating away and back", () => {
      cy.get('[data-cy="scientific-condition-filter-list"]').within(() => {
        cy.get('[data-cy="add-condition-button"]').click();
      });

      cy.get('input[name="lhs"]').type("run_number");

      cy.get("mat-dialog-container").find('button[type="submit"]').click();

      cy.get(".condition-panel").first().click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("mat-select").click();
        });
      cy.get("mat-option").contains(">").click();

      cy.get(".condition-panel")
        .first()
        .within(() => {
          cy.get("input[matInput]").eq(0).clear().type("19");
        });

      cy.get('[data-cy="filter-search-button"]').click();

      cy.get(".dataset-table mat-row").first().click();

      cy.url().should("include", "/datasets/");
      cy.get("mat-card").should("exist");

      cy.go("back");

      cy.get(".condition-panel")
        .first()
        .find("mat-panel-title")
        .should("contain", ">")
        .and("contain", "19");

      cy.get(".condition-panel").first().click();

      cy.get('[data-cy="remove-condition-button"]').click();
    });
  });

  describe("Auto apply filters", () => {
    beforeEach(() => {
      cy.clearLocalStorage();
      cy.createDataset({ keywords: ["test auto apply"] });
      cy.createDataset({ keywords: ["another keyword"] });
    });

    it("should apply checkbox filters when user clicks", () => {
      cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
        const testConfig = {
          ...baseConfig,
          autoApplyFilters: true,
          defaultDatasetsListSettings: {
            ...baseConfig.defaultDatasetsListSettings,
            filters: [
              {
                key: "keywords",
                label: "Keyword",
                type: "checkbox",
                description: "Filter by keywords in the dataset",
                enabled: true,
              },
            ],
          },
        };

        cy.intercept("GET", "**/admin/config", testConfig).as("getConfig");
      });

      cy.visit("/datasets");
      cy.wait("@getConfig", { timeout: 20000 });
      cy.finishedLoading();

      cy.get(".checkbox-list mat-checkbox")
        .contains(/test auto apply/i)
        .click({ force: true });
    });

    it("should apply typed filters when user presses Enter", () => {
      cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
        const testConfig = {
          ...baseConfig,
          autoApplyFilters: true,
          defaultDatasetsListSettings: {
            ...baseConfig.defaultDatasetsListSettings,
            filters: [
              {
                key: "keywords",
                label: "Keyword",
                type: "multiSelect",
                description: "Filter by keywords in the dataset",
                enabled: true,
              },
            ],
          },
        };

        cy.intercept("GET", "**/admin/config", testConfig).as("getConfig");
      });

      cy.visit("/datasets");
      cy.wait("@getConfig", { timeout: 20000 });
      cy.finishedLoading();

      cy.get("mat-form-field#keywords input.item-input")
        .click()
        .type("test auto apply");
      cy.get("mat-option")
        .contains(/test auto apply/i)
        .click();
      cy.get("mat-form-field#keywords input.item-input")
        .click()
        .type("{enter}");
    });
  });

  describe("Sorting datasets by a column from config", () => {
    beforeEach(() => {
      cy.createDataset({
        type: "raw",
        datasetName: "B DatasetName",
      });
      cy.createDataset({
        type: "raw",
        datasetName: "A DatasetName",
      });
      cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
        const testConfig = {
          ...baseConfig,
          defaultDatasetsListSettings: {
            ...baseConfig.defaultDatasetsListSettings,
            columns: [
              {
                name: "select",
                type: "standard",
                width: 120,
                enabled: true,
              },
              {
                name: "datasetName",
                type: "standard",
                width: 200,
                enabled: true,
                sort: "asc",
              },
            ],
          },
        };

        cy.intercept("GET", "**/admin/config", testConfig).as("getConfig");
        cy.visit("/datasets");
        cy.wait("@getConfig", { timeout: 20000 });
        cy.finishedLoading();
      });
    });

    it("should sort datasets by datasetName in asc order from config", () => {
      cy.get(".dataset-table mat-row")
        .first()
        .should("contain", "A DatasetName");
    });
  });
});

import {
  configurableRow,
  legacyRow,
  replacementActions,
} from "../../support/published-data-actions";

// Real-backend rejection coverage, with an isolated record for each UI mode.
// This does not register a DOI or depend on earlier tests creating records.
for (const mode of ["legacy", "configurable"]) {
  describe(`Real backend publication validation: ${mode}`, () => {
    let doi;
    beforeEach(() => {
      doi = undefined;
      cy.login(Cypress.env("username"), Cypress.env("password"));
      cy.getToken().then((token) => {
        cy.request({
          method: "POST",
          url: `${Cypress.env("baseUrlV4")}/publisheddata`,
          headers: { Authorization: token },
          body: {
            title: `Cypress isolated ${mode} ${Date.now()}`,
            abstract: "Invalid metadata rejection test",
            datasetPids: [],
            metadata: {},
          },
        }).then(({ body }) => {
          doi = body.doi;
        });
      });
    });
    afterEach(() => {
      if (!doi) return;
      // CI grants deletion to the archive-manager role, not the admin role.
      cy.login(
        Cypress.env("secondaryUsername"),
        Cypress.env("secondaryPassword"),
      );
      cy.getToken().then((token) => {
        cy.request({
          method: "DELETE",
          url: `${Cypress.env("baseUrlV4")}/publisheddata/${encodeURIComponent(doi)}`,
          headers: { Authorization: token },
        });
      });
    });
    it("rejects invalid metadata and keeps the stored record private", () => {
      cy.readFile("CI/e2e/frontend.config.e2e.json").then((base) => {
        cy.intercept("GET", "**/admin/config", {
          body: {
            ...base,
            publishedDataLegacyActionsEnabled: mode === "legacy",
            publishedDataActionsEnabled: mode === "configurable",
            publishedDataActions: replacementActions(),
          },
        });
        cy.intercept(
          "POST",
          `**/publisheddata/${encodeURIComponent(doi)}/publish`,
        ).as("publish");
        cy.visit(`/publishedDatasets/${encodeURIComponent(doi)}`);
      });
      cy.get('[data-cy="status"]').should("contain.text", "private");
      cy.contains(
        `${mode === "legacy" ? legacyRow : configurableRow} button`,
        "Publish",
      ).click();
      cy.wait("@publish").its("response.statusCode").should("eq", 400);
      cy.get(".snackbar-error").should("be.visible");
      if (mode === "configurable")
        cy.get(".snackbar-error").should(
          "contain.text",
          "Invalid metadata rejected:",
        );
      cy.reload();
      cy.get('[data-cy="status"]').should("contain.text", "private");
    });
  });
}

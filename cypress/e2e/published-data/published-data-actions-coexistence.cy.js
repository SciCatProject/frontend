import {
  configurableRow,
  legacyRow,
  publicationPath,
  visitPublication,
} from "../../support/published-data-actions";

describe("Independent publication action flags", () => {
  for (const legacy of [false, true]) {
    for (const configurable of [false, true]) {
      it(`renders legacy=${legacy}, configurable=${configurable}`, () => {
        visitPublication({ legacy, configurable });
        cy.get(legacyRow).should(legacy ? "be.visible" : "not.exist");
        cy.get(configurableRow).should(
          configurable ? "be.visible" : "not.exist",
        );
      });
    }
  }
  it("preserves an explicitly empty action list while legacy controls remain available", () => {
    visitPublication({ legacy: true, actions: [] });
    cy.get(configurableRow).should("not.exist");
    cy.get(`${legacyRow} [data-cy="publishButton"]`).should("be.enabled");
  });
  for (const row of [legacyRow, configurableRow]) {
    it(`locks both control sets while ${row} submits and reconciles`, () => {
      const state = visitPublication({ legacy: true });
      let releasePublish;
      let releaseRefresh;
      let refreshStarted = false;
      const publishGate = new Cypress.Promise((resolve) => {
        releasePublish = resolve;
      });
      const refreshGate = new Cypress.Promise((resolve) => {
        releaseRefresh = resolve;
      });
      cy.intercept(
        { method: "POST", pathname: `${publicationPath}/publish` },
        (request) =>
          publishGate.then(() =>
            request.reply({
              statusCode: 200,
              body: { ...state, status: "public" },
            }),
          ),
      ).as("delayedPublish");
      cy.intercept({ method: "GET", pathname: publicationPath }, (request) => {
        refreshStarted = true;
        return refreshGate.then(() =>
          request.reply({
            statusCode: 200,
            body: { ...state, status: "public" },
          }),
        );
      }).as("reconciledRecord");
      cy.contains(`${row} button`, "Publish").click();
      cy.contains(`${legacyRow} button`, "Publish").should("be.disabled");
      cy.contains(`${configurableRow} button`, "Publish").should("be.disabled");
      cy.then(() => {
        releasePublish();
      });
      cy.wait("@delayedPublish");
      cy.wrap(null).should(() => expect(refreshStarted).to.equal(true));
      // Legacy Publish updates the record from the POST response immediately;
      // configurable Publish updates it on refresh. Either way, every visible
      // transition must stay disabled until the GET response is released.
      for (const controls of [legacyRow, configurableRow]) {
        cy.get(`${controls} button`)
          .should("have.length", 1)
          .and("be.disabled");
      }
      cy.then(() => {
        releaseRefresh();
      });
      cy.wait("@reconciledRecord");
      cy.get('[data-cy="status"]').should("contain.text", "public");
      cy.contains(`${legacyRow} button`, "Register").should("be.enabled");
      cy.contains(`${configurableRow} button`, "Register").should("be.enabled");
      cy.get("@delayedPublish.all").should("have.length", 1);
    });

    it(`sends only one request when clicking ${row} with both control sets enabled`, () => {
      visitPublication({ legacy: true });
      cy.intercept(
        { method: "POST", pathname: `${publicationPath}/publish` },
        { statusCode: 400, body: { message: "Test rejection" } },
      ).as("publish");
      cy.contains(`${row} button`, "Publish").click();
      cy.wait("@publish");
      cy.get(".snackbar-error").should("be.visible");
      cy.get("@publish.all").should("have.length", 1);
    });
  }
});

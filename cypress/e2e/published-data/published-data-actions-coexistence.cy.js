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

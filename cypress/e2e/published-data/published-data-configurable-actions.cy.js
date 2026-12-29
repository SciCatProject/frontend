import {
  configurableRow,
  legacyRow,
  publicationPath,
  visitPublication,
} from "../../support/published-data-actions";

describe("Published-data configurable actions only", () => {
  for (const [status, label] of [
    ["private", "Publish"],
    ["public", "Register"],
    ["registered", "Amend"],
    ["unknown", null],
  ]) {
    it(`offers only the matching transition for ${status}`, () => {
      visitPublication({ status });
      cy.get(legacyRow).should("not.exist");
      cy.get(`${configurableRow} button`).should("have.length", label ? 1 : 0);
      if (label)
        cy.contains(`${configurableRow} button`, label).should("be.enabled");
      cy.get("mat-card configurable-actions").should("not.exist");
      cy.get("mat-button-toggle-group").should("not.exist");
    });
    it(`hides ${status} actions from anonymous users`, () => {
      visitPublication({ status, loggedIn: false });
      cy.get(`${configurableRow} button`).should("not.exist");
      cy.get(legacyRow).should("not.exist");
    });
  }

  for (const [status, label, endpoint, next] of [
    ["private", "Publish", "publish", "public"],
    ["public", "Register", "register", "registered"],
    ["registered", "Amend", "amend", "public"],
  ]) {
    it(`submits one authenticated ${endpoint} request with encoded DOI and refreshes`, () => {
      const state = visitPublication({ status });
      cy.intercept(
        { method: "POST", pathname: `${publicationPath}/${endpoint}` },
        (request) => {
          expect(request.headers.authorization).to.match(/^Bearer\s+\S+/);
          state.status = next;
          request.reply({ body: state });
        },
      ).as("transition");
      cy.contains(`${configurableRow} button`, label).click();
      if (endpoint === "register")
        cy.contains("mat-dialog-container button", "Ok").click();
      cy.wait("@transition");
      cy.get('[data-cy="status"]').should("contain.text", next);
      cy.get("@transition.all").should("have.length", 1);
    });
  }

  it("cancels registration without sending a request", () => {
    visitPublication({ status: "public" });
    const request = cy.stub().as("registrationRequest");
    cy.intercept("POST", "**/publisheddata/*/register", (req) => {
      request();
      req.reply({ statusCode: 500 });
    });
    cy.contains(`${configurableRow} button`, "Register").click();
    cy.contains("mat-dialog-container button", "Cancel").click();
    cy.get("mat-dialog-container").should("not.exist");
    cy.get("@registrationRequest").should("not.have.been.called");
  });

  it("reports invalid metadata with the affected property and remains private", () => {
    visitPublication();
    cy.intercept("POST", "**/publisheddata/*/publish", {
      statusCode: 400,
      body: [
        {
          instancePath: "/creators/0/name",
          keyword: "type",
          message: "must be string",
        },
      ],
    }).as("invalidPublish");
    cy.contains(`${configurableRow} button`, "Publish").click();
    cy.wait("@invalidPublish").its("response.statusCode").should("eq", 400);
    cy.get(".snackbar-error")
      .should("be.visible")
      .and(($bar) => {
        expect($bar.text().trim()).to.match(/^Invalid metadata rejected:/);
        expect($bar.text()).to.contain("metadata.creators[0].name");
      });
    cy.get('[data-cy="status"]').should("contain.text", "private");
  });

  it("wraps on narrow screens and disappears on navigation", () => {
    cy.viewport(375, 812);
    visitPublication();
    cy.get(configurableRow).should("be.visible");
    cy.get("breadcrumb").then(($crumb) => {
      cy.get(configurableRow).then(($row) => {
        expect($row[0].getBoundingClientRect().top).to.be.at.least(
          $crumb[0].getBoundingClientRect().bottom,
        );
        expect($row[0].getBoundingClientRect().right).to.be.at.most(375);
      });
    });
    cy.visit("/publishedDatasets");
    cy.get(configurableRow).should("not.exist");
  });
});

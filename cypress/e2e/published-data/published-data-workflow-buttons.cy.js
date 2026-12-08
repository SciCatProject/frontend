describe("Published-data workflow button configuration", () => {
  const doi = "10.1234/cypress-workflow-buttons";
  const encodedDoi = encodeURIComponent(doi);
  const recordPath = `/api/v4/publisheddata/${encodedDoi}`;
  const pagePath = `/publishedDatasets/${encodedDoi}`;
  const title = "Cypress workflow-button configuration record";
  const group = '[data-cy="publishedDataWorkflowActions"]';
  const buttons = {
    private: '[data-cy="publishButton"]',
    public: '[data-cy="registerButton"]',
    registered: '[data-cy="amendButton"]',
  };
  const settings = [
    { label: "omitted", value: undefined },
    { label: "enabled", value: true },
    { label: "disabled", value: false },
  ];

  function record(status) {
    return {
      doi,
      title,
      status,
      datasetPids: ["cypress-workflow-dataset"],
      metadata: {},
    };
  }

  // Use real application bootstrap/login, but isolate publication data and
  // configuration. No records are created and no DOI service is contacted.
  function visitRecord(setting, status, loggedIn = true) {
    cy.readFile("CI/e2e/frontend.config.e2e.json").then((baseConfig) => {
      const config = {
        ...baseConfig,
        jsonMetadataEnabled: true,
        publishedDataActionsEnabled: false,
      };
      delete config.publishedDataLegacyActionsEnabled;
      if (setting !== undefined) {
        config.publishedDataLegacyActionsEnabled = setting;
      }
      cy.intercept("GET", "**/admin/config", {
        statusCode: 200,
        headers: { "cache-control": "no-store" },
        body: config,
      }).as("workflowConfig");
    });
    cy.intercept(
      { method: "GET", pathname: recordPath },
      { statusCode: 200, body: record(status) },
    ).as("publishedRecord");

    if (loggedIn) {
      cy.login(Cypress.env("username"), Cypress.env("password"));
    } else {
      cy.clearCookies();
      cy.clearLocalStorage();
    }

    cy.visit(pagePath);
    cy.wait("@workflowConfig");
    cy.wait("@publishedRecord");
    cy.get("publisheddata-details").should("be.visible");
    cy.get('[data-cy="status"]').should("contain.text", status);
    cy.contains("publisheddata-details", title).should("be.visible");
    // Ensure anonymous tests cannot pass merely because login is still loading.
    cy.get(loggedIn ? ".user-button" : '[data-cy="login-button"]').should(
      "be.visible",
    );
  }

  for (const setting of settings) {
    describe(`setting ${setting.label}`, () => {
      for (const [status, expectedButton] of Object.entries(buttons)) {
        it(`shows only the ${status} workflow action when allowed`, () => {
          visitRecord(setting.value, status);

          if (setting.value === false) {
            cy.get(group).should("not.exist");
          } else {
            cy.get(group).should("be.visible");
            cy.get(`${group} button`).should("have.length", 1);
          }
          for (const selector of Object.values(buttons)) {
            cy.get(selector).should(
              setting.value !== false && selector === expectedButton
                ? "be.visible"
                : "not.exist",
            );
          }
        });

        it(`hides workflow actions for anonymous users on a ${status} record`, () => {
          visitRecord(setting.value, status, false);

          cy.get(group).should("not.exist");
          for (const selector of Object.values(buttons)) {
            cy.get(selector).should("not.exist");
          }
        });
      }
    });
  }

  it("keeps record information and editing utilities when workflow buttons are disabled", () => {
    const workflowRequest = cy.stub().as("workflowRequest");
    cy.intercept(
      "POST",
      /\/api\/v4\/publisheddata\/.*\/(publish|register|amend)(\?|$)/,
      (request) => {
        workflowRequest(request.url);
        request.reply({
          statusCode: 500,
          body: { message: "Unexpected workflow request" },
        });
      },
    );
    visitRecord(false, "private");

    cy.get(group).should("not.exist");
    cy.get("#doiRow").should("contain.text", doi);
    cy.get("#editBtn").should("be.visible");
    cy.get('[data-cy="editDatasetList"]').should("be.visible");
    cy.get('[data-cy="showHideMetadata"]').should("be.visible").click();
    cy.get("ngx-json-viewer").should("be.visible");
    cy.get("@workflowRequest").should("not.have.been.called");
  });

  it("does not offer workflow actions for an unsupported record status", () => {
    visitRecord(true, "unknown");

    cy.get(`${group} button`).should("not.exist");
  });

  // Exercise the existing click paths without making real publication changes.
  for (const [status, action] of [
    ["private", "publish"],
    ["public", "register"],
    ["registered", "amend"],
  ]) {
    it(`retains the authenticated ${action} POST when enabled`, () => {
      const nextStatus = {
        publish: "public",
        register: "registered",
        amend: "public",
      }[action];
      cy.intercept(
        { method: "POST", pathname: `${recordPath}/${action}` },
        { statusCode: 200, body: record(nextStatus) },
      ).as("workflowAction");
      visitRecord(true, status);
      // Register and Amend explicitly refetch the record after the POST.
      cy.intercept(
        { method: "GET", pathname: recordPath },
        { statusCode: 200, body: record(nextStatus) },
      ).as("refreshedRecord");
      if (action === "register") {
        cy.window().then((window) => {
          cy.stub(window, "confirm")
            .callsFake((message) => {
              expect(message).to.contain("Are you sure you want to register");
              return true;
            })
            .as("registrationConfirmation");
        });
      }

      cy.get(buttons[status]).click();

      cy.wait("@workflowAction").then(({ request }) => {
        expect(request.headers.authorization).to.match(/^Bearer\s+\S+/);
      });
      cy.get("@workflowAction.all").should("have.length", 1);
      cy.get('[data-cy="status"]').should("contain.text", nextStatus);
      cy.get('[data-cy="published-data-configurable-actions"]').should(
        "not.exist",
      );
    });
  }

  it("does not submit registration when its confirmation is cancelled", () => {
    const registerRequest = cy.stub().as("registerRequest");
    cy.intercept(
      { method: "POST", pathname: `${recordPath}/register` },
      (request) => {
        registerRequest();
        request.reply({ statusCode: 200, body: record("registered") });
      },
    );
    visitRecord(true, "public");
    cy.window().then((window) => {
      cy.stub(window, "confirm").returns(false).as("registrationConfirmation");
    });

    cy.get(buttons.public).click();

    cy.get("@registrationConfirmation").should("have.been.calledOnce");
    cy.get('[data-cy="status"]').should("contain.text", "public");
    cy.get("@registerRequest").should("not.have.been.called");
  });
});

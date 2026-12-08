export const publicationDoi = "10.1234/cypress-actions#record";
export const publicationPath = `/api/v4/publisheddata/${encodeURIComponent(publicationDoi)}`;
export const configurableRow =
  '[data-cy="published-data-configurable-actions"]';
export const legacyRow = '[data-cy="publishedDataWorkflowActions"]';

// Explicit replacement recipe: same login/status visibility as the legacy UI.
export function replacementActions() {
  return [
    ["Publish", "private", "publish"],
    ["Register", "public", "register"],
    ["Amend", "registered", "amend"],
  ].map(([label, status, endpoint], index) => ({
    id: `cypress-${endpoint}`,
    label,
    order: index + 1,
    type: endpoint === "register" ? "dialog" : "xhr",
    ...(endpoint === "register"
      ? {
          onSuccess: "xhr",
          dialog: {
            title: "Register published data",
            description: "Registering is irreversible. Continue?",
            fields: [],
          },
        }
      : {}),
    method: "POST",
    url: `{{ @baseUrl }}/api/v4/publisheddata/{{ @encodedDoi }}/${endpoint}`,
    headers: { Authorization: "#tokenBearer" },
    authorization: [],
    variables: {
      baseUrl: "#apiBaseUrl",
      encodedDoi: "#encodedDoi",
      status: "#PublishedData[0]Field[status]",
    },
    hidden: `!#userIsLoggedIn || @status !== '${status}'`,
    enabled: `#userIsLoggedIn && @status === '${status}'`,
  }));
}

export function visitPublication({
  legacy = false,
  configurable = true,
  status = "private",
  loggedIn = true,
  actions = replacementActions(),
} = {}) {
  const state = {
    doi: publicationDoi,
    title: "Isolated publication action test",
    status,
    datasetPids: [],
    metadata: {},
  };
  cy.readFile("CI/e2e/frontend.config.e2e.json").then((base) => {
    cy.intercept("GET", "**/admin/config", {
      headers: { "cache-control": "no-store" },
      body: {
        ...base,
        publishedDataLegacyActionsEnabled: legacy,
        publishedDataActionsEnabled: configurable,
        publishedDataActions: actions,
      },
    }).as("publicationConfig");
  });
  cy.intercept({ method: "GET", pathname: publicationPath }, (request) =>
    request.reply({ body: state }),
  ).as("publicationRecord");
  if (loggedIn) cy.login(Cypress.env("username"), Cypress.env("password"));
  else {
    cy.clearCookies();
    cy.clearLocalStorage();
  }
  cy.visit(`/publishedDatasets/${encodeURIComponent(publicationDoi)}`);
  cy.wait(["@publicationConfig", "@publicationRecord"]);
  cy.get('[data-cy="status"]').should("contain.text", status);
  // The desktop user menu is hidden by the responsive header on small screens.
  cy.get(loggedIn ? ".user-button" : '[data-cy="login-button"]').should(
    "exist",
  );
  return state;
}

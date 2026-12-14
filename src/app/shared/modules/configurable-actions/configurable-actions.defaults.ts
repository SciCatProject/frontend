import { DialogOptionData } from "../dialog/dialog.component";
import { ActionConfig } from "./configurable-action.interfaces";

/** Restore the legacy publication controls when a deployment has no action config. */
export function buildDefaultPublishedDataActions(): ActionConfig[] {
  return [
    {
      id: "9a67e562-2f08-4637-a8e4-a36cd6cfe6a1",
      label: "Publish",
      status: "private",
      endpoint: "publish",
      mat_icon: "publish",
    },
    {
      id: "5d6f59b4-11c4-4a52-b21c-92fc5834c2ed",
      label: "Register",
      status: "public",
      endpoint: "register",
      mat_icon: "app_registration",
    },
    {
      id: "b3a11f37-aed5-466a-87b4-4e66dd488621",
      label: "Amend",
      status: "registered",
      endpoint: "amend",
      mat_icon: "edit",
    },
  ].map(({ status, endpoint, ...action }, index): ActionConfig => ({
    ...action,
    order: index + 1,
    description: `${action.label} published data`,
    type: endpoint === "register" ? "dialog" : "xhr",
    ...(endpoint === "register"
      ? {
          onSuccess: "xhr" as const,
          dialog: {
            title: "Register published data",
            description:
              "Are you sure you want to register this published data? Keep in mind that no further changes can be made after this action.",
            fields: [],
          },
        }
      : {}),
    method: "POST",
    url: `{{ @baseUrl }}/api/v4/publisheddata/{{ @encodedDoi }}/${endpoint}`,
    authorization: [],
    headers: { Authorization: "#tokenBearer" },
    variables: {
      baseUrl: "#apiBaseUrl",
      encodedDoi: "#encodedDoi",
      status: "#PublishedData[0]Field[status]",
    },
    hidden: `!#userIsLoggedIn || @status !== '${status}'`,
    enabled: `#userIsLoggedIn && @status === '${status}'`,
  }));
}

/**
 * Archive/Retrieve actions built on the Jobs API. Applied by AppConfigService
 * whenever a deployment has archiveWorkflowEnabled (the flag that gated the
 * old hardcoded Archive/Retrieve buttons) but hasn't opted into its own
 * batchActionsEnabled/batchActions config, restoring the pre-configurable-
 * actions Archive/Retrieve behavior for any config that predates that
 * feature, rather than requiring every deployment to redeclare these two
 * actions themselves.
 *
 * retrieveDestinationOptions comes from the deployment's own
 * retrieveDestinations config, matching how the pre-configurable-actions
 * retrieve dialog was built.
 */
/**
 * `#currentArchViewMode` is only provided by dataset-table-actions (the
 * dataset list page, with its archive-view-mode toggle); batch-view (the
 * cart) has no such concept and doesn't set it. When a selector has no
 * matching context key, ConfigurableActionComponent's fallback returns the
 * selector text itself rather than undefined — hence the `#currentArchViewMode`
 * string check below is what actually detects "not in a mode-toggle page",
 * not the `typeof ... === 'undefined'` check (kept only as a defensive
 * fallback). Both actions should render unconditionally in the cart, and
 * only for their matching mode on the dataset list page.
 */
export function buildDefaultBatchActions(
  retrieveDestinationOptions: DialogOptionData[],
): ActionConfig[] {
  return [
    {
      id: "38be2125-cae1-4f47-801d-2b6965a7384c",
      description: "Archive selected datasets via the Jobs API.",
      order: 1,
      label: "Archive",
      mat_icon: "archive",
      type: "dialog",
      onSuccess: "xhr",
      method: "POST",
      url: "{{ @baseUrl }}/api/v3/jobs",
      authorization: [],
      headers: {
        "Content-Type": "application/json",
        Authorization: "#tokenBearer",
      },
      variables: {
        baseUrl: "#apiBaseUrl",
        username: "#user.username",
        userEmail: "#user.email",
        pids: "#DatasetsPid",
        datasetList: "#DatasetsPidEmptyFilesMap",
        archiveViewMode: "#currentArchViewMode",
        totalSize: "#DatasetsTotalSize",
      },
      dialog: {
        title: "Really archive?",
        fields: [],
      },
      payload:
        '{"jobParams": {"username": "{{ @username }}"}, "emailJobInitiator": "{{ @userEmail }}", "datasetList": {{ @datasetList }}, "type": "archive"}',
      hidden:
        "![undefined, '#currentArchViewMode', 'archivable'].includes(@archiveViewMode)",
      enabled: {
        conditions: [
          {
            condition: "#Length(@pids) > 0",
            disabledTooltip: "Select one or more datasets to archive.",
          },
          {
            condition: "@totalSize > 0",
            disabledTooltip:
              "The selected datasets have a total size of 0 bytes, so there is nothing to archive.",
          },
        ],
      },
    },
    {
      id: "dc10cd56-6d0a-4f0a-899a-f9c6726465bf",
      description: "Retrieve archived datasets via the Jobs API.",
      order: 2,
      label: "Retrieve",
      mat_icon: "cloud_download",
      type: "dialog",
      onSuccess: "xhr",
      method: "POST",
      url: "{{ @baseUrl }}/api/v3/jobs",
      authorization: [],
      headers: {
        Authorization: "#tokenBearer",
      },
      variables: {
        baseUrl: "#apiBaseUrl",
        username: "#user.username",
        userEmail: "#user.email",
        pids: "#DatasetsPid",
        datasetList: "#DatasetsPidEmptyFilesMap",
        archiveViewMode: "#currentArchViewMode",
        totalPackedSize: "#DatasetsTotalPackedSize",
      },
      dialog: {
        title: "Retrieve to",
        fields: [
          {
            key: "option",
            label: "Destination",
            type: "select",
            required: true,
            options: retrieveDestinationOptions,
          },
        ],
      },
      payload:
        '{"jobParams": {"username": "{{ @username }}", "option": "{{ @dialog.option }}", "destinationPath": "/archive/retrieve"}, "emailJobInitiator": "{{ @userEmail }}", "datasetList": {{ @datasetList }}, "type": "retrieve"}',
      hidden:
        "![undefined, '#currentArchViewMode', 'retrievable'].includes(@archiveViewMode)",
      enabled: {
        conditions: [
          {
            condition: "#Length(@pids) > 0",
            disabledTooltip: "Select one or more datasets to retrieve.",
          },
          {
            condition: "@totalPackedSize > 0",
            disabledTooltip:
              "The selected datasets have a total packed size of 0 bytes, so there is no archived data to retrieve.",
          },
        ],
      },
    },
  ];
}

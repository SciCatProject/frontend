import { DialogOptionData } from "../dialog/dialog.component";
import { ActionConfig } from "./configurable-action.interfaces";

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
 * Both actions are always visible. On the dataset list they are enabled only
 * when every selected dataset is in the matching lifecycle state, using the
 * same conditions as the "archivable" and "retrievable" archive view modes
 * (see DEFAULT_DATASET_VIEW_MODES in dataset-view-modes.defaults.ts). They don't
 * depend on the dataset list's current view: they used to be hidden outside
 * their matching view, so users had to know to switch view before the
 * buttons appeared.
 *
 * The cart (batch-view) skips the lifecycle check, because its datasets are
 * stored in localStorage and their lifecycle may be outdated. It doesn't
 * provide `#currentArchViewMode`, so there the selector resolves to its own
 * text, which is what the conditions below match on.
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
        lifecycles: "#DatasetsField[datasetlifecycle]",
        archiveViewMode: "#currentArchViewMode",
        totalSize: "#DatasetsTotalSize",
      },
      dialog: {
        title: "Really archive?",
        fields: [],
      },
      payload:
        '{"jobParams": {"username": "{{ @username }}"}, "emailJobInitiator": "{{ @userEmail }}", "datasetList": {{ @datasetList }}, "type": "archive"}',
      enabled: {
        conditions: [
          {
            condition: "#Length(@pids) > 0",
            disabledTooltip: "Select one or more datasets to archive.",
          },
          {
            condition:
              "@archiveViewMode === '#currentArchViewMode' || @lifecycles.every((l) => l?.archivable === true && l?.retrievable === false)",
            disabledTooltip:
              "Some of the selected datasets are not archivable.",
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
        lifecycles: "#DatasetsField[datasetlifecycle]",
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
      enabled: {
        conditions: [
          {
            condition: "#Length(@pids) > 0",
            disabledTooltip: "Select one or more datasets to retrieve.",
          },
          {
            condition:
              "@archiveViewMode === '#currentArchViewMode' || @lifecycles.every((l) => l?.retrievable === true && l?.archivable === false)",
            disabledTooltip:
              "Some of the selected datasets are not retrievable.",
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

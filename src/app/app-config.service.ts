import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { mergeWith, omit } from "lodash-es";
import { firstValueFrom, of } from "rxjs";
import { catchError, timeout } from "rxjs/operators";
import {
  ActionConfig,
  validateAllActionConfigsIn,
} from "shared/modules/configurable-actions/configurable-action.interfaces";
import { buildDefaultBatchActions } from "shared/modules/configurable-actions/configurable-actions.defaults";
import { DEFAULT_DATASET_VIEW_MODES } from "datasets/dataset-view-modes.defaults";
import {
  DatasetDetailComponentConfig,
  DatasetViewsConfig,
  IngestorComponentConfig,
  LabelsLocalization,
  ListSettings,
  TableColumn,
} from "state-management/models";

export interface OAuth2Endpoint {
  authURL: string;
  displayImage?: string | null;
  displayText: string;
}

export class RetrieveDestinations {
  location?: string | null;
  option = "";
  tooltip?: string | null;
}

export class HelpMessages {
  ingestManual: string;
  gettingStarted: string;

  constructor(
    gettingStarted = "gives a brief description on how to get started using the data catalog.",
    ingestManual = `provides detailed information on how to make your data available to the
    catalog as well as archiving and retrieval of datasets.`,
  ) {
    this.gettingStarted = gettingStarted;
    this.ingestManual = ingestManual;
  }
}

export enum MainPageOptions {
  DATASETS = "/datasets",
  PROPOSALS = "/proposals",
  INSTRUMENTS = "/instruments",
  SAMPLES = "/samples",
}

export class MainPageConfiguration {
  nonAuthenticatedUser: keyof typeof MainPageOptions;
  authenticatedUser: keyof typeof MainPageOptions;
}

export class MainMenuOptions {
  datasets: boolean;
  ingestor: boolean;
  files: boolean;
  instruments: boolean;
  jobs: boolean;
  policies: boolean;
  proposals: boolean;
  publishedData: boolean;
  samples: boolean;
}

export class MainMenuConfiguration {
  nonAuthenticatedUser: MainMenuOptions;
  authenticatedUser: MainMenuOptions;
}

export class MetadataFloatFormat {
  significantDigits: number;
  minCutoff: number; // using scientific notation below this cutoff
  maxCutoff: number; // using scientific notation above this cutoff
}

export class DefaultTab {
  proposal: string;
}

export interface HelpSettings {
  enabled?: boolean;
  htmlContent?: string;
}

export interface AboutSettings {
  enabled?: boolean;
  htmlContent?: string;
}

export interface DatasetStatusBannerRule {
  // Dot-path to the field to check, resolved from the dataset root,
  // e.g. "datasetlifecycle.archiveStatusMessage".
  field: string;
  // Value the field must equal (as a string) for this rule to match.
  value: string;
  message: string;
  code?: "INFO" | "WARN";
}

export interface DatasetStatusBannerConfig {
  enabled?: boolean;
  // Evaluated in order; the first matching rule wins.
  rules?: DatasetStatusBannerRule[];
}

// Values accepted by the `include` parameter of the v4 single dataset endpoint.
export const DATASET_INCLUDE_FIELDS = [
  "instruments",
  "proposals",
  "origdatablocks",
  "datablocks",
  "attachments",
  "samples",
  "all",
] as const;

export type DatasetIncludeField = (typeof DATASET_INCLUDE_FIELDS)[number];

// `include` values requested when the dataset details tab is opened. The other
// tabs request fixed includes (see dataset-details-dashboard.component.ts).
export interface DatasetDetailsTabsInclude {
  details?: DatasetIncludeField[];
}

export interface AppConfigInterface {
  allowConfigOverrides?: boolean;
  addScientificMetadataKeysAsColumn?: boolean;
  skipSciCatLoginPageEnabled?: boolean;
  accessTokenPrefix: string;
  addDatasetEnabled: boolean;
  archiveWorkflowEnabled: boolean;
  datasetJsonScientificMetadata: boolean;
  datasetPageSizeOptions?: number[];
  paginationPosition?: "top" | "bottom" | "both";
  datasetReduceEnabled: boolean;
  datasetRelationshipsEnabled: boolean;
  datasetDetailsShowMissingProposalId: boolean;
  datasetDetailsTabsInclude?: DatasetDetailsTabsInclude;
  datasetsListActionsEnabled: boolean;
  datasetsListActions: ActionConfig[];
  datafilesActionsEnabled: boolean;
  datafilesActions: ActionConfig[];
  datasetDetailsActionsEnabled: boolean;
  datasetDetailsActions: ActionConfig[];
  datasetSelectionActionsEnabled: boolean;
  datasetSelectionActions: ActionConfig[];
  editDatasetEnabled: boolean;
  editDatasetSampleEnabled: boolean;
  editMetadataEnabled: boolean;
  editPublishedData: boolean;
  addSampleEnabled: boolean;
  externalAuthEndpoint: string | null;
  facility: string | null;
  loginFacilityLabel: string | null;
  loginLdapLabel: string | null;
  loginLocalLabel: string | null;
  loginFacilityEnabled: boolean;
  loginLdapEnabled: boolean;
  loginLocalEnabled: boolean;
  fileColorEnabled: boolean;
  fileDownloadEnabled: boolean;
  gettingStarted: string | null;
  ingestManual: string | null;
  jobsEnabled: boolean;
  jsonMetadataEnabled: boolean;
  jupyterHubUrl: string | null;
  landingPage: string | null;
  lbBaseURL: string;
  localColumns?: TableColumn[]; // localColumns is deprecated and should be removed in the future
  logbookEnabled: boolean;
  loginFormEnabled: boolean;
  maxDirectDownloadSize: number | null;
  metadataPreviewEnabled: boolean;
  metadataStructure: string;
  metadataFloatFormat?: MetadataFloatFormat;
  metadataFloatFormatEnabled?: boolean;
  multipleDownloadAction: string | null;
  multipleDownloadEnabled: boolean;
  multipleDownloadUseAuthToken: boolean;
  oAuth2Endpoints: OAuth2Endpoint[];
  policiesEnabled: boolean;
  retrieveDestinations?: RetrieveDestinations[];
  riotBaseUrl: string | null;
  scienceSearchEnabled: boolean;
  scienceSearchUnitsEnabled: boolean;
  searchPublicDataEnabled: boolean;
  searchSamples: boolean;
  sftpHost: string | null;
  sourceFolder?: string;
  maxFileSizeWarning?: string;
  shareEnabled: boolean;
  shoppingCartEnabled: boolean;
  shoppingCartOnHeader: boolean;
  siteTitle: string | null;
  siteSciCatLogo: string | null;
  siteHeaderLogo: string | null;
  siteLoginBackground: string | null;
  siteLoginLogo: string | null;
  tableSciDataEnabled: boolean;
  fileserverBaseURL: string;
  fileserverButtonLabel: string | undefined;
  helpMessages?: HelpMessages;
  notificationInterceptorEnabled: boolean;
  pidSearchMethod?: string;
  metadataEditingUnitListDisabled?: boolean;
  defaultDatasetsListSettings?: ListSettings;
  defaultProposalsListSettings?: ListSettings;
  defaultDatafilesListSettings?: ListSettings; // Only columns are taken into account currently
  thumbnailFetchLimitPerPage: number;
  maxFileUploadSizeInMb?: string;
  datasetDetailComponent?: DatasetDetailComponentConfig;
  labelsLocalization?: LabelsLocalization;
  dateFormat?: string;
  timezone?: string;
  defaultMainPage?: MainPageConfiguration;
  siteHeaderLogoUrl?: string;
  mainMenu?: MainMenuConfiguration;
  supportEmail?: string;
  hideEmptyMetadataTable?: boolean;
  datasetStatusBanner?: DatasetStatusBannerConfig;
  ingestorComponent?: IngestorComponentConfig;
  defaultTab?: DefaultTab;
  statusBannerMessage?: string;
  statusBannerCode?: "INFO" | "WARN";
  autoApplyFilters?: boolean;
  helpSettings?: HelpSettings;
  aboutSettings?: AboutSettings;
  batchActionsEnabled?: boolean;
  batchActions?: ActionConfig[];
  datasetViews?: DatasetViewsConfig;
  realTimeUpdatesEnabled?: boolean;
  additionalConfigs?: string[];
}

function isMainPageConfiguration(obj: any): obj is MainPageConfiguration {
  const validKeys = Object.keys(MainPageOptions);
  return (
    obj &&
    typeof obj === "object" &&
    validKeys.includes(obj.nonAuthenticatedUser) &&
    validKeys.includes(obj.authenticatedUser)
  );
}

/**
 * Deployments whose config predates batchActionsEnabled/batchActions never
 * had a reason to set that flag, so a falsy batchActionsEnabled (missing, or
 * explicitly false) is indistinguishable from "hasn't been configured yet".
 * archiveWorkflowEnabled is the flag that gated the old hardcoded Archive/
 * Retrieve buttons, so as long as it's true, default to the built-in
 * Archive/Retrieve actions in that case, restoring the old behavior instead
 * of silently losing it. Only an explicitly truthy batchActionsEnabled (a
 * deployment that has set up its own batchActions) is left untouched.
 */
function applyDefaultBatchActions(config: AppConfigInterface): void {
  if (!config.archiveWorkflowEnabled || config.batchActionsEnabled) return;
  config.batchActionsEnabled = true;
  config.batchActions = buildDefaultBatchActions(
    (config.retrieveDestinations ?? []).map((destination) => ({
      option: destination.option,
      tooltip: destination.tooltip ?? undefined,
    })),
  );
}

const CONFIG_URL = "/assets/config.json";
const CONFIG_OVERRIDE_URL = "/assets/config.override.json";
const MAX_ADDITIONAL_CONFIGS = 3;

// Custom merge to replace arrays instead of merging them
function mergeConfigs(
  ...sources: Partial<AppConfigInterface>[]
): Partial<AppConfigInterface> {
  return mergeWith({}, ...sources, (objVal: unknown, srcVal: unknown) =>
    Array.isArray(objVal) && Array.isArray(srcVal) ? srcVal : undefined,
  );
}

function resolveUrl(url: string): string {
  return new URL(url, document.baseURI).href;
}

// Accepts a single URL as shorthand for a one-element list
function normalizeAdditionalConfigs(value: unknown): string[] {
  if (value === undefined || value === null) {
    return [];
  }
  const urls = typeof value === "string" ? [value] : value;
  if (!Array.isArray(urls) || urls.some((url) => typeof url !== "string")) {
    console.error(
      "additionalConfigs must be a URL or a list of URLs; ignoring it.",
    );
    return [];
  }
  return urls;
}

/**
 * The dataset list view toggles (Archivable, Retrievable, ...) used to be
 * hardcoded and shown whenever archiveWorkflowEnabled was true. Keep that
 * behavior for configs that don't set datasetViews.modes; an explicit array,
 * including an empty one, is left untouched.
 */
function applyDefaultDatasetViewModes(config: AppConfigInterface): void {
  if (!config.archiveWorkflowEnabled || config.datasetViews?.modes) return;
  config.datasetViews = {
    ...config.datasetViews,
    modes: DEFAULT_DATASET_VIEW_MODES,
  };
}

@Injectable({
  providedIn: "root",
})
export class AppConfigService {
  private appConfig: object = {};

  constructor(private http: HttpClient) {}

  private async mergeConfig(): Promise<Partial<AppConfigInterface>> {
    const config = await firstValueFrom(
      this.http.get<Partial<AppConfigInterface>>(CONFIG_URL).pipe(
        catchError(() => {
          console.error("No config provided.");
          return of({} as Partial<AppConfigInterface>);
        }),
      ),
    );
    const overridesAllowed = !!config?.allowConfigOverrides;
    let configOverrideRequest: Partial<AppConfigInterface> = {};
    if (overridesAllowed) {
      configOverrideRequest = await firstValueFrom(
        this.http.get<Partial<AppConfigInterface>>(CONFIG_OVERRIDE_URL).pipe(
          catchError(() => {
            console.error(
              "allowConfigOverrides set to true but no config.override provided.",
            );
            return of({} as Partial<AppConfigInterface>);
          }),
        ),
      );
    }
    const bootstrap = mergeConfigs(config ?? {}, configOverrideRequest ?? {});
    const additionalConfigs = normalizeAdditionalConfigs(
      bootstrap.additionalConfigs,
    );
    if (!additionalConfigs.length) {
      return bootstrap;
    }

    const localConfigs: Record<string, Partial<AppConfigInterface>> = {
      [CONFIG_URL]: config ?? {},
    };
    if (overridesAllowed) {
      localConfigs[CONFIG_OVERRIDE_URL] = configOverrideRequest ?? {};
    }
    return this.loadAdditionalConfigs(additionalConfigs, localConfigs);
  }

  /**
   * Builds the config from the sources listed in `additionalConfigs`, merged
   * in list order. Only listed sources contribute; `additionalConfigs` inside
   * a source is ignored. Already fetched local files are reused, and at most
   * MAX_ADDITIONAL_CONFIGS entries are processed.
   */
  private async loadAdditionalConfigs(
    urls: string[],
    localConfigs: Record<string, Partial<AppConfigInterface>>,
  ): Promise<Partial<AppConfigInterface>> {
    if (urls.length > MAX_ADDITIONAL_CONFIGS) {
      console.warn(
        `additionalConfigs has more than ${MAX_ADDITIONAL_CONFIGS} entries; only the first ${MAX_ADDITIONAL_CONFIGS} will be loaded.`,
      );
    }
    const fetched = new Map(
      Object.entries(localConfigs).map(([url, c]) => [resolveUrl(url), c]),
    );
    const sources = await Promise.all(
      urls
        .slice(0, MAX_ADDITIONAL_CONFIGS)
        .map(
          (url) =>
            fetched.get(resolveUrl(url)) ?? this.fetchAdditionalConfig(url),
        ),
    );
    const config = mergeConfigs(
      ...sources.map((source) => omit(source, "additionalConfigs")),
    );
    return { ...config, additionalConfigs: urls };
  }

  private fetchAdditionalConfig(
    url: string,
  ): Promise<Partial<AppConfigInterface>> {
    return firstValueFrom(
      this.http.get<Partial<AppConfigInterface>>(url).pipe(
        timeout(2000),
        catchError(() => {
          console.error(`Error loading config from ${url}`);
          return of({} as Partial<AppConfigInterface>);
        }),
      ),
    );
  }

  async loadAppConfig(): Promise<void> {
    try {
      const backendConfig = await firstValueFrom(
        this.http
          .get<Partial<AppConfigInterface>>("/api/v3/admin/config")
          .pipe(timeout(2000)),
      );
      const migratedBackendConfig = { ...backendConfig };
      const legacyBackendConfig =
        migratedBackendConfig as Partial<AppConfigInterface> & {
          datasetActionsEnabled?: boolean;
          datasetActions?: ActionConfig[];
        };

      // Released configurations used datasetActions for detail-page actions,
      // gated by datafilesActionsEnabled in the detail template. Never migrate
      // those actions to the list, even when datasetActionsEnabled is present.
      if (legacyBackendConfig.datasetActions !== undefined) {
        if (!("datasetDetailsActions" in migratedBackendConfig)) {
          migratedBackendConfig.datasetDetailsActions =
            legacyBackendConfig.datasetActions;
        }
        if (!("datasetDetailsActionsEnabled" in migratedBackendConfig)) {
          migratedBackendConfig.datasetDetailsActionsEnabled =
            migratedBackendConfig.datafilesActionsEnabled;
        }
        delete legacyBackendConfig.datasetActions;
      }
      delete legacyBackendConfig.datasetActionsEnabled;

      // Asset configuration supplies defaults for older backend configs, while
      // explicit backend values (including false and []) remain authoritative.
      const assetConfig = await this.mergeConfig();
      this.appConfig = mergeConfigs(assetConfig, migratedBackendConfig);
    } catch (err) {
      console.log("No config available in backend, trying with local config.");
      const config = await this.mergeConfig();
      this.appConfig = Object.assign({}, this.appConfig, config);
    }

    const config: AppConfigInterface = this.appConfig as AppConfigInterface;

    if (
      config.paginationPosition !== "top" &&
      config.paginationPosition !== "bottom" &&
      config.paginationPosition !== "both"
    ) {
      config.paginationPosition = "both";
    }

    if (
      "defaultMainPage" in config &&
      isMainPageConfiguration(config.defaultMainPage)
    ) {
      config.defaultMainPage.nonAuthenticatedUser = Object.keys(
        MainPageOptions,
      ).includes(config.defaultMainPage.nonAuthenticatedUser)
        ? config.defaultMainPage.nonAuthenticatedUser
        : "DATASETS";
      config.defaultMainPage.authenticatedUser = Object.keys(
        MainPageOptions,
      ).includes(config.defaultMainPage.authenticatedUser)
        ? config.defaultMainPage.authenticatedUser
        : "DATASETS";
    } else {
      config.defaultMainPage = {
        nonAuthenticatedUser: "DATASETS",
        authenticatedUser: "DATASETS",
      } as MainPageConfiguration;
    }

    if (!config.dateFormat) {
      config.dateFormat = "yyyy-MM-dd HH:mm";
    }

    if (!config.timezone) {
      config.timezone = "UTC";
    }

    if (config.metadataFloatFormatEnabled && !config.metadataFloatFormat) {
      config.metadataFloatFormat = {
        significantDigits: 3,
        minCutoff: 0.001,
        maxCutoff: 1000,
      };
    }

    if (!config.datasetPageSizeOptions?.length) {
      config.datasetPageSizeOptions = [5, 10, 25, 100];
    }

    if (!config.helpSettings) {
      config.helpSettings = {
        enabled: false,
        htmlContent:
          'Here goes your SciCat Help page!!<br>For more information, please read the documentation available on the <a href="https://scicatproject.org">SciCat Website</a>',
      };
    }

    if (!config.aboutSettings) {
      config.aboutSettings = {
        enabled: false,
        htmlContent:
          'Here goes your SciCat About page!!<br>For more information, please read the documentation available on the <a href="https://scicatproject.org">SciCat Website</a>',
      };
    }

    if (config.datasetDetailComponent) {
      config.datasetDetailComponent.tileRestrictedIconVisible =
        config.datasetDetailComponent.tileRestrictedIconVisible ?? false;

      config.datasetDetailComponent.tileRestrictedIconGroups = config
        .datasetDetailComponent.tileRestrictedIconGroups ?? ["admin"];
    }

    applyDefaultBatchActions(config);
    applyDefaultDatasetViewModes(config);
    validateAllActionConfigsIn(config);

    this.appConfig = config;
  }

  getConfig(): AppConfigInterface {
    if (!this.appConfig) {
      console.error("AppConfigService: Configuration not loaded!");
    }
    return this.appConfig as AppConfigInterface;
  }
}

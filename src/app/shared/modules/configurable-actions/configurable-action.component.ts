import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  OnDestroy,
  ChangeDetectorRef,
  ElementRef,
  ViewChild,
  inject,
} from "@angular/core";
import { DatePipe } from "@angular/common";
import {
  Configuration as ApiConfiguration,
  DatasetClass,
  PublishedData,
  UsersService,
} from "@scicatproject/scicat-sdk-ts-angular";
import {
  ActionButtonStyle,
  ActionConfig,
  ActionItemDataset,
  ActionItems,
  ActionType,
  DialogField,
  normalizeEnabled,
  IframeConfig,
} from "./configurable-action.interfaces";
import { AuthService } from "shared/services/auth/auth.service";
import { v4 as uuidv4 } from "uuid";
import { Store } from "@ngrx/store";
import { AppConfigService } from "app-config.service";
import {
  selectIsAdmin,
  selectIsLoggedIn,
  selectProfile,
} from "state-management/selectors/user.selectors";
import { Subscription } from "rxjs";
import { DialogComponent, DynamicDialogData } from "../dialog/dialog.component";
import { MatDialog } from "@angular/material/dialog";
import _ from "lodash";
import {
  actionFailureAction,
  actionSuccessAction,
} from "state-management/actions/actions.actions";
import { sessionTimeoutAction } from "state-management/actions/user.actions";
import { formatPublishedDataValidationError } from "./published-data-validation-error";
import { PublicationTransitionService } from "./publication-transition.service";
import { boundedActionRequest } from "./bounded-action-request";

@Component({
  selector: "configurable-action",
  templateUrl: "./configurable-action.component.html",
  styleUrls: ["./configurable-action.component.scss"],
  standalone: false,
})
export class ConfigurableActionComponent
  implements OnInit, OnChanges, OnDestroy
{
  private iframeLoadArmed = false;
  private readonly transition = inject(PublicationTransitionService, {
    optional: true,
  });
  private running = false;
  private requestDoi: string | undefined;
  private destroyed = false;
  private requestController?: AbortController;

  @ViewChild("actionIframe")
  private iframeRef?: ElementRef<HTMLIFrameElement>;
  private cachedLinkUrl: string | null = null;
  private authorizationTokens = {
    "#jwt": () => this.jwt,
    "#token": () => this.authService.getToken()?.id,
    "#tokenSimple": () => this.authService.getToken()?.id,
    "#tokenBearer": () => `Bearer ${this.authService.getToken()?.id}`,
    "#uuid": () => uuidv4(),
  };

  @Input({ required: true }) actionConfig: ActionConfig;
  @Input({ required: true }) actionItems: ActionItems;
  @Input({ required: false }) buttonStyle: ActionButtonStyle = {
    raised: true,
    color: "accent",
  };
  @Output() actionFinished = new EventEmitter<{
    success: boolean;
    result?: unknown;
    error?: Error;
    doi?: string;
  }>();

  userProfile$ = this.store.select(selectProfile);
  isAdmin$ = this.store.select(selectIsAdmin);
  isLoggedIn$ = this.store.select(selectIsLoggedIn);

  jwt = "";
  useMatIcon = false;
  useIcon = false;

  variables: Record<string, unknown> = {};
  userProfile: Record<string, unknown> = {};
  isAdmin = false;
  isLoggedIn = false;
  subscriptions: Subscription[] = [];
  form: HTMLFormElement | null = null;

  iframeEnabled = false;
  iframeVisible = false;
  iframeName = "";
  iframeTitle = "";
  iframeWidth = "100%";
  iframeHeight = "400px";
  iframeLoading = false;

  constructor(
    private usersService: UsersService,
    private authService: AuthService,
    private configService: AppConfigService,
    private store: Store,
    private datePipe: DatePipe,
    private cdRef: ChangeDetectorRef,
    public dialog: MatDialog,
    private apiConfiguration: ApiConfiguration,
  ) {}

  private releaseUnsentAction() {
    this.running = false;
    this.transition?.cancel(this);
  }

  private get contextItems(): ActionItems {
    return {
      ...this.actionItems,
      apiBaseUrl: this.apiConfiguration.basePath.replace(/\/+$/, ""),
    };
  }

  private interpolateCrossReferences(selector: string): string {
    if (!selector.includes("@")) return selector;

    // Matches @variableName or @variableName[0] or @variableName.path
    return selector.replace(/@([\w.[\]]+)/g, (__, path) => {
      const value = _.get(this.variables, path);
      return value !== undefined ? String(value) : "";
    });
  }

  private variableHandler(selector: unknown): unknown {
    if (typeof selector !== "string") return selector;

    let processedSelector = this.interpolateCrossReferences(selector);
    processedSelector = this.parseVariableTokens(processedSelector);
    const dynamicKey = Object.keys(this.contextItems).find((key) =>
      processedSelector.startsWith(`#${key}`),
    );

    if (dynamicKey)
      return this.dynamicVariableHandler(processedSelector, dynamicKey);

    const staticMap = this.buildDatasetStaticMap();
    if (processedSelector in staticMap) return staticMap[processedSelector]();

    if (processedSelector.includes("Field["))
      return this.fieldMatch(processedSelector);

    return processedSelector;
  }

  private dynamicVariableHandler(
    selector: string,
    dynamicKey: string,
  ): unknown {
    if (selector === `#${dynamicKey}`) return this.contextItems[dynamicKey];
    const path = selector.slice(dynamicKey.length + 2);
    return _.get(this.contextItems[dynamicKey], path);
  }

  private parseVariableTokens(selector: string): string {
    if (!selector.includes("#date_format")) return selector;

    return selector.replace(
      /#date_format\(([^,]+),\s*([^)]+)\)/g,
      (_, dateInput, format) => {
        const date = new Date(dateInput.trim());
        if (isNaN(date.getTime())) return "";
        return this.datePipe.transform(date, format.trim()) || "";
      },
    );
  }

  private fieldMatch(selector: string): unknown {
    const datasets = _.get(this.actionItems, "datasets", []);
    const allFieldMatch = selector.match(/^#DatasetsField\[(\w+)\]$/);
    if (allFieldMatch) return _.map(datasets, allFieldMatch[1]);
    const datasetFieldMatch = selector.match(
      /^#Dataset\[(\d+)\]Field\[(\w+)\]$/,
    );
    if (datasetFieldMatch) {
      const index = Number(datasetFieldMatch[1]);
      const field = datasetFieldMatch[2];
      return _.get(datasets, `[${index}].${field}`);
    }

    const instrumentFieldMatch = selector.match(
      /^#Instruments\[(\d+)\]Field\[(\w+)\]$/,
    );
    if (instrumentFieldMatch) {
      const index = Number(instrumentFieldMatch[1]);
      const field = instrumentFieldMatch[2];
      return _.get(this.actionItems, `instruments[${index}].${field}`);
    }

    return undefined;
  }

  private buildDatasetStaticMap() {
    const datasets: ActionItemDataset[] = _.get(
      this.actionItems,
      "datasets",
      [],
    );
    const ds0 = _.get(datasets, "[0]");

    const staticMap: Record<string, () => unknown> = {
      "#Dataset0Pid": () => ds0?.pid,
      "#Dataset0SourceFolder": () => ds0?.sourceFolder,
      "#Dataset0FilesPath": () => _.map(ds0?.files, "path"),
      "#Dataset0FilesTotalSize": () =>
        _.sumBy(ds0?.files, (f) => Number(f.size || 0)),
      "#Dataset0SelectedFilesPath": () =>
        _(ds0?.files).filter("selected").map("path").value(),
      "#Dataset0SelectedFilesCount": () =>
        _(ds0?.files).filter("selected").size(),
      "#Dataset0SelectedFilesTotalSize": () =>
        _(ds0?.files)
          .filter("selected")
          .sumBy((f) => Number(f.size || 0)),
      "#DatasetsPid": () => _.map(datasets, "pid"),
      "#DatasetsSourceFolder": () => _.map(datasets, "sourceFolder"),
      "#DatasetsFilesPath": () =>
        _(datasets).flatMap("files").map("path").value(),
      "#DatasetsFilesTotalSize": () =>
        _(datasets)
          .flatMap("files")
          .sumBy((f) => Number(f.size || 0)),
      "#DatasetsSelectedFilesPath": () =>
        _(datasets).flatMap("files").filter("selected").map("path").value(),
      "#DatasetsSelectedFilesCount": () =>
        _(datasets).flatMap("files").filter("selected").size(),
      "#DatasetsSelectedFilesTotalSize": () =>
        _(datasets)
          .flatMap("files")
          .filter("selected")
          .sumBy((f) => Number(f.size || 0)),
      "#DatasetsPidEmptyFilesMap": () =>
        JSON.stringify(_.map(datasets, (d) => ({ pid: d.pid, files: [] }))),
      "#DatasetsTotalSize": () => _(datasets).sumBy((d) => d.size || 0),
      "#DatasetsTotalPackedSize": () =>
        _(datasets).sumBy((d) => d.packedSize || 0),
    };
    return staticMap;
  }

  private viewHandlers(condition: string): string {
    let expr = condition;
    const symbols: Record<string, string> = {
      "#datasetOwner": "context.isDatasetOwner",
      // Obsolete: prefer "#publisheddata[0].createdBy" + "#user.username"
      // variables in the action config. Kept for backward compatibility.
      "#publishedDataOwner": "context.isPublishedDataOwner",
      "#userIsAdmin": "context.isAdmin",
      "#userIsLoggedIn": "context.isLoggedIn",
      "#isPublished": String(
        this.actionItems.datasets?.[0]?.isPublished === true,
      ),
      "#!isPublished": String(
        this.actionItems.datasets?.[0]?.isPublished === false,
      ),
    };

    Object.entries(symbols).forEach(([k, v]) => (expr = expr.replaceAll(k, v)));
    expr = expr.replace(/@([\w.]+)/g, "variables.$1");
    expr = expr.replace(/#Length\((.*?)\)/g, "($1?.length ?? 0)");
    expr = expr.replace(
      /#MaxDownloadableSize\((.*?)\)/g,
      "$1 <= context.maxSize",
    );

    return expr;
  }

  private authorizationHandlers(definition: string): string {
    return this.authorizationTokens[definition]?.() ?? definition;
  }

  private resolve(definition: string): unknown {
    if (definition.startsWith("@"))
      return _.get(this.variables, definition.slice(1));
    if (definition in this.authorizationTokens)
      return this.authorizationHandlers(definition);
    return definition;
  }

  private interpolate(template: string): string {
    if (!template) return "";
    return template.replace(
      /\{\{\s*([@#][\w.]+(\[\])?)\s*\}\}/g,
      (fullMatch, match) => {
        const isArray = match.endsWith("[]");
        const clean = match.replace("[]", "");

        const value = this.resolve(clean);
        return isArray
          ? JSON.stringify(_.castArray(value ?? []))
          : String(value ?? "");
      },
    );
  }

  private evaluate(expr: string): boolean {
    try {
      const context = {
        variables: this.variables,
        context: {
          isAdmin: this.isAdmin,
          isLoggedIn: this.isLoggedIn,
          isDatasetOwner: this.isDatasetOwner,
          // Deprecated alias: configs written against the old context key keep
          // working instead of silently evaluating to undefined.
          isOwner: this.isDatasetOwner,
          isPublishedDataOwner: this.isPublishedDataOwner,
          maxSize: this.configService.getConfig().maxDirectDownloadSize,
        },
      };
      const fn = new Function("ctx", `with(ctx){ return ${expr}; }`);
      return fn(context);
    } catch (e) {
      console.error("Evaluation error:", expr, e);
      return false;
    }
  }

  private get isDatasetOwner(): boolean {
    const datasets = _.get(this.actionItems, "datasets", []) as DatasetClass[];
    const userGroups = _.get(this.userProfile, "accessGroups", []) as string[];
    return _.some(datasets, (d) => userGroups.includes(d.ownerGroup));
  }

  private get isPublishedDataOwner(): boolean {
    const publishedData = _.get(
      this.actionItems,
      "publisheddata",
      [],
    ) as PublishedData[];
    const username = _.get(this.actionItems, "user.username") as string;
    return _.some(publishedData, (pd) => pd.createdBy === username);
  }

  private buildDependenciesGraph(
    variables: Record<string, unknown>,
  ): Record<string, Set<string>> {
    /**
     * Builds a dependency graph for configured variables.
     *
     * Each graph entry maps a variable name to the set of other variables it
     * references with `@variableName` syntax. The graph is later used to resolve
     * variables in dependency order.
     */
    const graph: Record<string, Set<string>> = {};
    Object.entries(variables).forEach(([key, value]) => {
      const deps: string[] = [];
      if (typeof value === "string") {
        const matches = value.matchAll(/@(\w+)/g);
        for (const match of matches) {
          deps.push(match[1]);
        }
      }
      graph[key] = new Set(deps);
    });
    return graph;
  }

  private resolveVariableContext(): void {
    /**
     * Resolves all variables declared in the action configuration.
     *
     * Variable definitions can reference other variables with `@name` and can
     * read array entries with `@name[index]`. Dependencies are resolved first,
     * then the final value is passed through variableHandler so configured
     * selectors are converted cleanly.
     */
    const variablesConfig = this.actionConfig.variables ?? {};
    const depsGraph = this.buildDependenciesGraph(variablesConfig);
    const resolvedConfig: Record<string, unknown> = {};

    const resolve = (key: string, currentPath: string[] = []): unknown => {
      if (key in resolvedConfig) return resolvedConfig[key];
      if (currentPath.includes(key)) {
        console.error(`Cyclic dependency detected in variable ${key}`);
        return undefined;
      }

      const deps = depsGraph[key] ?? new Set<string>();
      deps.forEach((dep) => resolve(dep, [...currentPath, key]));
      const finalValue = this.variableHandler(variablesConfig[key]);
      resolvedConfig[key] = finalValue;
      this.variables[key] = finalValue;
      return finalValue;
    };

    Object.keys(variablesConfig).forEach((key) => resolve(key));
    this.variables = { ...this.variables, ...resolvedConfig };
  }

  private buildRequestHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    const names = new Map<string, string>();
    const set = (name: string, value: string) => {
      const lower = name.toLowerCase();
      const previous = names.get(lower);
      if (previous) delete headers[previous];
      names.set(lower, name);
      headers[name] = value;
    };

    set("Content-Type", "application/json");
    Object.entries(this.actionConfig.headers || {}).forEach(([k, v]) =>
      set(k, String(this.resolve(v))),
    );
    return headers;
  }

  private async responseError(response: Response): Promise<Error> {
    let message = `HTTP ${response.status}`;
    const text = await response.text().catch(() => "");
    if (text) {
      try {
        const body = JSON.parse(text);
        const metadataError =
          this.actionItems.publisheddata?.length &&
          (response.status === 400 || response.status === 422)
            ? formatPublishedDataValidationError(body)
            : undefined;
        message =
          metadataError || body?.message || body?.error || body?.detail || text;
      } catch {
        message = text;
      }
    }
    if (response.status === 401 && message === "SESSION_EXPIRED") {
      sessionStorage.setItem(
        "postLoginRedirect",
        window.location.pathname + window.location.search,
      );
      this.store.dispatch(sessionTimeoutAction());
    }
    return new Error(String(message));
  }

  private typeXhr() {
    const url = this.interpolate(this.actionConfig.url);
    const execute = (signal?: AbortSignal): Promise<unknown> =>
      fetch(url, {
        method: this.actionConfig.method || "POST",
        headers: this.buildRequestHeaders(),
        body: this.preparePayload(),
        ...(signal ? { signal } : {}),
      }).then(async (response) => {
        if (!response.ok) throw await this.responseError(response);
        const text = await response.text();
        // Empty responses are valid; non-empty JSON action responses must parse.
        return text ? (JSON.parse(text) as unknown) : {};
      });

    let request: Promise<unknown>;
    if (this.transition?.boundedRequests) {
      // Bounded path: pages with a request controller get a 60s timeout and
      // abort-on-leave, and reconcile the record after the outcome.
      const controller = new AbortController();
      this.requestController = controller;
      request = boundedActionRequest(
        () => execute(controller.signal),
        controller,
      ).finally(() => {
        if (this.requestController === controller)
          this.requestController = undefined;
      });
    } else {
      // Legacy path: plain fetch, no timeout/abort. A client-side abort cannot
      // roll back a mutation the backend may already have committed (e.g. a
      // created job), so uncontrolled pages must not see a false "failure".
      request = execute();
    }

    request
      .then((data) => {
        if (this.destroyed) return;
        this.store.dispatch(actionSuccessAction());
        this.actionFinishedEmit(true, data);
      })
      .catch((err: Error) => {
        if (this.destroyed) return;
        this.store.dispatch(actionFailureAction(err.message));
        this.actionFinishedEmit(false, err);
      });
    return true;
  }

  private typeForm() {
    const isIframeTarget = this.actionConfig.target === "iframe";
    if (isIframeTarget) {
      this.prepareIframe();
      this.cdRef.detectChanges();
    }
    if (this.form?.parentNode) this.form.parentNode.removeChild(this.form);
    this.form = document.createElement("form");
    this.form.id = this.actionConfig.id;
    this.form.name = this.actionConfig.id;
    this.form.setAttribute("target", this.getTarget());
    this.form.method = this.actionConfig.method || "POST";
    this.form.action = this.interpolate(this.actionConfig.url);
    this.form.style.display = "none";

    Object.entries(this.actionConfig.inputs || {}).forEach(([input, def]) => {
      const value = this.resolve(def);

      if (input.endsWith("[]")) {
        const name = input.slice(0, -2);
        _.castArray(value).forEach((v, i) =>
          this.form!.appendChild(
            this.addInputElement(`${name}[${i}]`, String(v)),
          ),
        );
      } else {
        this.form!.appendChild(this.addInputElement(input, String(value)));
      }
    });
    document.body.appendChild(this.form);
    if (isIframeTarget) {
      this.iframeLoadArmed = this.iframeVisible;
      this.syncIframeTargetWindowName(this.form.getAttribute("target"));
    }
    this.form.submit();
    return true;
  }

  private getTarget(): string {
    // pre-defined target (default: new tab)
    if (this.actionConfig.target !== "iframe")
      return this.actionConfig.target || "_self";

    // Iframe target
    return this.iframeName;
  }

  private prepareIframe() {
    const config = this.actionConfig.iframeConfig || {
      name: `configurable-action-${this.actionConfig.id}`,
    };
    this.iframeEnabled = true;
    this.iframeVisible = !(config.hidden ?? false);
    this.iframeName = config.name;
    this.iframeTitle = config.title || config.name;
    this.iframeWidth = config.width || "90vw";
    this.iframeHeight = config.height || "70vh";
    this.iframeLoading = this.iframeVisible;
    this.iframeLoadArmed = false;

    return config.name;
  }

  private syncIframeTargetWindowName(targetName: string) {
    // Make sure iframe target is correctly set (Chromium)
    if (this.actionConfig.target !== "iframe") return;
    const contentWindow = this.iframeRef?.nativeElement.contentWindow;
    if (!contentWindow) return;
    try {
      if (contentWindow.name !== targetName) contentWindow.name = targetName;
    } catch {
      // Propagate the CORS case browsing-context previousely set.
    }
  }

  private preparePayload(): string {
    const { payload } = this.actionConfig;
    if (payload === "#dump") return JSON.stringify(this.variables);
    if (!payload || payload === "#empty") return "{}";
    return this.interpolate(payload);
  }

  private typeJsonToDownload() {
    const filename = this.interpolate(
      this.actionConfig.filename || "download.json",
    );
    const headers = this.buildRequestHeaders();

    fetch(this.actionConfig.url, {
      method: this.actionConfig.method || "POST",
      headers,
      body: this.preparePayload(),
    })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      })
      .catch((err: Error) =>
        this.store.dispatch(actionFailureAction(err.message)),
      );
    return true;
  }

  private typeLink() {
    const isIframeTarget = this.actionConfig.target === "iframe";
    if (isIframeTarget) {
      this.prepareIframe();
      this.cdRef.detectChanges();
    }
    const target = this.getTarget();
    if (isIframeTarget) {
      this.syncIframeTargetWindowName(target);
      this.iframeLoadArmed = this.iframeVisible;
    }
    this.cachedLinkUrl = this.interpolate(this.actionConfig.url);
    window.open(this.cachedLinkUrl, target);
  }

  private typeDialog() {
    const dialogData = this.prepareDialogData();
    if (!dialogData) {
      this.releaseUnsentAction();
      return;
    }
    const dialogRef = this.dialog.open(DialogComponent, {
      width: this.actionConfig.dialog?.width || "450px",
      data: dialogData,
    });

    this.subscriptions.push(
      dialogRef
        .afterClosed()
        .subscribe((result: Record<string, unknown> | undefined) => {
          if (!result) {
            this.releaseUnsentAction();
            return;
          }
          const dialogRes: Record<string, unknown> = {};
          this.actionConfig.dialog?.fields?.forEach((f) => {
            const v = result[f.key];
            dialogRes[f.key] =
              v && typeof v === "object" && "option" in v
                ? (v as Record<string, unknown>).option
                : v;
          });
          this.variables["dialog"] = dialogRes;
          // A dialog opened for an old route must not submit against a new record.
          if (
            this.transition &&
            this.requestDoi !== undefined &&
            this.transition.doi !== this.requestDoi
          ) {
            this.releaseUnsentAction();
            return;
          }
          if (this.actionConfig.onSuccess)
            try {
              this.executeNextStep(this.actionConfig.onSuccess);
            } catch (error) {
              this.releaseUnsentAction();
              console.error(
                "Configurable action error on dialog success",
                error,
              );
            }
          else this.releaseUnsentAction();
        }),
    );
  }

  private executeNextStep(nextStep: ActionType) {
    try {
      if (nextStep === "xhr") this.typeXhr();
      else if (nextStep === "form") this.typeForm();
      else if (nextStep === "json-download") this.typeJsonToDownload();
      else console.warn("Unsupported onSuccess action type:", nextStep);
      if (nextStep !== "xhr") this.releaseUnsentAction();
    } catch (error) {
      this.releaseUnsentAction();
      console.error("Configurable action error on execute next step", error);
    }
  }

  private addInputElement(name: string, value: string): HTMLInputElement {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    return input;
  }

  private prepareDialogData(): DynamicDialogData | null {
    const conf = this.actionConfig.dialog;
    if (!conf) return null;
    const data: DynamicDialogData = {
      title: conf.title || "Confirm",
      question: conf.description || "",
      additionalFields: {},
    };

    conf.fields?.forEach((f: DialogField) => {
      data.additionalFields![f.key] = {
        label: f.label,
        type: f.type,
        required: f.required,
        options: f.options?.map((opt) => {
          if (typeof opt === "string") return { option: opt };
          return {
            option: opt.option,
            tooltip: opt.tooltip,
          };
        }),
      };
    });

    return data;
  }

  private actionFinishedEmit(success: boolean, payload?: unknown) {
    this.running = false;
    if (this.destroyed) return;
    this.actionFinished.emit({
      doi: this.requestDoi,
      success,
      result: success ? payload : undefined,
      error: !success ? (payload as Error) : undefined,
    });
  }

  // only the first failing condition is explained
  private enabledState(): { disabled: boolean; tooltip: string } {
    const { conditions, enabledTooltip } = normalizeEnabled(this.actionConfig);
    try {
      if (conditions.length) this.resolveVariableContext();
      const failed = conditions.find(
        (c) => !this.evaluate(this.viewHandlers(c.condition)),
      );
      if (failed)
        return { disabled: true, tooltip: failed.disabledTooltip ?? "" };
      return { disabled: false, tooltip: enabledTooltip ?? "" };
    } catch (error) {
      console.error("Configurable action error on get disabled", error);
      return { disabled: true, tooltip: "" };
    }
  }

  closeIframe() {
    this.iframeVisible = false;
    this.iframeLoading = false;
    this.iframeLoadArmed = false;
  }

  openIframeInNewTab() {
    // A cross-origin iframe's current URL cannot be read, so a form is
    // re-submitted to the new tab (accepted even for non-idempotent POSTs).
    if (this.form) {
      const currentTarget = this.form.getAttribute("target");
      this.form.setAttribute("target", "_blank");
      try {
        this.form.submit();
      } finally {
        this.form.setAttribute("target", currentTarget);
      }
    } else if (this.cachedLinkUrl) {
      window.open(this.cachedLinkUrl, "_blank");
    }
  }

  onIframeLoad() {
    if (!this.iframeLoadArmed) return;
    this.iframeLoading = false;
    this.iframeLoadArmed = false;
  }

  performAction() {
    if (this.running || this.transition?.busy) return;
    const guarded =
      this.actionConfig.type === "xhr" ||
      (this.actionConfig.type === "dialog" &&
        this.actionConfig.onSuccess === "xhr");
    if (this.transition) {
      // Capture the record this action was started for, whatever its type, so
      // a dialog followed by form/json-download is not silently dropped by the
      // route guard below.
      this.requestDoi = this.actionItems.publisheddata?.[0]?.doi;
    }
    if (guarded) {
      if (this.transition && !this.transition.begin(this)) return;
      this.running = true;
    }
    try {
      this.resolveVariableContext();
      const type = this.actionConfig.type || "form";
      switch (type) {
        case "json-download":
          return this.typeJsonToDownload();
        case "xhr":
          return this.typeXhr();
        case "link":
          return this.typeLink();
        case "dialog":
          return this.typeDialog();
        case "form":
        default:
          return this.typeForm();
      }
    } catch (error) {
      this.releaseUnsentAction();
      throw error;
    }
  }

  get visible(): boolean {
    try {
      this.resolveVariableContext();
      if (!this.actionConfig.hidden) return true;
      return !this.evaluate(this.viewHandlers(this.actionConfig.hidden));
    } catch (error) {
      console.error("Configurable action error on get visible", error);
      return false;
    }
  }

  get disabled(): boolean {
    return (
      this.running || !!this.transition?.busy || this.enabledState().disabled
    );
  }

  get tooltip(): string {
    return this.enabledState().tooltip;
  }

  ngOnInit() {
    this.usersService.usersControllerGetUserJWTV3().subscribe((jwt) => {
      this.jwt = jwt.jwt ?? "";
    });
    this.subscriptions.push(
      this.userProfile$.subscribe(
        (up) => up && (this.userProfile = up as Record<string, unknown>),
      ),
    );
    this.subscriptions.push(
      this.isAdmin$.subscribe((ia) => (this.isAdmin = ia)),
    );
    this.subscriptions.push(
      this.isLoggedIn$.subscribe((il) => (this.isLoggedIn = il)),
    );
    this.useMatIcon = !!this.actionConfig.mat_icon;
    this.useIcon = this.actionConfig.icon !== undefined;
    try {
      this.resolveVariableContext();
    } catch (error) {
      console.error("Configurable action error on init", error);
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes["actionItems"]) {
      try {
        this.resolveVariableContext();
      } catch (error) {
        console.error("Configurable action error on changes", error);
      }
    }
  }

  ngOnDestroy() {
    // Removing an action on the same page must not strand an invisible lock.
    if (
      this.transition?.owner === this &&
      this.transition.phase === "pending"
    ) {
      if (this.requestController) this.transition.phase = "unknown";
      else this.transition.cancel(this);
    }
    this.destroyed = true;
    this.requestController?.abort();
    this.subscriptions.forEach((s) => s.unsubscribe());
    if (this.form?.parentNode) this.form.parentNode.removeChild(this.form);
  }
}

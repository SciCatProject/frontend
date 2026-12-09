import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { Layout } from "@jsonforms/core";
import { EffectsModule } from "@ngrx/effects";
import { Store, StoreModule } from "@ngrx/store";
import {
  BASE_PATH,
  RuntimeConfigurationsService,
} from "@scicatproject/scicat-sdk-ts-angular";
import { AppConfigService } from "app-config.service";
import { firstValueFrom } from "rxjs";
import { SharedScicatFrontendModule } from "shared/shared.module";
import { loadConfiguration } from "state-management/actions/runtime-config.action";
import { RunTimeConfigEffects } from "state-management/effects/runtime-config.effects";
import { runtimeConfigReducer } from "state-management/reducers/runtime-config.reducer";
import { selectConfig } from "state-management/selectors/runtime-config.selectors";
import { AdminConfigEditComponent } from "./admin-config-edit.component";

describe("Admin published-data workflow configuration round trip", () => {
  const url = "/api/v3/runtime-config/frontendConfig";
  let fixture: ComponentFixture<AdminConfigEditComponent> | undefined;
  let store: Store;
  let http: HttpTestingController;

  async function configureEditor() {
    // Other editor specs use MockStore overrides on this shared selector. Clear
    // any leftover override so this test always reads the real reducer state.
    selectConfig.clearResult();
    await TestBed.configureTestingModule({
      declarations: [AdminConfigEditComponent],
      imports: [
        SharedScicatFrontendModule,
        NoopAnimationsModule,
        StoreModule.forRoot({ runtimeConfig: runtimeConfigReducer }),
        EffectsModule.forRoot([RunTimeConfigEffects]),
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        RuntimeConfigurationsService,
        { provide: BASE_PATH, useValue: "" },
        { provide: AppConfigService, useValue: {} },
      ],
    }).compileComponents();
    store = TestBed.inject(Store);
    http = TestBed.inject(HttpTestingController);
  }

  async function renderEditor(property = "publishedDataLegacyActionsEnabled") {
    fixture = TestBed.createComponent(AdminConfigEditComponent);
    fixture.componentInstance.uiSchema = {
      type: "VerticalLayout",
      elements: [
        {
          type: "Control",
          scope: `#/properties/${property}`,
        },
      ],
    } as Layout;
    fixture.autoDetectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
  }

  afterEach(() => {
    fixture?.destroy();
    http?.verify();
  });

  for (const property of [
    "publishedDataLegacyActionsEnabled",
    "publishedDataActionsEnabled",
  ]) {
    for (const initialValue of [true, false]) {
      it(`should preserve ${property}=${!initialValue} and an empty action list through HTTP save and fresh-store fetch`, async () => {
        await configureEditor();
        const initialConfig = {
          labelsLocalization: { dataset: {}, proposal: {} },
          publishedDataLegacyActionsEnabled: true,
          publishedDataActionsEnabled: false,
          publishedDataActions: [],
          [property]: initialValue,
        };
        store.dispatch(loadConfiguration({ id: "frontendConfig" }));
        const initialFetch = http.expectOne({ method: "GET", url });
        initialFetch.flush({ data: initialConfig });

        const checkbox = await renderEditor(property);
        expect(checkbox.checked).toBe(initialValue);
        checkbox.click();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(checkbox.checked).toBe(!initialValue);
        fixture.componentInstance.save();

        const update = http.expectOne({ method: "PUT", url });
        expect(update.request.body.data[property]).toBe(!initialValue);
        expect(update.request.body.data.publishedDataActions).toEqual([]);
        // Model persistence at the HTTP boundary, rather than feeding the dispatched
        // action back into a mocked selector. Clone it to avoid shared references.
        const persistedConfig = structuredClone(update.request.body);
        update.flush(structuredClone(persistedConfig));
        expect((await firstValueFrom(store.select(selectConfig))).data).toEqual(
          jasmine.objectContaining({
            [property]: !initialValue,
            publishedDataActions: [],
          }),
        );
        http.verify();

        // Simulate a page reload: discard the component, store and effects so the
        // assertion below cannot pass by reading the update response from cache.
        fixture.destroy();
        fixture = undefined;
        TestBed.resetTestingModule();
        await configureEditor();
        store.dispatch(loadConfiguration({ id: "frontendConfig" }));
        const reload = http.expectOne({ method: "GET", url });
        reload.flush(structuredClone(persistedConfig));

        const reloadedCheckbox = await renderEditor(property);
        expect((await firstValueFrom(store.select(selectConfig))).data).toEqual(
          jasmine.objectContaining({
            [property]: !initialValue,
            publishedDataActions: [],
          }),
        );
        expect(fixture.componentInstance.currentData[property]).toBe(
          !initialValue,
        );
        expect(reloadedCheckbox.checked).toBe(!initialValue);
      });
    }
  }
});

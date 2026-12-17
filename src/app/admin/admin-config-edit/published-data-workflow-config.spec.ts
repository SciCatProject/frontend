import { ComponentFixture, TestBed } from "@angular/core/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { ControlElement, GroupLayout, Layout } from "@jsonforms/core";
import { MockStore, provideMockStore } from "@ngrx/store/testing";
import { SharedScicatFrontendModule } from "shared/shared.module";
import { updateConfiguration } from "state-management/actions/runtime-config.action";
import { selectConfig } from "state-management/selectors/runtime-config.selectors";
import { AdminConfigEditComponent } from "./admin-config-edit.component";

describe("Admin published-data workflow-button configuration", () => {
  let fixture: ComponentFixture<AdminConfigEditComponent>;
  let store: MockStore;
  const config = {
    labelsLocalization: { dataset: {}, proposal: {} },
    publishedDataLegacyActionsEnabled: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AdminConfigEditComponent],
      imports: [SharedScicatFrontendModule, NoopAnimationsModule],
      providers: [
        provideMockStore({
          selectors: [{ selector: selectConfig, value: { data: config } }],
        }),
      ],
    }).compileComponents();
    store = TestBed.inject(MockStore);
    fixture = TestBed.createComponent(AdminConfigEditComponent);
    // Use the real schema/control, rendering only this field to keep the test focused.
    const group = (fixture.componentInstance.uiSchema as Layout).elements.find(
      (element) => (element as GroupLayout).label === "General Settings",
    ) as GroupLayout;
    const control = group.elements.find(
      (element) =>
        (element as ControlElement).scope ===
        "#/properties/publishedDataLegacyActionsEnabled",
    );
    expect(control).toBeDefined();
    fixture.componentInstance.uiSchema = {
      type: "VerticalLayout",
      elements: [control],
    } as Layout;
    fixture.autoDetectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it("should expose an optional boolean with a backward-compatible default", () => {
    const schema = fixture.componentInstance.schema;
    expect(schema.properties.publishedDataLegacyActionsEnabled.type).toBe(
      "boolean",
    );
    expect(
      schema.properties.publishedDataLegacyActionsEnabled.default,
    ).toBeTrue();
    expect(schema.required ?? []).not.toContain(
      "publishedDataLegacyActionsEnabled",
    );
  });

  it("should dispatch false on save and preserve false when initialized from configuration", async () => {
    const checkbox = fixture.nativeElement.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    expect(checkbox).toBeTruthy();
    expect(checkbox.checked).toBeFalse();

    checkbox.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(
      fixture.componentInstance.currentData.publishedDataLegacyActionsEnabled,
    ).toBeTrue();

    checkbox.click();
    await fixture.whenStable();
    fixture.detectChanges();
    const dispatch = spyOn(store, "dispatch");
    fixture.componentInstance.save();
    const action = dispatch.calls.mostRecent().args[0] as unknown as ReturnType<
      typeof updateConfiguration
    >;
    expect(action.type).toBe(updateConfiguration.type);
    expect(action.config.publishedDataLegacyActionsEnabled).toBeFalse();

    store.overrideSelector(selectConfig, { data: action.config });
    store.refreshState();
    fixture.destroy();
    fixture = TestBed.createComponent(AdminConfigEditComponent);
    fixture.componentInstance.uiSchema = {
      type: "VerticalLayout",
      elements: [
        {
          type: "Control",
          scope: "#/properties/publishedDataLegacyActionsEnabled",
        },
      ],
    } as Layout;
    fixture.autoDetectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(
      fixture.componentInstance.currentData.publishedDataLegacyActionsEnabled,
    ).toBeFalse();
    expect(
      (
        fixture.nativeElement.querySelector(
          'input[type="checkbox"]',
        ) as HTMLInputElement
      ).checked,
    ).toBeFalse();
  });
});

import { NO_ERRORS_SCHEMA } from "@angular/core";
import { ComponentFixture, TestBed, waitForAsync } from "@angular/core/testing";
import { FormsModule } from "@angular/forms";
import type { ErrorObject } from "ajv";
import { AjvService } from "shared/services/ajv.service";
import { PublishedDataFormComponent } from "./published-data-form.component";

const schema = {
  type: "object",
  required: ["creators"],
  properties: {
    creators: { type: "array", title: "Creators" },
    contributors: { type: "array", title: "Contributors" },
    language: { type: "string", title: "Language" },
  },
};

const uiSchema = {
  type: "VerticalLayout",
  elements: [
    { type: "Control", scope: "#/properties/creators" },
    { type: "Control", scope: "#/properties/contributors" },
    { type: "Control", scope: "#/properties/language" },
  ],
};

describe("PublishedDataFormComponent", () => {
  let component: PublishedDataFormComponent;
  let fixture: ComponentFixture<PublishedDataFormComponent>;

  const visibleScopes = () =>
    (
      component.visibleUiSchema as unknown as { elements: { scope: string }[] }
    ).elements.map((element) => element.scope);

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PublishedDataFormComponent],
      imports: [FormsModule],
      providers: [AjvService],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(PublishedDataFormComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput("schema", schema);
    fixture.componentRef.setInput("uiSchema", uiSchema);
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should only show required sections at first", () => {
    expect(visibleScopes()).toEqual(["#/properties/creators"]);
    expect(component.hiddenSections.map((section) => section.label)).toEqual([
      "Contributors",
      "Language",
    ]);
  });

  it("should show a section once it is added", () => {
    component.showSection(component.hiddenSections[0]);

    expect(visibleScopes()).toEqual([
      "#/properties/creators",
      "#/properties/contributors",
    ]);
    expect(component.hiddenSections.map((section) => section.label)).toEqual([
      "Language",
    ]);
  });

  it("should show sections that already have data", () => {
    fixture.componentRef.setInput("metadata", { language: "en" });
    fixture.detectChanges();

    expect(visibleScopes()).toEqual([
      "#/properties/creators",
      "#/properties/language",
    ]);
  });

  it("should keep a section visible after its data is cleared", () => {
    fixture.componentRef.setInput("metadata", { language: "en" });
    fixture.detectChanges();
    fixture.componentRef.setInput("metadata", { language: "" });
    fixture.detectChanges();

    expect(visibleScopes()).toContain("#/properties/language");
  });

  it("should keep the same ui schema object while nothing changes", () => {
    const before = component.visibleUiSchema;

    fixture.componentRef.setInput("metadata", { creators: [{ name: "x" }] });
    fixture.detectChanges();

    expect(component.visibleUiSchema).toBe(before);
  });

  it("should show everything when the ui schema has no elements", () => {
    fixture.componentRef.setInput("uiSchema", {});
    fixture.detectChanges();

    expect(component.visibleUiSchema).toBeUndefined();
    expect(component.hiddenSections).toEqual([]);
  });

  it("should update the checklist from the metadata errors", () => {
    const emitted: ErrorObject[][] = [];
    component.metadataErrors.subscribe((errors) => emitted.push(errors));
    fixture.componentRef.setInput("title", "Title");
    fixture.componentRef.setInput("abstract", "Abstract");
    fixture.detectChanges();

    component.onErrors([
      {
        instancePath: "",
        keyword: "required",
        params: { missingProperty: "creators" },
        schemaPath: "#/required",
      } as ErrorObject,
    ]);

    expect(emitted.length).toEqual(1);
    expect(component.canSave).toBeTrue();
    expect(component.missingCount).toEqual(1);
    expect(component.readiness[2]).toEqual({
      label: "Creators",
      done: false,
      hint: "Add at least one",
    });
  });

  it("should not allow saving without a title and abstract", () => {
    expect(component.canSave).toBeFalse();
  });
});

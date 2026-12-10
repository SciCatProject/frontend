import { ComponentFixture, TestBed } from "@angular/core/testing";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { AdvancedSearchModule } from "./advanced-search.module";
import { AdvancedSearchFieldPickerComponent } from "./advanced-search-field-picker.component";
import { DATASET_FIELDS, getFieldOptions } from "./advanced-search.fields";

describe("AdvancedSearchFieldPickerComponent", () => {
  let fixture: ComponentFixture<AdvancedSearchFieldPickerComponent>;
  let input: HTMLInputElement;
  let changed: jasmine.Spy;

  const options = getFieldOptions(DATASET_FIELDS);
  const listed = () =>
    Array.from(document.querySelectorAll("mat-option")).map((option) =>
      option.querySelector(".mdc-list-item__primary-text").textContent.trim(),
    );

  const press = (key: string, keyCode = 0) => {
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        keyCode,
        cancelable: true,
      } as KeyboardEventInit),
    );
    fixture.detectChanges();
  };

  const type = async (text: string) => {
    press(text[0]);
    input.value = text;
    input.dispatchEvent(new Event("input"));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const click = () => {
    input.dispatchEvent(
      new MouseEvent("mousedown", { cancelable: true, bubbles: true }),
    );
    input.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdvancedSearchModule, NoopAnimationsModule],
    });
    fixture = TestBed.createComponent(AdvancedSearchFieldPickerComponent);
    changed = jasmine.createSpy("fieldChange");
    fixture.componentInstance.options = options;
    fixture.componentInstance.selected = options.find(
      ({ value }) => value === "keywords",
    );
    fixture.componentInstance.fieldChange.subscribe(changed);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector("input");
  });

  it("should show the chosen field and stay closed when it gets the focus", () => {
    input.focus();
    fixture.detectChanges();

    expect(input.value).toBe("Keywords");
    expect(listed()).toEqual([]);
  });

  it("should list all fields on a click and select the name", () => {
    click();

    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe("Keywords".length);
    expect(listed()).toEqual(options.map(({ label }) => label));
  });

  it("should open and close the list with the arrow icon", () => {
    const icon = fixture.nativeElement.querySelector(".dropdown-icon");
    const clickIcon = () => {
      icon.dispatchEvent(
        new MouseEvent("mousedown", { cancelable: true, bubbles: true }),
      );
      icon.click();
      fixture.detectChanges();
    };

    // also when the dialog already put the cursor in the field
    input.focus();
    clickIcon();
    expect(listed().length).toBe(options.length);

    clickIcon();
    expect(listed()).toEqual([]);
  });

  it("should take the whole name of a field without Enter", async () => {
    input.focus();
    await type("run number");

    input.blur();
    document.body.click();

    expect(changed).toHaveBeenCalledOnceWith("runNumber");
  });

  it("should open the list with the arrow keys", () => {
    input.focus();
    press("ArrowDown");

    expect(listed().length).toBe(options.length);
  });

  it("should narrow the list down to what is typed and pick it with Enter", async () => {
    input.focus();
    await type("RUN");
    expect(listed()).toEqual(["Run number"]);

    press("Enter", 13);

    expect(changed).toHaveBeenCalledOnceWith("runNumber");
    expect(listed()).toEqual([]);
  });

  it("should show the chosen field again when nothing was picked", async () => {
    input.focus();
    await type("xyz");
    expect(listed()).toEqual(["No field found"]);

    input.blur();
    document.body.click();
    fixture.detectChanges();

    expect(input.value).toBe("Keywords");
    expect(changed).not.toHaveBeenCalled();
  });
});

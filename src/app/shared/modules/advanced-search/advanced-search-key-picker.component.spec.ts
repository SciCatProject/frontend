import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  flush,
  tick,
} from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { MatAutocompleteTrigger } from "@angular/material/autocomplete";
import { Observable, Subject, of } from "rxjs";
import { MetadataKey } from "state-management/models";
import { AdvancedSearchModule } from "./advanced-search.module";
import {
  AdvancedSearchKeyPickerComponent,
  SEARCH_DEBOUNCE_MS,
} from "./advanced-search-key-picker.component";
import { KEY_PAGE_SIZE } from "./advanced-search.keys";

describe("AdvancedSearchKeyPickerComponent", () => {
  let component: AdvancedSearchKeyPickerComponent;
  let fixture: ComponentFixture<AdvancedSearchKeyPickerComponent>;
  let source: jasmine.Spy<
    (term: string, skip: number, limit: number) => Observable<MetadataKey[]>
  >;
  let changed: jasmine.Spy;

  const page = (from: number, count = KEY_PAGE_SIZE): MetadataKey[] =>
    Array.from({ length: count }, (_, index) => ({
      key: `key${from + index}`,
    }));

  const keysOf = () => component.options().map(({ key }) => key);

  beforeEach(() => {
    source = jasmine
      .createSpy("source")
      .and.callFake((_term: string, skip: number) => of(page(skip)));
    changed = jasmine.createSpy("keyChange");

    TestBed.configureTestingModule({
      imports: [AdvancedSearchModule, NoopAnimationsModule],
    });

    fixture = TestBed.createComponent(AdvancedSearchKeyPickerComponent);
    component = fixture.componentInstance;
    component.source = source;
    component.keyChange.subscribe(changed);
    fixture.detectChanges();
  });

  it("should load the first page of keys when the list opens", fakeAsync(() => {
    component.onOpened();
    tick();

    expect(source).toHaveBeenCalledOnceWith("", 0, KEY_PAGE_SIZE);
    expect(component.options().length).toBe(KEY_PAGE_SIZE);
    expect(component.hasMore()).toBeTrue();
  }));

  it("should not load the keys again when the list opens a second time", fakeAsync(() => {
    component.onOpened();
    component.onOpened();
    tick();

    expect(source).toHaveBeenCalledTimes(1);
  }));

  it("should add the next page when asked to load more", fakeAsync(() => {
    component.onOpened();
    tick();

    component.loadMore();

    expect(source).toHaveBeenCalledWith("", KEY_PAGE_SIZE, KEY_PAGE_SIZE);
    expect(keysOf().length).toBe(KEY_PAGE_SIZE * 2);
    expect(new Set(keysOf()).size).toBe(KEY_PAGE_SIZE * 2);
  }));

  it("should show a key once, also over two pages, and go on after the rows it got", fakeAsync(() => {
    const duplicate = {
      key: `key${KEY_PAGE_SIZE - 2}`,
      humanReadableName: "First name",
    };
    source.and.callFake((_term, skip) =>
      of(
        skip === 0
          ? [...page(0, KEY_PAGE_SIZE - 1), duplicate]
          : [
              { ...duplicate, humanReadableName: "Second name" },
              ...page(skip, 3),
            ],
      ),
    );
    component.onOpened();
    tick();

    expect(component.options().length).toBe(KEY_PAGE_SIZE - 1);
    expect(component.options().at(-1)).toEqual(duplicate);

    component.loadMore();

    expect(source).toHaveBeenCalledWith("", KEY_PAGE_SIZE, KEY_PAGE_SIZE);
    expect(keysOf().length).toBe(KEY_PAGE_SIZE + 2);
    expect(new Set(keysOf()).size).toBe(KEY_PAGE_SIZE + 2);
    expect(component.options()[KEY_PAGE_SIZE - 2]).toEqual(duplicate);
  }));

  it("should only show the row to load more while there are more keys", fakeAsync(() => {
    const loadMoreRow = () =>
      document.querySelector("[data-cy=condition-key-load-more]");
    document.body.appendChild(fixture.nativeElement);
    fixture.debugElement
      .query(By.directive(MatAutocompleteTrigger))
      .injector.get(MatAutocompleteTrigger)
      .openPanel();
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect(loadMoreRow()).not.toBeNull();

    source.and.callFake((_term, skip) => of(page(skip, 3)));
    component.loadMore();
    fixture.detectChanges();

    expect(loadMoreRow()).toBeNull();
    expect(keysOf().length).toBe(KEY_PAGE_SIZE + 3);
    flush();
  }));

  it("should not load more when the last page was not full", fakeAsync(() => {
    source.and.callFake((_term, skip) => of(page(skip, 3)));
    component.onOpened();
    tick();

    component.loadMore();

    expect(source).toHaveBeenCalledTimes(1);
  }));

  it("should not ask for another page while one is loading", fakeAsync(() => {
    const pending = new Subject<MetadataKey[]>();
    source.and.returnValue(pending);
    component.onOpened();
    tick();

    expect(component.loading()).toBeTrue();
    component.loadMore();
    expect(source).toHaveBeenCalledTimes(1);

    pending.next(page(0));
    expect(component.loading()).toBeFalse();
  }));

  it("should search once typing stops and tell what was typed", fakeAsync(() => {
    component.onInput("te");
    component.onInput("temp");
    expect(changed.calls.allArgs()).toEqual([["te"], ["temp"]]);
    expect(source).not.toHaveBeenCalled();

    tick(SEARCH_DEBOUNCE_MS);

    expect(source).toHaveBeenCalledOnceWith("temp", 0, KEY_PAGE_SIZE);
    flush();
  }));

  it("should say it is loading as soon as something is typed", fakeAsync(() => {
    component.onOpened();
    tick();
    expect(component.loading()).toBeFalse();

    component.onInput("temp");
    expect(component.loading()).toBeTrue();
    expect(source).toHaveBeenCalledTimes(1);

    tick(SEARCH_DEBOUNCE_MS);
    expect(component.loading()).toBeFalse();
  }));

  it("should not wait for a search that is already listed", fakeAsync(() => {
    component.onOpened();
    tick();

    component.onInput("temp");
    tick(SEARCH_DEBOUNCE_MS);
    component.onInput("temp ");
    expect(component.loading()).toBeFalse();
    tick(SEARCH_DEBOUNCE_MS);

    expect(source).toHaveBeenCalledTimes(2);
  }));

  it("should list all keys again when the list opens after a search", fakeAsync(() => {
    component.onInput("temp");
    tick(SEARCH_DEBOUNCE_MS);
    component.onOpened();
    tick();

    expect(source.calls.allArgs().map(([term]) => term)).toEqual(["temp", ""]);
  }));

  it("should replace the keys by the result of a search", fakeAsync(() => {
    component.onOpened();
    tick();
    source.and.returnValue(of([{ key: "temperature" }]));

    component.onInput("temp");
    tick(SEARCH_DEBOUNCE_MS);

    expect(keysOf()).toEqual(["temperature"]);
  }));

  it("should list no keys when loading them fails", fakeAsync(() => {
    source.and.returnValue(
      new Observable<MetadataKey[]>((subscriber) =>
        subscriber.error(new Error("failed")),
      ),
    );
    component.onOpened();
    tick();

    expect(component.options()).toEqual([]);
    expect(component.loading()).toBeFalse();
  }));

  it("should load more keys when the show more row is picked with the keyboard", fakeAsync(() => {
    component.key = "key3";
    component.onOpened();
    tick();

    component.onSelected(component.loadMoreValue);

    expect(source).toHaveBeenCalledWith("", KEY_PAGE_SIZE, KEY_PAGE_SIZE);
    expect(keysOf().length).toBe(KEY_PAGE_SIZE * 2);
    expect(changed).not.toHaveBeenCalled();
    expect(component.displayKey(component.loadMoreValue)).toBe("key3");
    expect(component.displayKey("other")).toBe("other");
  }));

  it("should open the list again after the show more row, with the keys it has", fakeAsync(() => {
    const openPanel = spyOn(component["trigger"], "openPanel");
    component.onOpened();
    tick();

    component.onSelected(component.loadMoreValue);
    tick();
    component.onOpened();

    expect(openPanel).toHaveBeenCalledTimes(1);
    expect(source).toHaveBeenCalledTimes(2);
    expect(keysOf().length).toBe(KEY_PAGE_SIZE * 2);
  }));

  it("should ignore a selection without a key", () => {
    component.onSelected(undefined);

    expect(changed).not.toHaveBeenCalled();
  });

  describe("spaces around a key", () => {
    const type = (text: string) => {
      const input = fixture.debugElement.query(By.css("input"));
      input.nativeElement.value = text;
      input.triggerEventHandler("input", { target: input.nativeElement });
      return () => input.triggerEventHandler("blur", {});
    };

    it("should go when the typed key is left, not while typing", () => {
      const leave = type(" sample ");
      expect(changed.calls.allArgs()).toEqual([[" sample "]]);

      leave();
      expect(changed.calls.mostRecent().args).toEqual(["sample"]);
    });

    it("should stay for a key of the list, picked or typed", () => {
      component.options.set([{ key: " thickness" }]);
      let leave = type("thick");
      component.onSelected(" thickness");
      leave();
      expect(changed.calls.mostRecent().args).toEqual([" thickness"]);

      leave = type(" thickness");
      leave();
      expect(changed.calls.mostRecent().args).toEqual([" thickness"]);
    });
  });

  it("should tell which key was selected", () => {
    component.onSelected("pressure");

    expect(changed).toHaveBeenCalledOnceWith("pressure");
  });

  it("should have the whole key in the tooltip, with its name when it has one", () => {
    expect(component.getTooltip({ key: "a/very/long/key" })).toBe(
      "a/very/long/key",
    );
    expect(
      component.getTooltip({ key: "temp.value", humanReadableName: "Temp" }),
    ).toBe("Temp: temp.value");
  });
});

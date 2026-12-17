import { ChangeDetectorRef, Component, Renderer2 } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { DatePipe } from "@angular/common";
import { MatDialog } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { StoreModule } from "@ngrx/store";
import { TranslateService } from "@ngx-translate/core";
import { BehaviorSubject, EMPTY, of, Subject } from "rxjs";
import {
  Overlay,
  OverlayContainer,
  OverlayPositionBuilder,
} from "@angular/cdk/overlay";

import { DynamicMatTableComponent } from "./dynamic-mat-table.component";
import { DynamicMatTableModule } from "./dynamic-mat-table.module";
import { ITableSetting } from "../models/table-setting.model";
import { ITableEvent, TableEventType } from "../models/table-row.model";
import { EventsService } from "shared/events.service";
import { TableService } from "./dynamic-mat-table.service";
import { TableField } from "../models/table-field.model";
import { AppConfigService } from "app-config.service";
import { FileSizePipe } from "shared/pipes/filesize.pipe";
import { TimeDurationPipe } from "shared/pipes/time-duration.pipe";

describe("DynamicMatTableComponent", () => {
  let component: DynamicMatTableComponent<any>;

  const hoverColumn: TableField<any> = {
    name: "scientificMetadata",
    header: "Scientific metadata",
    hoverContent: true,
    type: "hoverContent",
  };

  beforeEach(() => {
    const overlayContainer = {
      getContainerElement: () => document.createElement("div"),
    } as unknown as OverlayContainer;

    component = new DynamicMatTableComponent<any>(
      {} as MatDialog,
      {} as Renderer2,
      new TableService(),
      {
        detectChanges: () => undefined,
      } as ChangeDetectorRef,
      {} as Overlay,
      overlayContainer,
      {} as OverlayPositionBuilder,
      {},
      new DatePipe("en-US"),
      new FileSizePipe(),
      new TimeDurationPipe(),
      {
        getConfig: () => ({}),
      } as AppConfigService,
      {} as any,
    );
  });

  describe("column width", () => {
    const styleOf = (field: Partial<TableField<any>>) => {
      component.columns = [{ name: "value", ...field }];
      return component.columns[0].style;
    };

    it("uses a fixed width for pixel columns", () => {
      const expected = { "max-width": "250px", "min-width": "250px" };

      expect(styleOf({ width: 250 })).toEqual(expected);
      expect(styleOf({ width: "250px" })).toEqual(expected);
    });

    it("uses a percentage that never goes below minWidth", () => {
      expect(styleOf({ width: "40%", minWidth: 200 })).toEqual({
        width: "0",
        flex: "0 1 40%",
        "min-width": "200px",
      });
    });

    it("lets a column with only minWidth take the remaining space", () => {
      expect(styleOf({ minWidth: 100 })).toEqual({
        width: "0",
        "min-width": "100px",
      });
    });

    it("keeps a resized percentage column at its dragged width", () => {
      styleOf({ width: "40%" });
      component.setting.columnSetting[0].width = 333;

      expect(styleOf({ width: "40%" })).toEqual({
        "max-width": "333px",
        "min-width": "333px",
      });
    });

    it("leaves a column without any width untouched", () => {
      expect(styleOf({})).toBeUndefined();
    });
  });

  it("pins the hover card and stops click propagation", () => {
    const event = jasmine.createSpyObj<MouseEvent>("event", [
      "stopPropagation",
      "preventDefault",
    ]);
    const row = { id: 1 };

    component.togglePinnedHoverCard(event, row, hoverColumn);

    expect(event.stopPropagation).toHaveBeenCalled();
    expect(event.preventDefault).toHaveBeenCalled();
    expect(component.isHoverCardPinned(row, hoverColumn)).toBeTrue();
    expect(component.isHoverCardOpen(row, hoverColumn)).toBeTrue();
  });

  it("closes a pinned hover card when toggled again", () => {
    const row = { id: 1 };
    const event = jasmine.createSpyObj<MouseEvent>("event", [
      "stopPropagation",
      "preventDefault",
    ]);

    component.togglePinnedHoverCard(event, row, hoverColumn);
    component.togglePinnedHoverCard(event, row, hoverColumn);

    expect(component.isHoverCardPinned(row, hoverColumn)).toBeFalse();
    expect(component.isHoverCardOpen(row, hoverColumn)).toBeFalse();
  });

  it("does not open a second hover card while another one is pinned", () => {
    const row = { id: 1 };
    const otherRow = { id: 2 };

    component.pinnedHoverKey = component.makeKey(row, hoverColumn);
    component.onHoverCardTriggerEnter(otherRow, hoverColumn);

    expect(component.hoverKey).toBeNull();
    expect(component.isHoverCardOpen(row, hoverColumn)).toBeTrue();
    expect(component.isHoverCardOpen(otherRow, hoverColumn)).toBeFalse();
  });

  it("keeps a pinned hover card open after mouseleave until explicitly closed", () => {
    const row = { id: 1 };

    component.pinnedHoverKey = component.makeKey(row, hoverColumn);
    component.hoverKey = component.makeKey(row, hoverColumn);

    component.onHoverCardTriggerLeave(row, hoverColumn);

    expect(component.isHoverCardOpen(row, hoverColumn)).toBeTrue();

    component.closePinnedHoverCard();

    expect(component.isHoverCardOpen(row, hoverColumn)).toBeFalse();
  });

  it("opens the thumbnail preview on mouseenter and closes it on mouseleave", () => {
    const row = { id: 1, pid: "pid-1" };
    const imageColumn: TableField<any> = { name: "image", renderImage: true };

    component.onHoverCardTriggerEnter(row, imageColumn);
    expect(component.isHoverCardOpen(row, imageColumn)).toBeTrue();

    component.onHoverCardTriggerLeave(row, imageColumn);
    expect(component.isHoverCardOpen(row, imageColumn)).toBeFalse();
  });

  it("shows the preview of one row at a time", () => {
    const row = { id: 1, pid: "pid-1" };
    const otherRow = { id: 2, pid: "pid-2" };
    const imageColumn: TableField<any> = { name: "image", renderImage: true };

    component.onHoverCardTriggerEnter(row, imageColumn);
    component.onHoverCardTriggerEnter(otherRow, imageColumn);

    expect(component.isHoverCardOpen(row, imageColumn)).toBeFalse();
    expect(component.isHoverCardOpen(otherRow, imageColumn)).toBeTrue();
  });

  const initDataSource = () => {
    component.tableSetting = {};
    component.paginator = {
      page: new Subject(),
      initialized: of(undefined),
    } as unknown as MatPaginator;
    component.sort = {
      sortChange: new Subject(),
      initialized: of(undefined),
    } as unknown as MatSort;
    component.dataSource = new BehaviorSubject<any[]>([]);
    spyOn(component, "refreshUI");
    component.ngAfterViewInit();
  };

  it("clears the hover state when the data changes", () => {
    const row = { id: 1, pid: "pid-1" };
    const imageColumn: TableField<any> = { name: "image", renderImage: true };
    initDataSource();

    component.onHoverCardTriggerEnter(row, imageColumn);
    expect(component.isHoverCardOpen(row, imageColumn)).toBeTrue();

    component.dataSource.next([{ pid: "pid-2" }]);

    expect(component.isHoverCardOpen(row, imageColumn)).toBeFalse();
  });

  it("keeps a pinned hover card open when the data changes", () => {
    const row = { id: 1 };
    const event = jasmine.createSpyObj<MouseEvent>("event", [
      "stopPropagation",
      "preventDefault",
    ]);
    initDataSource();

    component.togglePinnedHoverCard(event, row, hoverColumn);
    component.dataSource.next([{ pid: "pid-2" }]);

    expect(component.isHoverCardPinned(row, hoverColumn)).toBeTrue();
    expect(component.isHoverCardOpen(row, hoverColumn)).toBeTrue();
  });

  it("closes a pinned hover card on document click", () => {
    const row = { id: 1 };

    component.pinnedHoverKey = component.makeKey(row, hoverColumn);
    component.hoverKey = component.makeKey(row, hoverColumn);

    component.onDocumentClick();

    expect(component.isHoverCardPinned(row, hoverColumn)).toBeFalse();
    expect(component.isHoverCardOpen(row, hoverColumn)).toBeFalse();
  });

  it("detects scientific metadata content for tree rendering", () => {
    const row = {
      scientificMetadata: {
        nested: {
          value: 42,
        },
      },
    };

    expect(component.isScientificMetadataColumn(hoverColumn)).toBeTrue();
    expect(component.hasScientificMetadata(row)).toBeTrue();
    expect(component.getScientificMetadata(row)).toEqual(
      row.scientificMetadata,
    );
  });

  it("detects nested scientific metadata hover columns and returns only that subtree", () => {
    const nestedHoverColumn: TableField<any> = {
      name: "scientificMetadata.my-group",
      header: "Metadata",
      hoverContent: true,
      type: "hoverContent",
    };
    const row = {
      scientificMetadata: {
        "my-group": {
          nested: {
            value: 42,
          },
        },
        other: {
          value: "not shown",
        },
      },
    };

    expect(component.isScientificMetadataColumn(nestedHoverColumn)).toBeTrue();
    expect(component.hasScientificMetadata(row, nestedHoverColumn)).toBeTrue();
    expect(component.getScientificMetadata(row, nestedHoverColumn)).toEqual(
      row.scientificMetadata["my-group"],
    );
  });

  it("treats missing nested scientific metadata hover content as empty", () => {
    const nestedHoverColumn: TableField<any> = {
      name: "scientificMetadata.my-group",
      header: "Metadata",
      hoverContent: true,
      type: "hoverContent",
    };
    const row = {
      scientificMetadata: {
        other: {
          value: "not shown",
        },
      },
    };

    expect(component.hasScientificMetadata(row, nestedHoverColumn)).toBeFalse();
    expect(
      component.getScientificMetadata(row, nestedHoverColumn),
    ).toBeUndefined();
  });

  describe("#getColumnValue()", () => {
    it("applies the filesize pipe", () => {
      const column: TableField<any> = { name: "size", pipe: "filesize" };

      expect(component.getColumnValue({ size: 2048 }, column)).toEqual("2 KiB");
    });

    it("applies the timeduration pipe", () => {
      const column: TableField<any> = {
        name: "duration",
        pipe: "timeduration",
      };

      expect(component.getColumnValue({ duration: 3725 }, column)).toEqual(
        "1h 2m 5s",
      );
    });

    it("applies the date pipe with the format from pipeArgs", () => {
      const column: TableField<any> = {
        name: "time",
        pipe: "date",
        pipeArgs: ["yyyy-MM-dd"],
      };

      expect(
        component.getColumnValue({ time: "2019-09-06T13:11:37.102Z" }, column),
      ).toEqual("2019-09-06");
    });

    it("returns the raw value for an unknown pipe", () => {
      const column = {
        name: "size",
        pipe: "unknown",
      } as unknown as TableField<any>;

      expect(component.getColumnValue({ size: 42 }, column)).toEqual(42);
    });

    it("returns emptyValue when the value is missing", () => {
      const column: TableField<any> = {
        name: "nested.value",
        emptyValue: "N/A",
      };

      expect(component.getColumnValue({ nested: {} }, column)).toEqual("N/A");
      expect(component.getColumnValue({}, { name: "x" })).toEqual("");
    });

    it("falls back to emptyValue when a pipe returns nothing", () => {
      const column: TableField<any> = {
        name: "time",
        pipe: "date",
        pipeArgs: ["yyyy"],
        emptyValue: "-",
      };
      spyOn(DatePipe.prototype, "transform").and.returnValue(null);

      expect(component.getColumnValue({ time: "not a date" }, column)).toEqual(
        "-",
      );
    });

    it("joins comma separated fields without applying emptyValue to each one", () => {
      const column: TableField<any> = { name: "a, b", emptyValue: "N/A" };

      expect(component.getColumnValue({ a: "x" }, column)).toEqual("x");
      expect(component.getColumnValue({ a: "x", b: "y" }, column)).toEqual(
        "x, y",
      );
    });
  });
});

@Component({
  template: `<dynamic-mat-table
    tableName="sortTestTable"
    pagingMode="server-side"
    [columns]="columns"
    [setting]="setting"
    [disableSortClear]="disableSortClear"
    [dataSource]="dataSource"
    [pagination]="pagination"
    (onTableEvent)="events.push($event)"
  ></dynamic-mat-table>`,
  standalone: false,
})
class SortHostComponent {
  columns: TableField<any>[] = [
    { name: "datasetName", header: "Dataset Name" },
    { name: "creationTime", header: "Creation Time" },
  ];
  setting: ITableSetting = {
    tableSort: { sortColumn: "creationTime", sortDirection: "desc" },
  };
  disableSortClear = false;
  dataSource = new BehaviorSubject<any[]>([
    { datasetName: "a", creationTime: "2026-01-01" },
  ]);
  pagination = { pageIndex: 0, pageSize: 10, length: 1 };
  events: ITableEvent[] = [];
}

describe("DynamicMatTableComponent sort header", () => {
  let fixture: ComponentFixture<SortHostComponent>;
  let host: SortHostComponent;

  const matSort = () =>
    fixture.debugElement.query(By.directive(MatSort)).injector.get(MatSort);
  const sortEvents = () =>
    host.events.filter((e) => e.event === TableEventType.SortChanged);
  const sortedHeaders = () =>
    fixture.debugElement
      .queryAll(By.css("[mat-sort-header]"))
      .map((header) => header.nativeElement as HTMLElement)
      .filter((header) => header.getAttribute("aria-sort") !== "none")
      .map((header) => ({
        header: header.textContent.trim(),
        sort: header.getAttribute("aria-sort"),
      }));

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [SortHostComponent],
      imports: [
        DynamicMatTableModule.forRoot({}),
        NoopAnimationsModule,
        StoreModule.forRoot({}),
      ],
      providers: [
        DatePipe,
        { provide: TranslateService, useValue: { instant: (k: string) => k } },
        { provide: AppConfigService, useValue: { getConfig: () => ({}) } },
        {
          provide: EventsService,
          useValue: {
            connectionError$: of(false),
            evicted$: of(false),
            message$: EMPTY,
          },
        },
      ],
    });
    fixture = TestBed.createComponent(SortHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("shows the sort of the setting when the table is created", () => {
    expect(matSort().active).toBe("creationTime");
    expect(matSort().direction).toBe("desc");
    expect(sortedHeaders()).toEqual([
      { header: "Creation Time", sort: "descending" },
    ]);
    expect(sortEvents()).toEqual([]);
  });

  it("follows the sort of the setting when it changes later", () => {
    host.setting = {
      ...host.setting,
      tableSort: { sortColumn: "datasetName", sortDirection: "asc" },
    };
    fixture.detectChanges();

    expect(matSort().active).toBe("datasetName");
    expect(matSort().direction).toBe("asc");
    expect(sortedHeaders()).toEqual([
      { header: "Dataset Name", sort: "ascending" },
    ]);
    // only a click of the user is a sort event
    expect(sortEvents()).toEqual([]);
  });

  const clickHeader = (name: string) => {
    fixture.debugElement
      .queryAll(By.css("[mat-sort-header]"))
      .find((h) => h.nativeElement.textContent.trim() === name)
      .nativeElement.click();
    fixture.detectChanges();
  };

  it("clears the sort after descending by default", () => {
    clickHeader("Creation Time");

    expect(sortEvents()[0].sender).toEqual({
      active: "creationTime",
      direction: "",
    });
    expect(sortedHeaders()).toEqual([]);
  });

  it("switches back to ascending when the sort can't be cleared", () => {
    host.disableSortClear = true;
    fixture.detectChanges();

    clickHeader("Creation Time");

    expect(sortEvents()[0].sender).toEqual({
      active: "creationTime",
      direction: "asc",
    });
    expect(sortedHeaders()).toEqual([
      { header: "Creation Time", sort: "ascending" },
    ]);
  });

  it("emits a sort event when a header is clicked", () => {
    clickHeader("Dataset Name");

    expect(sortEvents().length).toBe(1);
    expect(sortEvents()[0].sender).toEqual({
      active: "datasetName",
      direction: "asc",
    });
  });
});

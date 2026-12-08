import { ChangeDetectorRef, Renderer2 } from "@angular/core";
import { BehaviorSubject, of, Subject } from "rxjs";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { DatePipe } from "@angular/common";
import { MatDialog } from "@angular/material/dialog";
import {
  Overlay,
  OverlayContainer,
  OverlayPositionBuilder,
} from "@angular/cdk/overlay";

import { DynamicMatTableComponent } from "./dynamic-mat-table.component";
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

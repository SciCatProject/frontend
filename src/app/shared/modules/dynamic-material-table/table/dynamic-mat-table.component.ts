import {
  Component,
  OnInit,
  AfterViewInit,
  ElementRef,
  ViewChild,
  TemplateRef,
  Renderer2,
  ChangeDetectorRef,
  Input,
  OnDestroy,
  Injector,
  ComponentRef,
  HostBinding,
  ChangeDetectionStrategy,
  EventEmitter,
  Directive,
  OnChanges,
  ViewContainerRef,
  SimpleChanges,
  HostListener,
} from "@angular/core";
import { TableCoreDirective } from "../cores/table.core.directive";
import { TableService } from "./dynamic-mat-table.service";
import { TableField } from "../models/table-field.model";
import { MatDialog } from "@angular/material/dialog";
import {
  trigger,
  transition,
  style,
  animate,
  query,
  stagger,
  state,
} from "@angular/animations";
import { ResizeColumn } from "../models/resize-column.mode";
import { CdkDragDrop, moveItemInArray } from "@angular/cdk/drag-drop";
import { HashMap, isNullorUndefined } from "../cores/type";
import {
  SettingItem,
  ITableSetting,
  TableSettingEventType,
  TableSetting,
} from "../models/table-setting.model";
import { debounceTime, delay, filter } from "rxjs/operators";
import { combineLatest, Subject, Subscription, timer } from "rxjs";
import { MatMenuTrigger } from "@angular/material/menu";
import { ContextMenuItem } from "../models/context-menu.model";
import {
  ConnectedPosition,
  Overlay,
  OverlayContainer,
  OverlayPositionBuilder,
  OverlayRef,
} from "@angular/cdk/overlay";
import { requestFullscreen } from "../utilizes/html.helper";
import { TooltipComponent } from "../tooltip/tooltip.component";
import { ComponentPortal } from "@angular/cdk/portal";
import { PageEvent } from "@angular/material/paginator";
import {
  IRowEvent,
  RowEventType,
  TableEventType,
  TableRow,
} from "../models/table-row.model";
import { PrintTableDialogComponent } from "./extensions/print-dialog/print-dialog.component";
import {
  TableMenuAction,
  TableMenuActionChange,
} from "../models/table-menu.model";
import { TableDataSource } from "../cores/table-data-source";
import { DatePipe } from "@angular/common";
import { FileSizePipe } from "shared/pipes/filesize.pipe";
import { TimeDurationPipe } from "shared/pipes/time-duration.pipe";
import { AppConfigService } from "app-config.service";
import { EventsService } from "shared/events.service";
import { get as lodashGet } from "lodash-es";

export interface IDynamicCell {
  row: TableRow;
  column: TableField<any>;
  parent: DynamicMatTableComponent<any>;
  onRowEvent?: EventEmitter<IRowEvent<any>>;
}

// NOTE: This directive is in the same file as the parent component to avoind production build error (https://angular.dev/errors/NG3003).
// (https://github.com/angular/angular/issues/43227#issuecomment-904173738)
@Directive({
  selector: "[appDynamicCell]",
  standalone: false,
})
export class DynamicCellDirective implements OnChanges, OnDestroy {
  @Input() component: any;
  @Input() column: TableField<any>;
  @Input() row: any;
  @Input() onRowEvent: EventEmitter<IRowEvent<any>>;
  componentRef: ComponentRef<IDynamicCell> = null;

  constructor(
    private vc: ViewContainerRef,
    private parent: DynamicMatTableComponent<any>,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (this.componentRef === null || this.componentRef === undefined) {
      this.initComponent();
    }
    // pass input parameters
    if (changes.column && changes.column.currentValue) {
      this.componentRef.instance.column = this.column;
    }
    if (changes.row && changes.row.currentValue) {
      (this.componentRef.instance as any).row = this.row;
    }
    if (changes.onRowEvent && changes.onRowEvent.currentValue) {
      (this.componentRef.instance as any).onRowEvent = this.onRowEvent;
    }
  }

  ngOnDestroy(): void {
    if (this.componentRef) {
      this.componentRef.destroy();
    }
  }

  initComponent() {
    try {
      this.componentRef = this.vc.createComponent<IDynamicCell>(this.component);
      this.updateInput();
    } catch (e) {
      console.warn(e);
    }
  }

  updateInput() {
    if (this.parent) {
      (this.componentRef.instance as IDynamicCell).parent = this.parent;
    }
    if (this.column) {
      this.componentRef.instance.column = this.column;
    }
    if (this.row) {
      (this.componentRef.instance as IDynamicCell).row = this.row;
    }
    if (this.onRowEvent) {
      (this.componentRef.instance as IDynamicCell).onRowEvent = this.onRowEvent;
    }
  }
}

export const tableAnimation = trigger("tableAnimation", [
  transition("void => *", [
    query(":enter", style({ transform: "translateX(-50%)", opacity: 0 }), {
      //limit: 5,
      optional: true,
    }),
    query(
      ":enter",
      stagger("0.01s", [
        animate(
          "0.5s ease",
          style({ transform: "translateX(0%)", opacity: 1 }),
        ),
      ]),
      {
        optional: true,
      },
    ),
  ]),
]);

export const expandAnimation = trigger("detailExpand", [
  state("collapsed", style({ height: "0px", minHeight: "0" })),
  state("expanded", style({ height: "*" })),
  transition(
    "expanded <=> collapsed",
    animate("100ms cubic-bezier(0.4, 0.0, 0.2, 1)"),
  ),
]);

@Component({
  selector: "dynamic-mat-table",
  templateUrl: "./dynamic-mat-table.component.html",
  styleUrls: ["./dynamic-mat-table.component.scss"],
  animations: [tableAnimation, expandAnimation],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
  host: {
    "[class.disable-border]": "disableBorder",
    "[class.live-border]": "realTimeEnabled && liveBorder",
  },
})
export class DynamicMatTableComponent<T extends TableRow>
  extends TableCoreDirective<T>
  implements OnInit, OnChanges, AfterViewInit, OnDestroy
{
  // Private fields
  private dragDropData = { dragColumnIndex: -1, dropColumnIndex: -1 };
  private eventsSubscription: Subscription;
  private liveConnectionErrSub?: Subscription;
  private reportedText = "";

  // Public fields
  globalSearchUpdate = new Subject<string>();
  init = false;
  hoverKey: string | null = null;
  pinnedHoverKey: string | null = null;
  currentContextMenuSender: any = {};
  highlighted = new Set<string>();
  liveBorder = false;

  @HostBinding("style.height.px") height = null;

  // View/Content refs
  @ViewChild("tooltip") tooltipRef!: TemplateRef<any>;
  @ViewChild(MatMenuTrigger) contextMenu: MatMenuTrigger;
  public contextMenuPosition = { x: "0px", y: "0px" };
  @ViewChild("printRef", { static: true }) printRef!: TemplateRef<any>;
  @ViewChild("printContentRef", { static: true }) printContentRef!: ElementRef;
  @ViewChild("tbl", { static: true }) tbl: ElementRef;

  // Other public fields
  printing = true;
  printTemplate: TemplateRef<any> = null;
  public resizeColumn: ResizeColumn = new ResizeColumn();
  /* mouse resize */
  resizableMousemove: () => void;
  resizableMouseup: () => void;
  /* Tooltip */
  overlayRef: OverlayRef = null;
  /** Overlay positions for hover */
  overlayPositions: ConnectedPosition[] = [
    {
      originX: "center",
      originY: "top",
      overlayX: "center",
      overlayY: "bottom",
      offsetY: -4,
    },
    {
      originX: "center",
      originY: "bottom",
      overlayX: "center",
      overlayY: "top",
      offsetY: 4,
    },
    {
      originX: "start",
      originY: "center",
      overlayX: "end",
      overlayY: "center",
      offsetX: -4,
    },
    {
      originX: "end",
      originY: "center",
      overlayX: "start",
      overlayY: "center",
      offsetX: 4,
    },
  ];
  /** Overlay positions for the thumbnail preview, to the right of the thumbnail first */
  thumbnailPreviewPositions: ConnectedPosition[] = [
    {
      originX: "end",
      originY: "center",
      overlayX: "start",
      overlayY: "center",
      offsetX: 8,
    },
    {
      originX: "start",
      originY: "center",
      overlayX: "end",
      overlayY: "center",
      offsetX: -8,
    },
  ];
  /** Overlay positions for metadata hover */
  metadataOverlayPositions: ConnectedPosition[] = [
    {
      originX: "center",
      originY: "center",
      overlayX: "center",
      overlayY: "center",
      offsetX: 8,
    },
    {
      originX: "center",
      originY: "center",
      overlayX: "center",
      overlayY: "center",
      offsetX: -8,
    },
  ];

  standardDataSource: TableDataSource<T>;

  @Input()
  get setting() {
    return this.tableSetting;
  }
  set setting(value: ITableSetting) {
    if (!isNullorUndefined(value)) {
      value.alternativeRowStyle =
        value.alternativeRowStyle || this.tableSetting.alternativeRowStyle;
      value.columnSetting =
        value.columnSetting || this.tableSetting.columnSetting;
      value.direction = value.direction || this.tableSetting.direction;
      value.normalRowStyle =
        value.normalRowStyle || this.tableSetting.normalRowStyle;
      value.visibleActionMenu =
        value.visibleActionMenu || this.tableSetting.visibleActionMenu;
      value.visibleTableMenu =
        value.visibleTableMenu || this.tableSetting.visibleTableMenu;
      value.autoHeight = value.autoHeight || this.tableSetting.autoHeight;
      value.saveSettingMode =
        value.saveSettingMode || this.tableSetting.saveSettingMode || "simple";
      if (this.pagination) {
        this.pagination.pageSize =
          value.pageSize ||
          this.tableSetting.pageSize ||
          this.pagination.pageSize;
      }
      /* Dynamic Cell must update when setting change */
      value?.columnSetting?.forEach((column) => {
        const originalColumn = this.columns?.find(
          (c) => c.name === column.name,
        );
        if (originalColumn) {
          column = { ...originalColumn, ...column };
        }
      });
      this.tableSetting = value;
      this.setDisplayedColumns();
    }
  }

  // a click on a sorted header only switches the direction, for tables that
  // always have a sort
  @Input() disableSortClear = false;

  @Input() emptyMessage = "No data available";
  @Input() emptyIcon = "info";
  @Input() sideFilterCollapsed = false;
  @Input() set latestUpdatedId(id: string) {
    if (!id || this.highlighted.has(id)) return;
    this.highlighted.add(id);
    timer(10000).subscribe(() => {
      this.highlighted.delete(id);
    });
  }

  appConfig = this.appConfigService.getConfig();

  constructor(
    public dialog: MatDialog,
    private renderer: Renderer2,
    public tableService: TableService,
    public cdr: ChangeDetectorRef,
    public overlay: Overlay,
    private overlayContainer: OverlayContainer,
    private overlayPositionBuilder: OverlayPositionBuilder,
    public readonly config: TableSetting,
    private datePipe: DatePipe,
    private fileSizePipe: FileSizePipe,
    private timeDurationPipe: TimeDurationPipe,
    public appConfigService: AppConfigService,
    public eventsService: EventsService,
  ) {
    super(tableService, cdr, config);

    this.standardDataSource = new TableDataSource<T>([]);
    this.overlayContainer
      .getContainerElement()
      .addEventListener("contextmenu", (e) => {
        e.preventDefault();
        return false;
      });

    this.eventsSubscription = this.resizeColumn.widthUpdate
      .pipe(
        delay(150),
        filter((data) => data.e.columnIndex >= 0) /* Checkbox Column */,
      )
      .subscribe((data) => {
        let i = data.e.columnIndex;
        if (data.e.resizeHandler === "left") {
          const visibleColumns = this.columns.filter(
            (c) => c.display !== "hidden" && c.index < data.e.columnIndex,
          );
          i = visibleColumns[visibleColumns.length - 1].index;
        }
        const unit = this.columns[i].widthUnit || "px";
        let style = "";
        if (this.columns[i].minWidth) {
          data.w = Math.min(this.columns[i].minWidth, data.w);
        }
        if (unit === "px") {
          style = data.w + "px";
        } else if (unit === "%") {
          const widthChanges =
            (this.tableSetting.columnSetting[i].width ?? 0) - data.w;
          style = `calc( ${this.columns[i].widthPercentage}% + ${widthChanges}px)`;
        }
        this.columns[i].style = {
          ...this.columns[i].style,
          "max-width": style,
          "min-width": style,
        };
        /* store latest width in setting if exists */
        if (this.tableSetting.columnSetting[i]) {
          this.tableSetting.columnSetting[i].width = data.w;
        }
        this.refreshGrid();
      });

    this.globalSearchUpdate
      .pipe(
        debounceTime(500),
        filter((value) => value !== this.reportedText),
      )
      .subscribe((value) => {
        this.globalTextSearch_onChange(value);
      });
  }

  private normalizeColumnName(column?: TableField<T>) {
    return (column?.name || "").trim();
  }

  private applyColumnPipe(value: unknown, column: TableField<any>) {
    const pipeArgs = column.pipeArgs ?? [];

    switch (column.pipe) {
      case "date":
        return this.datePipe.transform(value as string, pipeArgs[0] as string);
      case "filesize":
        return this.fileSizePipe.transform(Number(value));
      case "timeduration":
        return this.timeDurationPipe.transform(Number(value));
      default:
        return value;
    }
  }

  makeKey = (row: any, col: any) => (row?.id ?? row) + "::" + col?.name;

  @HostListener("document:click")
  onDocumentClick() {
    if (this.pinnedHoverKey) {
      this.closePinnedHoverCard();
    }
  }

  @HostListener("document:keydown.escape")
  onEscapeKey() {
    if (this.pinnedHoverKey) {
      this.closePinnedHoverCard();
    }
  }

  isHoverCardOpen(row: any, column: TableField<T>) {
    const key = this.makeKey(row, column);
    return this.hoverKey === key || this.pinnedHoverKey === key;
  }

  isHoverCardPinned(row: any, column: TableField<T>) {
    return this.pinnedHoverKey === this.makeKey(row, column);
  }

  onHoverCardTriggerEnter(row: any, column: TableField<T>) {
    const key = this.makeKey(row, column);
    if (this.pinnedHoverKey && this.pinnedHoverKey !== key) {
      return;
    }

    this.hoverKey = key;
  }

  onHoverCardTriggerLeave(row: any, column: TableField<T>) {
    const key = this.makeKey(row, column);
    if (this.pinnedHoverKey === key) {
      return;
    }

    if (this.hoverKey === key) {
      this.hoverKey = null;
    }
  }

  onHoverCardContentEnter(row: any, column: TableField<T>) {
    this.hoverKey = this.makeKey(row, column);
  }

  onHoverCardContentLeave(row: any, column: TableField<T>) {
    this.onHoverCardTriggerLeave(row, column);
  }

  togglePinnedHoverCard(event: MouseEvent, row: any, column: TableField<T>) {
    event.preventDefault();
    this.stopEventPropagation(event);

    const key = this.makeKey(row, column);
    if (this.pinnedHoverKey === key) {
      this.closePinnedHoverCard();
      return;
    }

    this.pinnedHoverKey = key;
    this.hoverKey = key;
  }

  closePinnedHoverCard() {
    this.pinnedHoverKey = null;
    this.hoverKey = null;
  }

  stopEventPropagation(event: Event) {
    event.stopPropagation();
  }

  isScientificMetadataColumn(column: TableField<T>) {
    const name = this.normalizeColumnName(column);
    return (
      name === "scientificMetadata" || name.startsWith("scientificMetadata.")
    );
  }

  getScientificMetadata(row: Record<string, unknown>, column?: TableField<T>) {
    const metadata = row?.scientificMetadata as Record<string, unknown>;
    const name = this.normalizeColumnName(column);

    if (
      !name ||
      name === "scientificMetadata" ||
      !name.startsWith("scientificMetadata.")
    ) {
      return metadata;
    }

    return lodashGet(row, name);
  }

  hasScientificMetadata(row: Record<string, unknown>, column?: TableField<T>) {
    const metadata = this.getScientificMetadata(row, column);
    return (
      !!metadata &&
      typeof metadata === "object" &&
      Object.keys(metadata).length > 0
    );
  }

  ngAfterViewInit(): void {
    this.standardDataSource.paginator = this.paginator;
    this.standardDataSource.sort = this.sort;
    this.dataSource.subscribe((x) => {
      x = x || [];
      // a removed row sends no mouseleave and its index is reused
      this.hoverKey = null;
      this.rowSelectionModel.clear();
      this.initSystemField(x);
      this.standardDataSource.data = x;
      this.refreshUI();
    });

    this.standardDataSource.sort.sortChange.subscribe((sort) => {
      if (this.pagination) {
        this.pagination.pageIndex = 0;
      }
      this.onTableEvent.emit({
        event: TableEventType.SortChanged,
        sender: sort,
      });
    });
  }

  tooltip_onChanged(
    column: TableField<T>,
    row: any,
    elementRef: any,
    show: boolean,
  ) {
    if (column.cellTooltipEnable === true) {
      if (show === true && row[column.name]) {
        if (this.overlayRef !== null) {
          this.closeTooltip();
        }

        const positionStrategy = this.overlayPositionBuilder
          .flexibleConnectedTo(elementRef)
          .withPositions([
            {
              originX: "center",
              originY: "top",
              overlayX: "center",
              overlayY: "bottom",
              offsetY: -8,
            },
          ]);

        this.overlayRef = this.overlay.create({ positionStrategy });

        const option = {
          providers: [
            {
              provide: "tooltipConfig",
              useValue: row[column.name],
            },
          ],
        };

        const injector = Injector.create(option);
        const tooltipRef: ComponentRef<TooltipComponent> =
          this.overlayRef.attach(
            new ComponentPortal(TooltipComponent, null, injector),
          );
        setTimeout(() => {
          tooltipRef.destroy();
        }, 5000);
      } else if (show === false && this.overlayRef !== null) {
        this.closeTooltip();
      }
    }
  }

  closeTooltip() {
    this.overlayRef?.detach();
    this.overlayRef = null;
  }
  ellipsis(column: TableField<T>, cell = true) {
    if (cell === true && column.cellEllipsisRow > 0) {
      return {
        display: "-webkit-box",
        "-webkit-line-clamp": column?.cellEllipsisRow,
        "-webkit-box-orient": "vertical",
        overflow: "hidden",
        "white-space": "pre-wrap",
      };
    } else if (cell === true && column.headerEllipsisRow > 0) {
      return {
        display: "-webkit-box",
        "-webkit-line-clamp": column?.headerEllipsisRow,
        "-webkit-box-orient": "vertical",
        overflow: "hidden",
        "white-space": "pre-wrap",
      };
    }

    return {};
  }

  indexTrackFn = (index: number, row: any) => {
    return row?._id ?? index;
  };

  trackColumn(index: number, item: TableField<T>): string {
    return `${item.index}`;
  }

  ngOnDestroy(): void {
    if (this.eventsSubscription) {
      this.eventsSubscription.unsubscribe();
    }
    if (this.liveConnectionErrSub) {
      this.liveConnectionErrSub.unsubscribe();
    }
    this.closePinnedHoverCard();
    this.closeTooltip();
  }

  public refreshUI() {
    if (this.tableSetting.autoHeight === true) {
      this.height = this.autoHeight();
    } else {
      this.height = null;
    }
    this.refreshColumn(this.tableColumns);
    this.tvsDataSource.columns = this.columns;

    this.cdr.detectChanges();
  }

  ngOnChanges({ globalTextSearch }: SimpleChanges) {
    if (globalTextSearch) {
      this.reportedText = globalTextSearch.currentValue;
    }
  }

  ngOnInit() {
    setTimeout(() => {
      this.init = true;
      this.cdr.detectChanges();
    }, 10);

    if (this.dataSource) {
      this.dataSource.subscribe((data) => {
        if (this.standardDataSource) {
          this.standardDataSource.data = data;
        }
        if (this.tvsDataSource) {
          this.tvsDataSource.data = data;
        }
      });
    }

    this.liveConnectionErrSub = combineLatest([
      this.eventsService.connectionError$,
      this.eventsService.evicted$,
    ]).subscribe(([hasError, evicted]) => {
      this.liveBorder = !hasError && !evicted;
    });
  }

  public get inverseOfTranslation(): number {
    return 0;
  }

  headerClass(column: TableField<T>) {
    return column?.classNames;
  }

  rowStyle(row) {
    let style: any = row?.option?.style || {};
    if (this.setting.alternativeRowStyle && row.id % 2 === 0) {
      // style is high priority
      style = { ...this.setting.alternativeRowStyle, ...style };
    }
    if (this.setting.rowStyle) {
      style = { ...this.setting.rowStyle, ...style };
    }
    return style;
  }

  cellClass(option, column) {
    let className = null;
    if (option && column.name) {
      className = option[column.name] ? option[column.name].style : null;
    }

    if (className === null) {
      return column.cellClass;
    } else {
      return { ...className, ...column.cellClass };
    }
  }

  columnName(row: any, column: TableField<any>) {
    if (column.customRender) {
      return column.customRender(column, row);
    }
    return row[column.name];
  }

  renderContentIconLink(row: any, column: TableField<any>) {
    if (column.contentIconLink) {
      return column.contentIconLink(column, row);
    }

    return null;
  }

  cellStyle(option: HashMap<any>, column) {
    let style = null;
    if (option && column.name) {
      style = option[column.name] ? option[column.name].style : null;
    }
    /* consider to column width resize */
    if (style === null) {
      return { ...column.cellStyle, ...column.style };
    } else {
      return { ...style, ...column.cellStyle, ...column?.style };
    }
  }

  cellIcon(option, cellName) {
    if (option && cellName) {
      return option[cellName] ? option[cellName].icon : null;
    } else {
      return null;
    }
  }

  onContextMenu(event: MouseEvent, column: TableField<T>, row: any) {
    if (
      this.currentContextMenuSender?.time &&
      new Date().getTime() - this.currentContextMenuSender.time < 500
    ) {
      return;
    }
    this.contextMenu.closeMenu();
    if (this.contextMenuItems?.length === 0) {
      return;
    }
    event.preventDefault();
    this.contextMenuPosition.x = event.clientX + "px";
    this.contextMenuPosition.y = event.clientY + "px";
    this.currentContextMenuSender = {
      column: column,
      row: row,
      time: new Date().getTime(),
    };
    this.contextMenu.menuData = this.currentContextMenuSender;
    this.contextMenu.menu.focusFirstItem("mouse");
    this.onRowEvent.emit({
      event: RowEventType.BeforeContextMenuOpen,
      sender: { row: row, column: column, contextMenu: this.contextMenuItems },
    });
    this.contextMenu.openMenu();
  }

  onContextMenuItemClick(data: ContextMenuItem) {
    this.contextMenu.menuData.item = data;
    this.onRowEvent.emit({
      event: RowEventType.ContextMenuClick,
      sender: this.contextMenu.menuData,
    });
  }

  tableMenuActionChange(e: TableMenuActionChange) {
    if (e.type === TableMenuAction.TableSetting) {
      this.settingChange.emit({
        type: TableSettingEventType.apply,
        setting: this.tableSetting,
      });
      this.refreshColumn(this.tableSetting.columnSetting);
    } else if (e.type === TableMenuAction.DefaultSetting) {
      (this.setting.settingList || []).forEach((setting) => {
        if (setting.settingName === e.data) {
          setting.isDefaultSetting = true;
        } else {
          setting.isDefaultSetting = false;
        }
      });
      this.settingChange.emit({
        type: TableSettingEventType.default,
        setting: this.tableSetting,
      });
    } else if (e.type === TableMenuAction.DefaultSimpleSetting) {
      const columns = [];
      const defaultColumns = this.setting.settingList.find(
        (s) => s.isDefaultSetting,
      );
      defaultColumns.columnSetting.forEach((c) => {
        columns.push(Object.assign({}, c));
      });
      this.tableSetting.columnSetting = columns;
      this.refreshColumn(columns);
      this.refreshUI();
      this.settingChange.emit({
        type: TableSettingEventType.reset,
        setting: this.tableSetting,
      });
    } else if (e.type === TableMenuAction.SaveSetting) {
      const newSetting = Object.assign({}, this.setting);
      delete newSetting.settingList;
      newSetting.settingName = e.data || this.tableName;
      const settingIndex = (this.setting.settingList || []).findIndex(
        (f) => f.settingName === newSetting.settingName,
      );
      if (settingIndex === -1) {
        this.setting.settingList.push(JSON.parse(JSON.stringify(newSetting)));
        this.settingChange.emit({
          type: TableSettingEventType.create,
          setting: this.tableSetting,
        });
      } else {
        this.setting.settingList[settingIndex] = JSON.parse(
          JSON.stringify(newSetting),
        );
        this.settingChange.emit({
          type: TableSettingEventType.save,
          setting: this.tableSetting,
        });
      }
    } else if (e.type === TableMenuAction.SaveSimpleSetting) {
      const newSetting = Object.assign({}, this.setting);
      delete newSetting.settingList;
      newSetting.settingName = this.tableName;
      const settingIndex = (this.setting.settingList || []).findIndex(
        (f) => f.settingName === newSetting.settingName,
      );
      if (settingIndex === -1) {
        this.setting.settingList.push(JSON.parse(JSON.stringify(newSetting)));
        this.settingChange.emit({
          type: TableSettingEventType.create,
          setting: newSetting,
        });
      } else {
        this.setting.settingList[settingIndex] = JSON.parse(
          JSON.stringify(newSetting),
        );
        this.settingChange.emit({
          type: TableSettingEventType.save,
          setting: newSetting,
        });
      }
    } else if (e.type === TableMenuAction.DeleteSetting) {
      this.setting.settingList = this.setting.settingList.filter(
        (s) => s.settingName !== e.data.settingName,
      );
      this.setting.columnSetting
        .filter((f) => f.display === "hidden")
        .forEach((f) => (f.display = "visible"));
      this.refreshColumn(this.setting.columnSetting);
      this.settingChange.emit({
        type: TableSettingEventType.delete,
        setting: this.tableSetting,
      });
    } else if (e.type === TableMenuAction.SelectSetting) {
      if (e.data != null) {
        let setting: SettingItem = null;
        this.setting.settingList.forEach((s) => {
          if (s.settingName === e.data) {
            s.isCurrentSetting = true;
            setting = Object.assign(
              {},
              this.setting.settingList.find((s) => s.settingName === e.data),
            );
          } else {
            s.isCurrentSetting = false;
          }
        });
        setting.settingList = this.setting.settingList;
        delete setting.isCurrentSetting;
        delete setting.isDefaultSetting;
        if (
          this.pagingMode !== "none" &&
          this.pagination.pageSize != setting?.pageSize
        ) {
          this.pagination.pageSize =
            setting?.pageSize || this.pagination.pageSize;
          this.paginationChange.emit(this.pagination);
        }
        /* Dynamic Cell must update when setting change */
        setting.columnSetting?.forEach((column) => {
          const originalColumn = this.columns.find(
            (c) => c.name === column.name,
          );
          column = { ...originalColumn, ...column };
        });
        this.tableSetting = setting;
        this.refreshColumn(this.setting.columnSetting);
        this.settingChange.emit({
          type: TableSettingEventType.select,
          setting: this.tableSetting,
        });
      } else {
        const columns = [];
        const defaultColumns = this.setting.settingList.find(
          (s) => s.isDefaultSetting,
        );
        defaultColumns.columnSetting.forEach((c) => {
          columns.push(Object.assign({}, c));
        });
        this.refreshColumn(columns);
        this.refreshUI();
      }
    } else if (e.type === TableMenuAction.FullScreenMode) {
      requestFullscreen(this.tbl);
    } else if (e.type === TableMenuAction.Download) {
      this.onTableEvent.emit({
        event: TableEventType.ExportData,
        sender: {
          type: e.data,
          columns: this.columns,
          data: this.standardDataSource.filteredData,
          dataSelection: this.rowSelectionModel,
        },
      });
      if (e.data === "CSV") {
        this.tableService.exportToCsv<T>(
          this.columns,
          this.standardDataSource.filteredData,
          this.rowSelectionModel,
        );
      } else if (e.data === "JSON") {
        this.tableService.exportToJson(
          this.standardDataSource.filteredData,
          this.rowSelectionModel,
        );
      }
    } else if (e.type === TableMenuAction.Print) {
      this.onTableEvent.emit({
        event: TableEventType.ExportData,
        sender: {
          type: TableMenuAction.Print,
          columns: this.columns,
          data: this.tvsDataSource.filteredData,
          dataSelection: this.rowSelectionModel,
        },
      });
      this.printConfig.title = this.printConfig.title || this.tableName;
      this.printConfig.direction = this.tableSetting.direction || "ltr";
      this.printConfig.columns = this.tableColumns.filter(
        (t) => t.display !== "hidden" && t.printable !== false,
      );
      this.printConfig.displayedFields = this.printConfig.columns.map(
        (o) => o.name,
      );
      this.printConfig.data = this.tvsDataSource.filteredData;
      const params = this.tvsDataSource.toTranslate();

      this.printConfig.tablePrintParameters = [];
      params.forEach((item) => {
        this.printConfig.tablePrintParameters.push(item);
      });

      this.dialog.open(PrintTableDialogComponent, {
        width: "90vw",
        data: this.printConfig,
      });
    }
  }

  rowMenuActionChange(contextMenuItem: ContextMenuItem, row: any) {
    this.onRowEvent.emit({
      event: RowEventType.RowActionMenu,
      sender: { row: row, action: contextMenuItem },
    });
  }

  pagination_onChange(e: PageEvent) {
    if (this.pagingMode !== "none") {
      this.tvsDataSource.refreshFilterPredicate();
      this.pagination.length = e.length;
      this.pagination.pageIndex = e.pageIndex;
      this.pagination.pageSize = e.pageSize;
      this.setting.pageSize =
        e.pageSize; /* Save Page Size when need in setting config */
      this.paginationChange.emit(this.pagination);
    }
  }

  globalTextSearch_onChange(newValue: string) {
    if (this.showGlobalTextSearch) {
      this.globalTextSearch = this.reportedText = newValue;
      this.globalTextSearchChange.emit(this.globalTextSearch);
    }
  }

  onGlobalTextSearchApply() {
    this.globalTextSearch_onChange(this.globalTextSearch);
    this.globalTextSearchApply.emit(this.globalTextSearch);
  }

  onGlobalTextSearchClear() {
    this.globalTextSearch = this.reportedText = "";
    this.globalSearchUpdate.next("");
    this.globalTextSearchChange.emit("");
    this.globalTextSearchApply.emit("");
  }

  onGlobalTextSearchEnter(event: Event) {
    event.preventDefault();
    this.onGlobalTextSearchApply();
  }

  autoHeight() {
    const minHeight =
      this.headerHeight +
      (this.rowHeight + 1) * this.dataSource.value.length +
      this.footerHeight * 0;
    return minHeight.toString();
  }

  reload_onClick() {
    this.onTableEvent.emit({ sender: null, event: TableEventType.ReloadData });
  }

  onResizeColumn(event: MouseEvent, index: number, type: "left" | "right") {
    this.resizeColumn.resizeHandler = type;
    this.resizeColumn.startX = event.pageX;
    if (this.resizeColumn.resizeHandler === "right") {
      this.resizeColumn.startWidth = (
        event.target as Node
      ).parentElement.clientWidth;
      this.resizeColumn.columnIndex = index;
    } else if (
      (event.target as Node).parentElement.previousElementSibling === null
    ) {
      /* for first column not resize */
      return;
    } else {
      this.resizeColumn.startWidth = (
        event.target as Node
      ).parentElement.previousElementSibling.clientWidth;
      this.resizeColumn.columnIndex = index;
    }
    event.preventDefault();
    this.mouseMove(index);
  }

  mouseMove(index: number) {
    this.resizableMousemove = this.renderer.listen(
      "document",
      "mousemove",
      (event) => {
        if (this.resizeColumn.resizeHandler !== null && event.buttons) {
          const rtl = this.direction === "rtl" ? -1 : 1;
          let width = 0;
          if (this.resizeColumn.resizeHandler === "right") {
            const dx = event.pageX - this.resizeColumn.startX;
            width = this.resizeColumn.startWidth + rtl * dx;
          } else {
            const dx = this.resizeColumn.startX - event.pageX;
            width = this.resizeColumn.startWidth - rtl * dx;
          }
          if (
            this.resizeColumn.columnIndex === index &&
            width > this.minWidth
          ) {
            this.resizeColumn.widthUpdate.next({
              e: this.resizeColumn,
              w: width,
            });
          }
        }
      },
    );
    this.resizableMouseup = this.renderer.listen(
      "document",
      "mouseup",
      (event) => {
        if (this.resizeColumn.resizeHandler !== null) {
          this.resizeColumn.resizeHandler = null;
          this.resizeColumn.columnIndex = -1;
          /* fix issue sticky column */
          this.table.updateStickyColumnStyles();
          /* Remove Event Listen */
          this.resizableMousemove();
        }
      },
    );
  }

  public expandRow(rowIndex: number, mode = true) {
    if (rowIndex === null || rowIndex === undefined) {
      throw "Row index is not defined.";
    }
    if (this.expandedElement === this.tvsDataSource.allData[rowIndex]) {
      this.expandedElement.option.expand = mode;
      this.expandedElement =
        this.expandedElement === this.tvsDataSource.allData[rowIndex]
          ? null
          : this.tvsDataSource.allData[rowIndex];
    } else {
      if (
        this.expandedElement &&
        this.expandedElement !== this.tvsDataSource.allData[rowIndex]
      ) {
        this.expandedElement.option.expand = false;
      }
      this.expandedElement = null;
      if (mode === true) {
        this.expandedElement =
          this.expandedElement === this.tvsDataSource.allData[rowIndex]
            ? null
            : this.tvsDataSource.allData[rowIndex];
        if (
          this.expandedElement.option === undefined ||
          this.expandedElement.option === null
        ) {
          this.expandedElement.option = { expand: false };
        }
        this.expandedElement.option.expand = true;
      }
    }
  }

  onRowSelection(e, row, column: TableField<T>) {
    if (
      this.rowSelectionMode &&
      this.rowSelectionMode !== "none" &&
      column.rowSelectable !== false
    ) {
      this.onRowSelectionChange(e, row);
    }
  }

  onCellClick(e, row, column: TableField<T>) {
    if (column.cellTooltipEnable === true) {
      this.closeTooltip(); /* Fixed BUG: Open Overlay when redirect to other route */
    }
    if (
      column.clickable !== false &&
      (column.clickType === null || column.clickType === "cell")
    ) {
      this.onRowEvent.emit({
        event: RowEventType.CellClick,
        sender: { row: row, column: column },
      });
    }
  }

  onLabelClick(e, row, column: TableField<T>) {
    if (column.clickable !== false && column.clickType === "label") {
      this.onRowEvent.emit({
        event: RowEventType.LabelClick,
        sender: { row: row, column: column, e: e },
      });
    }
  }

  onRowDblClick(e, row) {
    this.onRowEvent.emit({
      event: RowEventType.DoubleClick,
      sender: { row: row, e: e },
    });
  }

  onRowClick(e, row) {
    this.onRowEvent.emit({
      event: RowEventType.RowClick,
      sender: { row: row, e: e },
    });
  }

  getColumnValue(data: Record<string, unknown>, column: TableField<any>) {
    const fieldName = column.name.trim();

    if (fieldName.includes(",")) {
      const fields = fieldName.split(",").map((f) => f.trim());
      const values = fields.map((field) =>
        this.getColumnValue(data, { ...column, name: field, emptyValue: "" }),
      );
      return values.filter((value) => value !== "").join(", ");
    }

    // get nested value if name has dots
    const value = fieldName.includes(".")
      ? fieldName.split(".").reduce((acc, key) => acc?.[key], data)
      : data[fieldName];

    if (value === null || value === undefined) {
      return column.emptyValue || "";
    }

    // If column format for date is provided, format the value
    // Currently only supports date formatting, if there are other types in the future,
    // we should refactor this to a more generic solution
    if (column.type === "date") {
      try {
        if (!column.format) {
          console.log(
            "Default date format will be applied for column:",
            column,
          );
        }
        return this.datePipe.transform(value as string, column.format);
      } catch (e) {
        console.error("Date format error:", e);
        return value;
      }
    }

    if (column.pipe) {
      const pipedValue = this.applyColumnPipe(value, column);
      return pipedValue ?? column.emptyValue ?? "";
    }

    return value;
  }

  metadataNameHoverContent(row: any) {
    if (!row.human_name) {
      return `<strong>Metadata name: </strong><span class="metadata-name">${row.name}</span>`;
    }
    return (
      "<strong>Human readable name: </strong>" +
      (row.human_name || "") +
      "\n <strong>Metadata name: </strong>" +
      row.name
    );
  }

  /************************************ Drag & Drop Column *******************************************/

  dragStarted(event: Event) {}

  dropListDropped(event: CdkDragDrop<string[]>) {
    const displayedColumnIndexMap = this.columns
      .map((column, index) => ({ column, index }))
      .filter(({ column }) => column.display !== "hidden");
    const from = displayedColumnIndexMap[event.previousIndex];
    const to = displayedColumnIndexMap[event.currentIndex];

    if (!from || !to || from.index === to.index) {
      return;
    }

    this.dragDropData.dropColumnIndex = to.index;
    this.moveColumn(from.index, to.index);
  }

  drop(event: CdkDragDrop<string[]>) {
    moveItemInArray(
      event.container.data,
      event.previousIndex,
      event.currentIndex,
    );
  }
  /************************************  *******************************************/

  copyProperty(from: any, to: any) {
    const keys = Object.keys(from);
    keys.forEach((key) => {
      if (from[key] !== undefined && from[key] === null) {
        to[key] = Array.isArray(from[key])
          ? Object.assign([], from[key])
          : Object.assign({}, from[key]);
      }
    });
  }
}

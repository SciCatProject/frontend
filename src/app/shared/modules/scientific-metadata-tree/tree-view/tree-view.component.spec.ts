import { DatePipe } from "@angular/common";
import { SimpleChange } from "@angular/core";
import { waitForAsync, ComponentFixture, TestBed } from "@angular/core/testing";
import { FormatNumberPipe } from "shared/pipes/format-number.pipe";
import { PrettyUnitPipe } from "shared/pipes/pretty-unit.pipe";
import { ScientificMetadataTreeModule } from "../scientific-metadata-tree.module";
import { TreeViewComponent } from "./tree-view.component";
import { BrowserAnimationsModule } from "@angular/platform-browser/animations";
import { AppConfigService } from "app-config.service";
import { provideHttpClient } from "@angular/common/http";
import { ScientificMetadataColumnsService } from "shared/services/scientific-metadata-columns.service";
import { Store } from "@ngrx/store";

const metadataFloatFormatConfig = {
  metadataFloatFormatEnabled: true,
  metadataFloatFormat: {
    significantDigits: 3,
    minCutoff: 0.001,
    maxCutoff: 1000,
  },
};

const addAsColumnEnabledConfig = {
  ...metadataFloatFormatConfig,
  scientificMetadataContextMenu: {
    enabled: true,
    addAsColumn: true,
  },
};

describe("TreeViewComponent", () => {
  let component: TreeViewComponent;
  let fixture: ComponentFixture<TreeViewComponent>;
  let scientificMetadataColumnsService: jasmine.SpyObj<ScientificMetadataColumnsService>;
  let appConfigService: jasmine.SpyObj<AppConfigService>;
  let store: jasmine.SpyObj<Store>;

  beforeEach(waitForAsync(() => {
    TestBed.resetTestingModule();
    scientificMetadataColumnsService =
      jasmine.createSpyObj<ScientificMetadataColumnsService>(
        "ScientificMetadataColumnsService",
        ["addMetadataColumn"],
        {
          addAsColumnAction: {
            name: "addAsColumn",
            text: "Add as column",
            color: undefined,
          },
          copyNameAction: {
            name: "copyName",
            text: "Copy name",
            color: undefined,
          },
          copyMachineNameAction: {
            name: "copyMachineName",
            text: "Copy machine name",
            color: undefined,
          },
          copyValueAction: {
            name: "copyValue",
            text: "Copy value",
            color: undefined,
          },
          copyFullValueAction: {
            name: "copyFullValue",
            text: "Copy full value",
            color: undefined,
          },
          copyFullEntryAction: {
            name: "copyFullEntry",
            text: "Copy full entry",
            color: undefined,
          },
        },
      );
    (scientificMetadataColumnsService as any).contextMenuActions = [
      scientificMetadataColumnsService.addAsColumnAction,
      scientificMetadataColumnsService.copyNameAction,
      scientificMetadataColumnsService.copyMachineNameAction,
      scientificMetadataColumnsService.copyValueAction,
      scientificMetadataColumnsService.copyFullValueAction,
      scientificMetadataColumnsService.copyFullEntryAction,
    ];
    store = jasmine.createSpyObj<Store>("Store", ["dispatch"]);
    appConfigService = jasmine.createSpyObj<AppConfigService>(
      "AppConfigService",
      ["getConfig"],
    );
    appConfigService.getConfig.and.returnValue(
      metadataFloatFormatConfig as any,
    );
    TestBed.configureTestingModule({
      declarations: [TreeViewComponent],
      imports: [ScientificMetadataTreeModule, BrowserAnimationsModule],
      providers: [
        DatePipe,
        PrettyUnitPipe,
        FormatNumberPipe,
        {
          provide: AppConfigService,
          useValue: appConfigService,
        },
        {
          provide: ScientificMetadataColumnsService,
          useValue: scientificMetadataColumnsService,
        },
        {
          provide: Store,
          useValue: store,
        },
        provideHttpClient(),
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(TreeViewComponent);
    component = fixture.componentInstance;
    component.metadata = {
      motors: {
        sampx: -0.03949844939218141,
        sampy: 0.003037629787175808,
        phi: 85.62724999999955,
        zoom: 35007.46875,
        focus: -0.2723789062500003,
        phiz: 0.18436550301217358,
        phiy: 0.21792454481296603,
      },
    };
    fixture.detectChanges();
  });

  [
    { enabled: false, copyValue: true },
    { enabled: true, copyValue: false },
  ].forEach((settings) => {
    it(`should ignore disabled copy actions: ${JSON.stringify(settings)}`, async () => {
      const clipboard = jasmine.createSpyObj<Clipboard>("Clipboard", [
        "writeText",
      ]);
      spyOnProperty(navigator, "clipboard", "get").and.returnValue(clipboard);
      appConfigService.getConfig.and.returnValue({
        ...metadataFloatFormatConfig,
        scientificMetadataContextMenu: settings,
      } as any);
      const disabled =
        TestBed.createComponent(TreeViewComponent).componentInstance;
      disabled.metadata = { key: 1 };
      disabled.ngOnInit();

      await disabled.onRowActionChange(
        disabled.treeControl.dataNodes[0],
        scientificMetadataColumnsService.copyValueAction,
      );

      expect(clipboard.writeText).not.toHaveBeenCalled();
      expect(store.dispatch).not.toHaveBeenCalled();
    });
  });

  describe("copy actions", () => {
    let clipboard: jasmine.SpyObj<Clipboard>;

    const entry = {
      value: 2.4,
      unit: "mm",
      human_name: "Beam Size",
      type: "quantity",
    };
    const settings = {
      enabled: true,
      copyName: true,
      copyMachineName: true,
      copyValue: true,
      copyFullValue: true,
      copyFullEntry: true,
    };

    const createTree = (metadata: any, overrides = {}) => {
      appConfigService.getConfig.and.returnValue({
        ...metadataFloatFormatConfig,
        scientificMetadataContextMenu: { ...settings, ...overrides },
      } as any);
      const tree = TestBed.createComponent(TreeViewComponent).componentInstance;
      tree.metadata = metadata;
      tree.ngOnInit();
      return tree;
    };

    beforeEach(() => {
      clipboard = jasmine.createSpyObj<Clipboard>("Clipboard", ["writeText"]);
      clipboard.writeText.and.resolveTo();
      spyOnProperty(navigator, "clipboard", "get").and.returnValue(clipboard);
    });

    [
      { action: "copyName", expected: "Beam Size" },
      { action: "copyMachineName", expected: "beam_size" },
      { action: "copyValue", expected: "2.4" },
      {
        action: "copyFullValue",
        expected: JSON.stringify({ value: 2.4, unit: "mm" }),
      },
      { action: "copyFullEntry", expected: JSON.stringify(entry) },
    ].forEach(({ action, expected }) => {
      it(`should copy ${action} for a nested metadata leaf`, async () => {
        const tree = createTree({ sample: { beam_size: entry } });
        const node = tree.treeControl.dataNodes.find(
          (item) => item.key === "beam_size",
        );
        const menuAction = tree
          .getActionsForNode(node)
          .find((item) => item.name === action);

        await tree.onRowActionChange(node, menuAction);

        expect(clipboard.writeText).toHaveBeenCalledOnceWith(expected);
        expect(store.dispatch).toHaveBeenCalledWith(
          jasmine.objectContaining({
            message: jasmine.objectContaining({ type: "success" }),
          }),
        );
      });
    });

    it("should fall back to the machine name and omit empty units", async () => {
      const tree = createTree({ key: { value: "text", unit: "" } });
      const node = tree.treeControl.dataNodes[0];
      await tree.onRowActionChange(
        node,
        scientificMetadataColumnsService.copyNameAction,
      );
      await tree.onRowActionChange(
        node,
        scientificMetadataColumnsService.copyFullValueAction,
      );

      expect(clipboard.writeText.calls.allArgs()).toEqual([["key"], ["text"]]);
    });

    it("should serialize null and empty object values", async () => {
      const tree = createTree({ nullEntry: null, objectEntry: {} });
      for (const node of tree.treeControl.dataNodes) {
        await tree.onRowActionChange(
          node,
          scientificMetadataColumnsService.copyValueAction,
        );
        await tree.onRowActionChange(
          node,
          scientificMetadataColumnsService.copyFullEntryAction,
        );
      }

      expect(clipboard.writeText.calls.allArgs()).toEqual([
        ["null"],
        ["null"],
        ["{}"],
        ["{}"],
      ]);
    });

    it("should expose only the configured action", () => {
      const tree = createTree(
        { key: 1 },
        {
          copyName: false,
          copyMachineName: false,
          copyFullValue: false,
          copyFullEntry: false,
        },
      );
      expect(
        tree
          .getActionsForNode(tree.treeControl.dataNodes[0])
          .map((action) => action.name),
      ).toEqual(["copyValue"]);
    });

    it("should reject copy actions on expandable or unaddressable nodes", async () => {
      const tree = createTree({ parent: { key: 1 } });
      const parent = tree.treeControl.dataNodes[0];
      const leaf = tree.treeControl.dataNodes[1];
      expect(tree.getActionsForNode(parent)).toEqual([]);
      await tree.onRowActionChange(
        parent,
        scientificMetadataColumnsService.copyValueAction,
      );
      leaf.columnName = "";
      expect(tree.getActionsForNode(leaf)).toEqual([]);
      await tree.onRowActionChange(
        leaf,
        scientificMetadataColumnsService.copyValueAction,
      );
      expect(clipboard.writeText).not.toHaveBeenCalled();
    });

    it("should report clipboard failures without a success message", async () => {
      const tree = createTree({ key: 1 });
      clipboard.writeText.and.rejectWith(new Error("Permission denied"));
      spyOn(console, "error");

      await tree.onRowActionChange(
        tree.treeControl.dataNodes[0],
        scientificMetadataColumnsService.copyValueAction,
      );

      expect(store.dispatch).toHaveBeenCalledTimes(1);
      expect(store.dispatch).toHaveBeenCalledWith(
        jasmine.objectContaining({
          message: jasmine.objectContaining({ type: "error" }),
        }),
      );
    });
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should hide add-as-column actions by default", () => {
    const leafNode = component.treeControl.dataNodes.find(
      (node) => node.key === "sampx",
    );

    expect(component.canShowAddAsColumn(leafNode)).toBeFalse();
  });

  it("should expose add-as-column actions for scientific metadata leaves when enabled", () => {
    appConfigService.getConfig.and.returnValue(addAsColumnEnabledConfig as any);

    const enabledFixture = TestBed.createComponent(TreeViewComponent);
    const enabledComponent = enabledFixture.componentInstance;
    enabledComponent.allowAddAsColumn = true;
    enabledComponent.metadata = {
      beam_size: {
        value: 2.4,
        unit: "mm",
        human_name: "Beam Size",
      },
    };
    enabledFixture.detectChanges();

    const leafNode = enabledComponent.treeControl.dataNodes.find(
      (node) => node.key === "beam_size",
    );

    expect(enabledComponent.canShowAddAsColumn(leafNode)).toBeTrue();
    expect(leafNode.columnName).toBe("scientificMetadata.beam_size.value");
    expect(enabledComponent.rowContextMenuItems).toEqual([
      scientificMetadataColumnsService.addAsColumnAction,
    ]);
  });

  it("should delegate nested scientific metadata leaves to the saved-column service", async () => {
    appConfigService.getConfig.and.returnValue(addAsColumnEnabledConfig as any);

    const enabledFixture = TestBed.createComponent(TreeViewComponent);
    const enabledComponent = enabledFixture.componentInstance;
    enabledComponent.allowAddAsColumn = true;
    enabledComponent.metadata = {
      sample: {
        beam_size: {
          value: 2.4,
          unit: "mm",
          human_name: "Beam Size",
        },
      },
    };
    enabledFixture.detectChanges();

    const leafNode = enabledComponent.treeControl.dataNodes.find(
      (node) => node.key === "beam_size",
    );

    await enabledComponent.addAsColumn(leafNode);

    expect(
      scientificMetadataColumnsService.addMetadataColumn,
    ).toHaveBeenCalledWith({
      name: "sample.beam_size",
      human_name: "Beam Size",
      columnName: "scientificMetadata.sample.beam_size.value",
    });
  });

  it("should derive the column entry name from the configured metadata path", async () => {
    appConfigService.getConfig.and.returnValue(addAsColumnEnabledConfig as any);

    const enabledFixture = TestBed.createComponent(TreeViewComponent);
    const enabledComponent = enabledFixture.componentInstance;
    enabledComponent.allowAddAsColumn = true;
    enabledComponent.metadataPath = "scientificMetadata.sample";
    enabledComponent.metadata = {
      beam_size: {
        value: 2.4,
        unit: "mm",
      },
    };
    enabledFixture.detectChanges();

    const leafNode = enabledComponent.treeControl.dataNodes.find(
      (node) => node.key === "beam_size",
    );

    await enabledComponent.addAsColumn(leafNode);

    expect(
      scientificMetadataColumnsService.addMetadataColumn,
    ).toHaveBeenCalledWith({
      name: "beam_size",
      human_name: undefined,
      columnName: "scientificMetadata.sample.beam_size.value",
    });
  });

  it("should rebuild the tree once when metadata and metadataPath change together", () => {
    spyOn(component, "buildDataTree").and.callThrough();

    const metadata = {
      beam_size: {
        value: 2.4,
        unit: "mm",
      },
    };

    component.ngOnChanges({
      metadata: new SimpleChange(component.metadata, metadata, false),
      metadataPath: new SimpleChange(
        component.metadataPath,
        "scientificMetadata.sample",
        false,
      ),
    });

    expect(component.buildDataTree).toHaveBeenCalledTimes(1);
    expect(component.buildDataTree).toHaveBeenCalledWith(
      metadata,
      0,
      "scientificMetadata.sample",
    );
    expect(component.dataSource.data[0].columnName).toBe(
      "scientificMetadata.sample.beam_size.value",
    );
  });
});

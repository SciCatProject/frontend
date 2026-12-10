import { OverlayContainer } from "@angular/cdk/overlay";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatMenuModule } from "@angular/material/menu";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";
import { TableSetting } from "../../../models/table-setting.model";
import { RowMenuComponent } from "./row-menu.component";

describe("RowMenuComponent", () => {
  let fixture: ComponentFixture<RowMenuComponent<unknown>>;
  let overlayContainer: OverlayContainer;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RowMenuComponent],
      imports: [
        MatButtonModule,
        MatIconModule,
        MatMenuModule,
        NoopAnimationsModule,
      ],
    }).compileComponents();
    overlayContainer = TestBed.inject(OverlayContainer);
    fixture = TestBed.createComponent(RowMenuComponent<unknown>);
    fixture.componentInstance.tableSetting = new TableSetting();
    fixture.componentInstance.menuClass = "metadata-entry-context-menu";
    fixture.componentInstance.actionMenus = [
      { name: "copyValue", text: "Copy value", color: undefined },
    ];
    fixture.detectChanges();
  });

  afterEach(() => overlayContainer.ngOnDestroy());

  it("should apply the configured class to the rendered menu panel", async () => {
    fixture.nativeElement.querySelector("button").click();
    fixture.detectChanges();
    await fixture.whenStable();

    const panel = overlayContainer
      .getContainerElement()
      .querySelector(".mat-mdc-menu-panel");
    expect(panel).not.toBeNull();
    expect(panel.classList.contains("metadata-entry-context-menu")).toBeTrue();
  });
});

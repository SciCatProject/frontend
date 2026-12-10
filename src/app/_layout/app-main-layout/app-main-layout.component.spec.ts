import { ComponentFixture, TestBed, waitForAsync } from "@angular/core/testing";

import { AppMainLayoutComponent } from "./app-main-layout.component";
import { NO_ERRORS_SCHEMA } from "@angular/core";
import { BreadcrumbModule } from "shared/modules/breadcrumb/breadcrumb.module";
import { AppHeaderComponent } from "_layout/app-header/app-header.component";
import { MatMenuModule } from "@angular/material/menu";
import { MatToolbarModule } from "@angular/material/toolbar";
import { Store } from "@ngrx/store";
import { ActivatedRoute, Router } from "@angular/router";
import { MockStore, MockActivatedRoute, MockRouter } from "shared/MockStubs";
import { MatTooltipModule } from "@angular/material/tooltip";

describe("AppMainLayoutComponent", () => {
  let component: AppMainLayoutComponent;
  let fixture: ComponentFixture<AppMainLayoutComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [AppMainLayoutComponent, AppHeaderComponent],
      imports: [
        BreadcrumbModule,
        MatMenuModule,
        MatToolbarModule,
        MatTooltipModule,
      ],
    });
    TestBed.overrideComponent(AppMainLayoutComponent, {
      set: {
        providers: [
          { provide: Store, useClass: MockStore },
          { provide: ActivatedRoute, useClass: MockActivatedRoute },
          {
            provide: Router,
            useValue: Object.assign(new MockRouter(), { url: "/" }),
          },
        ],
      },
    });
    TestBed.compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(AppMainLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("identifies the datasets list route while ignoring query parameters", () => {
    expect(component["isDatasetsListUrl"]("/datasets?limit=25")).toBeTrue();
    expect(component["isDatasetsListUrl"]("/datasets/123")).toBeFalse();
  });
});

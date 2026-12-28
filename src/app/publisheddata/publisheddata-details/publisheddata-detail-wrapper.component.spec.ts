import { ComponentFixture, TestBed } from "@angular/core/testing";
import { NO_ERRORS_SCHEMA } from "@angular/core";
import { AppConfigInterface, AppConfigService } from "app-config.service";

import { PublisheddataDetailWrapperComponent } from "./publisheddata-detail-wrapper.component";
import { PublisheddataDetailsComponent } from "./publisheddata-details.component";
import { PublisheddataDetailDynamicComponent } from "./publisheddata-detail-dynamic/publisheddata-detail-dynamic.component";

describe("PublisheddataDetailWrapperComponent", () => {
  let component: PublisheddataDetailWrapperComponent;
  let fixture: ComponentFixture<PublisheddataDetailWrapperComponent>;
  let appConfigService: jasmine.SpyObj<AppConfigService>;

  beforeEach(() => {
    const appConfigServiceSpy = jasmine.createSpyObj("AppConfigService", [
      "getConfig",
    ]);

    TestBed.configureTestingModule({
      declarations: [PublisheddataDetailWrapperComponent],
      providers: [{ provide: AppConfigService, useValue: appConfigServiceSpy }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PublisheddataDetailWrapperComponent);
    component = fixture.componentInstance;
    appConfigService = TestBed.inject(
      AppConfigService,
    ) as jasmine.SpyObj<AppConfigService>;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should load the dynamic component when enableCustomizedComponent is true", () => {
    appConfigService.getConfig.and.returnValue({
      publishedDataDetailComponent: { enableCustomizedComponent: true },
    } as AppConfigInterface);

    expect(component.getPublishedDataDetailsComponent()).toBe(
      PublisheddataDetailDynamicComponent,
    );
  });

  it("should load the legacy component when enableCustomizedComponent is false", () => {
    appConfigService.getConfig.and.returnValue({
      publishedDataDetailComponent: { enableCustomizedComponent: false },
    } as AppConfigInterface);

    expect(component.getPublishedDataDetailsComponent()).toBe(
      PublisheddataDetailsComponent,
    );
  });

  it("should load the legacy component when the entry is missing", () => {
    appConfigService.getConfig.and.returnValue({} as AppConfigInterface);

    expect(component.getPublishedDataDetailsComponent()).toBe(
      PublisheddataDetailsComponent,
    );
  });
});

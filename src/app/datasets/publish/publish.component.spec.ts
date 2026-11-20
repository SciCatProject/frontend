import { ComponentFixture, TestBed, waitForAsync } from "@angular/core/testing";
import { PublishComponent } from "./publish.component";

import { Router, ActivatedRoute } from "@angular/router";
import {
  MockRouter,
  MockStore,
  MockPublishedDataApi,
  MockActivatedRoute,
} from "shared/MockStubs";
import { Store, ActionsSubject } from "@ngrx/store";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { of } from "rxjs";
import { NO_ERRORS_SCHEMA } from "@angular/core";
import { provideMockStore } from "@ngrx/store/testing";
import { selectDatasetsInBatch } from "state-management/selectors/datasets.selectors";
import { selectCurrentPublishedData } from "state-management/selectors/published-data.selectors";
import { BrowserAnimationsModule } from "@angular/platform-browser/animations";
import { MatCardModule } from "@angular/material/card";
import { MatChipsModule } from "@angular/material/chips";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIconModule } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { MatButtonModule } from "@angular/material/button";
import { AppConfigService } from "app-config.service";
import { PublishedDataV4Service } from "@scicatproject/scicat-sdk-ts-angular";
import { SharedScicatFrontendModule } from "shared/shared.module";
import { MatDialogRef } from "@angular/material/dialog";

const getConfig = () => ({
  facility: "test",
});

describe("PublishComponent", () => {
  let component: PublishComponent;
  let fixture: ComponentFixture<PublishComponent>;
  const dialogRef = { close: jasmine.createSpy("close") };

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [PublishComponent],
      imports: [
        BrowserAnimationsModule,
        FormsModule,
        MatButtonModule,
        MatCardModule,
        MatChipsModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatSelectModule,
        ReactiveFormsModule,
        SharedScicatFrontendModule,
      ],
      providers: [
        provideMockStore({
          selectors: [
            { selector: selectDatasetsInBatch, value: [] },
            { selector: selectCurrentPublishedData, value: {} },
          ],
        }),
      ],
    });
    TestBed.overrideComponent(PublishComponent, {
      set: {
        providers: [
          { provide: ActivatedRoute, useClass: MockActivatedRoute },
          { provide: ActionsSubject, useValue: of({}) },
          { provide: AppConfigService, useValue: { getConfig } },
          { provide: PublishedDataV4Service, useClass: MockPublishedDataApi },
          { provide: Router, useClass: MockRouter },
          { provide: Store, useClass: MockStore },
          { provide: MatDialogRef, useValue: dialogRef },
        ],
      },
    });
    TestBed.compileComponents();
  }));

  beforeEach(() => {
    dialogRef.close.calls.reset();
    fixture = TestBed.createComponent(PublishComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  describe("#onTitleChange()", () => {
    it("should set the title and mark the form as changed", () => {
      component.onTitleChange("new title");

      expect(component.form.title).toEqual("new title");
      expect(component.hasUnsavedChanges()).toEqual(true);
    });
  });

  describe("#onCancel()", () => {
    it("should close the dialog when nothing changed", () => {
      component.onCancel();

      expect(dialogRef.close).toHaveBeenCalledTimes(1);
    });

    it("should keep the dialog open when the user wants to keep editing", () => {
      spyOn(window, "confirm").and.returnValue(false);
      component.onAbstractChange("new abstract");

      component.onCancel();

      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it("should close the dialog when the user discards the changes", () => {
      spyOn(window, "confirm").and.returnValue(true);
      component.onAbstractChange("new abstract");

      component.onCancel();

      expect(dialogRef.close).toHaveBeenCalledTimes(1);
    });
  });

  describe("#formIsValid()", () => {
    it("should return false if form has undefined properties", () => {
      component.form.title = undefined;

      const isValid = component.formIsValid();

      expect(isValid).toEqual(false);
    });

    it("should return true if form has no undefined properties and their lengths > 0", () => {
      component.form = {
        title: "testTitle",
        abstract: "testAbstract",
        datasetPids: ["testPid"],
      };

      const isValid = component.formIsValid();

      expect(isValid).toEqual(true);
    });
  });
});

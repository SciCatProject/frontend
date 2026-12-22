import { Component } from "@angular/core";
import { AppConfigService } from "app-config.service";
import { PublisheddataDetailsComponent } from "./publisheddata-details.component";
import { PublisheddataDetailDynamicComponent } from "./publisheddata-detail-dynamic/publisheddata-detail-dynamic.component";

@Component({
  selector: "app-publisheddata-detail-wrapper",
  template: `
    <ng-container *ngComponentOutlet="getPublishedDataDetailsComponent()" />
  `,
  standalone: false,
})
export class PublisheddataDetailWrapperComponent {
  constructor(private appConfigService: AppConfigService) {}

  getPublishedDataDetailsComponent() {
    return this.appConfigService.getConfig().publishedDataDetailComponent
      ?.enableCustomizedComponent
      ? PublisheddataDetailDynamicComponent
      : PublisheddataDetailsComponent;
  }
}

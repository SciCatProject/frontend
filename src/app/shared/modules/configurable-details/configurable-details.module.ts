import { NgModule } from "@angular/core";
import { CommonModule, DatePipe } from "@angular/common";
import { MatButtonModule } from "@angular/material/button";
import { MatCardModule } from "@angular/material/card";
import { MatChipsModule } from "@angular/material/chips";
import { MatIconModule } from "@angular/material/icon";
import { MatTooltipModule } from "@angular/material/tooltip";
import { LinkyModule } from "ngx-linky";
import { NgxJsonViewerModule } from "ngx-json-viewer";

import { PipesModule } from "shared/pipes/pipes.module";
import { FileSizePipe } from "shared/pipes/filesize.pipe";
import { DescriptionTitlePipe } from "shared/pipes/description-title.pipe";
import { ScientificMetadataModule } from "shared/modules/scientific-metadata/scientific-metadata.module";
import { ScientificMetadataTreeModule } from "shared/modules/scientific-metadata-tree/scientific-metadata-tree.module";

import { ConfigurableDetailsComponent } from "./configurable-details.component";
import { DetailsSectionTemplateDirective } from "./details-section-template.directive";

@NgModule({
  declarations: [ConfigurableDetailsComponent, DetailsSectionTemplateDirective],
  imports: [
    CommonModule,
    LinkyModule,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatIconModule,
    MatTooltipModule,
    NgxJsonViewerModule,
    PipesModule,
    ScientificMetadataModule,
    ScientificMetadataTreeModule,
  ],
  providers: [DatePipe, FileSizePipe, DescriptionTitlePipe],
  exports: [ConfigurableDetailsComponent, DetailsSectionTemplateDirective],
})
export class ConfigurableDetailsModule {}

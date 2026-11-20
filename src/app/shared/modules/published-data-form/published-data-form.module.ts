import { NgModule } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatExpansionModule } from "@angular/material/expansion";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIconModule } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { MatTooltipModule } from "@angular/material/tooltip";
import { JsonFormsModule } from "@jsonforms/angular";
import { JsonFormsAngularMaterialModule } from "@jsonforms/angular-material";
import { JsonFormsCustomRenderersModule } from "shared/modules/jsonforms-custom-renderers/jsonforms-custom-renderers.module";
import { PublishedDataArrayRendererComponent } from "./published-data-array-renderer.component";
import { PublishedDataFormComponent } from "./published-data-form.component";
import { PublishedDataSectionComponent } from "./published-data-section.component";
import { PublishedDataSectionsRendererComponent } from "./published-data-sections-renderer.component";

@NgModule({
  declarations: [
    PublishedDataFormComponent,
    PublishedDataArrayRendererComponent,
    PublishedDataSectionComponent,
    PublishedDataSectionsRendererComponent,
  ],
  imports: [
    FormsModule,
    MatButtonModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTooltipModule,
    JsonFormsModule,
    JsonFormsAngularMaterialModule,
    JsonFormsCustomRenderersModule,
  ],
  exports: [PublishedDataFormComponent],
})
export class PublishedDataFormModule {}

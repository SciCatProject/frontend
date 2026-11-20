import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { AuthGuard } from "app-routing/auth.guard";
import { BatchViewComponent } from "datasets/batch-view/batch-view.component";
import { DashboardComponent } from "datasets/dashboard/dashboard.component";
import { PublisheddataDashboardComponent } from "publisheddata/publisheddata-dashboard/publisheddata-dashboard.component";
import { PublisheddataDetailsComponent } from "publisheddata/publisheddata-details/publisheddata-details.component";

const routes: Routes = [
  {
    path: "",
    component: PublisheddataDashboardComponent,
  },
  {
    path: ":id",
    component: PublisheddataDetailsComponent,
  },
  {
    // the edit form is a dialog on the details page
    path: ":id/edit",
    component: PublisheddataDetailsComponent,
    canActivate: [AuthGuard],
    data: { edit: true },
  },
  {
    path: ":id/datasetList",
    component: DashboardComponent,
    canActivate: [AuthGuard],
  },
  {
    path: ":id/datasetList/edit",
    component: BatchViewComponent,
    canActivate: [AuthGuard],
  },
];
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class PublisheddataRoutingModule {}

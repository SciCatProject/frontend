import { MatDialogConfig } from "@angular/material/dialog";

// shared by the publish and edit dialogs
export const PUBLISHED_DATA_DIALOG_CONFIG: MatDialogConfig = {
  width: "64rem",
  maxWidth: "96vw",
  maxHeight: "92vh",
  // closing by backdrop click or escape would silently drop the form
  disableClose: true,
  panelClass: "published-data-dialog",
};

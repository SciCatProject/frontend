import { Injectable } from "@angular/core";

/** Page-scoped: legacy buttons and configurable actions share one mutation lock. */
@Injectable()
export class PublicationTransitionService {
  doi = "";
  phase: "idle" | "pending" | "refreshing" | "unknown" = "idle";
  owner: object | undefined;

  get busy(): boolean {
    return this.phase !== "idle";
  }

  reset(doi: string) {
    this.doi = doi;
    this.phase = "idle";
    this.owner = undefined;
  }

  begin(owner: object): boolean {
    if (this.busy) return false;
    this.owner = owner;
    this.phase = "pending";
    return true;
  }

  cancel(owner: object) {
    if (this.owner === owner && this.phase === "pending") this.reset(this.doi);
  }
}

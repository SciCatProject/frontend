import { Injectable } from "@angular/core";

/** Page-scoped: legacy buttons and configurable actions share one mutation lock. */
@Injectable()
export class PublicationTransitionService {
  doi = "";
  phase: "idle" | "pending" | "refreshing" | "unknown" = "idle";
  owner: object | undefined;
  /**
   * Pages providing this controller opt their action requests into bounding
   * (60s timeout + abort on page leave) and reconcile the record afterwards.
   * Pages without a controller (e.g. dataset Archive/Retrieve) keep the legacy
   * plain-fetch behavior, since a client-side abort cannot roll back a job
   * that the backend may already have created.
   */
  boundedRequests = true;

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

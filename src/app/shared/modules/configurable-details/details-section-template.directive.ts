import { Directive, Input, TemplateRef } from "@angular/core";

/**
 * Marks an `ng-template` projected into `<configurable-details>` as the
 * renderer for sections of the given `type` (e.g. "attachments",
 * "statusBanner"). The engine renders the template inside the section's
 * grid cell and passes `{ section, header, entity }` as context, where
 * `header` is the engine's section header template.
 */
@Directive({
  selector: "[appDetailsSectionTemplate]",
  standalone: false,
})
export class DetailsSectionTemplateDirective {
  @Input("appDetailsSectionTemplate") type!: string;

  constructor(public templateRef: TemplateRef<any>) {}
}

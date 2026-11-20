import { Component, Input } from "@angular/core";

// the one look every part of the form shares: a card with a title row
@Component({
  selector: "published-data-section",
  templateUrl: "./published-data-section.component.html",
  styleUrls: ["./published-data-section.component.scss"],
  standalone: false,
})
export class PublishedDataSectionComponent {
  @Input() title = "";
  @Input() icon = "";
  // short neutral label on the right of the title row
  @Input() tag = "";
  @Input() description = "";
  @Input() count = 0;
  @Input() required = false;
  // a section inside a list item
  @Input() nested = false;
}

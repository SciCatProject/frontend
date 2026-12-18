import { Component, EventEmitter, Input, Output } from "@angular/core";
import { FilterCondition } from "state-management/models";
import { ConditionConfig } from "state-management/state/user.store";
import { describeCondition, getActiveConfigs } from "./advanced-search.utils";

@Component({
  selector: "advanced-search-chips",
  templateUrl: "./advanced-search-chips.component.html",
  styleUrls: ["./advanced-search-chips.component.scss"],
  standalone: false,
})
export class AdvancedSearchChipsComponent {
  @Input() configs: ConditionConfig[] | null = [];
  @Input() appliedText: string | null = "";

  @Output() filterSelect = new EventEmitter<ConditionConfig>();
  @Output() filterRemove = new EventEmitter<ConditionConfig>();
  @Output() textRemove = new EventEmitter<void>();
  @Output() clearAll = new EventEmitter<void>();

  readonly describe = describeCondition;
  readonly getActive = getActiveConfigs;

  text(condition: FilterCondition): string {
    return describeCondition({ ...condition, exclude: false });
  }
}

import {
  Component,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  signal,
} from "@angular/core";
import { MatAutocompleteTrigger } from "@angular/material/autocomplete";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  Subject,
  catchError,
  debounceTime,
  filter,
  map,
  of,
  switchMap,
  tap,
} from "rxjs";
import { MetadataKey } from "state-management/models";
import { ConditionKeySource, KEY_PAGE_SIZE } from "./advanced-search.keys";

const WIDE_PANEL_WIDTH = 420;
const WIDE_PANEL_MIN_VIEWPORT = 700;

/** Can't be a real key. */
export const LOAD_MORE = "\u0000load-more";

export const SEARCH_DEBOUNCE_MS = 250;

const uniqueByKey = (keys: MetadataKey[]): MetadataKey[] => {
  const unique = new Map<string, MetadataKey>();
  for (const option of keys) {
    const hasName = !!unique.get(option.key)?.humanReadableName;
    if (!hasName) {
      unique.set(option.key, option);
    }
  }
  return [...unique.values()];
};

@Component({
  selector: "advanced-search-key-picker",
  templateUrl: "./advanced-search-key-picker.component.html",
  styleUrls: ["./advanced-search-key-picker.component.scss"],
  standalone: false,
})
export class AdvancedSearchKeyPickerComponent {
  private readonly requests$ = new Subject<{ term: string; skip: number }>();
  private readonly typed$ = new Subject<string>();
  private loadedTerm = "";
  private receivedRows = 0;
  // "Show more" closes and reopens the list
  private keepOnOpen = false;
  private typedKey: string | null = null;

  @ViewChild(MatAutocompleteTrigger) private trigger?: MatAutocompleteTrigger;

  @Input({ required: true }) source: ConditionKeySource;
  @Input() key = "";
  @Input() error = "";
  @Output() keyChange = new EventEmitter<string>();

  readonly pageSize = KEY_PAGE_SIZE;
  readonly loadMoreValue = LOAD_MORE;
  readonly options = signal<MetadataKey[]>([]);
  readonly loading = signal(false);
  readonly hasMore = signal(true);

  constructor() {
    this.requests$
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap(({ term, skip }) =>
          this.source(term, skip, KEY_PAGE_SIZE).pipe(
            map((keys) => ({ keys, skip })),
            catchError(() => of({ keys: [] as MetadataKey[], skip })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ keys, skip }) => {
        this.receivedRows = skip + keys.length;
        this.options.update((loaded) =>
          uniqueByKey(skip === 0 ? keys : [...loaded, ...keys]),
        );
        this.hasMore.set(keys.length === KEY_PAGE_SIZE);
        this.loading.set(false);
      });

    this.typed$
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        filter((term) => term !== this.loadedTerm),
        takeUntilDestroyed(),
      )
      .subscribe((term) => this.load(term));
  }

  get panelWidth(): number | "auto" {
    return window.innerWidth < WIDE_PANEL_MIN_VIEWPORT
      ? "auto"
      : WIDE_PANEL_WIDTH;
  }

  private load(term: string): void {
    this.loadedTerm = term;
    this.requests$.next({ term, skip: 0 });
  }

  onOpened(): void {
    if (this.keepOnOpen) {
      this.keepOnOpen = false;
      return;
    }
    if (!this.options().length || this.loadedTerm !== "") {
      this.load("");
    }
  }

  readonly displayKey = (value: string): string =>
    value === LOAD_MORE ? this.key : value;

  getTooltip({ key, humanReadableName }: MetadataKey): string {
    return humanReadableName ? `${humanReadableName}: ${key}` : key;
  }

  loadMore(): void {
    if (this.hasMore() && !this.loading()) {
      this.requests$.next({ term: this.loadedTerm, skip: this.receivedRows });
    }
  }

  onInput(text: string): void {
    this.typedKey = text;
    this.keyChange.emit(text);
    const term = text.trim();
    this.loading.set(term !== this.loadedTerm);
    this.typed$.next(term);
  }

  trimTypedKey(): void {
    const typed = this.typedKey;
    this.typedKey = null;
    // real keys can have spaces around them
    const isRealKey = this.options().some(({ key }) => key === typed);
    if (typed !== null && !isRealKey && typed !== typed.trim()) {
      this.keyChange.emit(typed.trim());
    }
  }

  onSelected(key: string): void {
    if (key === LOAD_MORE) {
      this.loadMore();
      this.keepOnOpen = true;
      setTimeout(() => this.trigger?.openPanel());
    } else if (key != null) {
      this.typedKey = null;
      this.keyChange.emit(key);
    }
  }
}

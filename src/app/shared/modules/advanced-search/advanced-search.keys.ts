import { Injectable } from "@angular/core";
import { escapeRegExp } from "lodash-es";
import { MetadataKeysV4Service } from "@scicatproject/scicat-sdk-ts-angular";
import { Observable, map, take } from "rxjs";
import { MetadataKey } from "state-management/models";

export const KEY_PAGE_SIZE = 20;

export type ConditionKeySource = (
  term: string,
  skip: number,
  limit: number,
) => Observable<MetadataKey[]>;

export type MetadataKeySource =
  "Dataset" | "Sample" | "Proposal" | "Instrument";

@Injectable({ providedIn: "root" })
export class MetadataKeySearchService {
  constructor(private metadataKeysService: MetadataKeysV4Service) {}

  search(
    sourceType: MetadataKeySource,
    term: string,
    skip: number,
    limit: number,
  ): Observable<MetadataKey[]> {
    const search = escapeRegExp(term.trim());
    const match = { $regex: search, $options: "i" };
    const filter = {
      where: {
        sourceType,
        ...(search && { $or: [{ key: match }, { humanReadableName: match }] }),
      },
      fields: ["key", "humanReadableName"],
      // a fixed order, so pages don't overlap
      limits: { skip, limit, sort: { key: "asc", humanReadableName: "asc" } },
    };

    return this.metadataKeysService
      .metadataKeysV4ControllerFindAllV4(JSON.stringify(filter))
      .pipe(
        map((keys) =>
          keys.map(({ key, humanReadableName }) => ({
            key,
            humanReadableName,
          })),
        ),
      );
  }
}

export function staticKeySource(
  keys$: Observable<MetadataKey[]>,
): ConditionKeySource {
  return (term, skip, limit) =>
    keys$.pipe(
      take(1),
      map((keys) => {
        const search = term.trim().toLowerCase();
        return keys
          .filter(
            ({ key, humanReadableName }) =>
              !search ||
              key.toLowerCase().includes(search) ||
              humanReadableName?.toLowerCase().includes(search),
          )
          .slice(skip, skip + limit);
      }),
    );
}

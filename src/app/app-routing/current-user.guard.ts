import { inject } from "@angular/core";
import { CanActivateFn } from "@angular/router";
import { Store } from "@ngrx/store";
import { filter, map, take } from "rxjs";
import { AuthService } from "shared/services/auth/auth.service";
import { selectCurrentUser } from "state-management/selectors/user.selectors";

/**
 * With a saved login, waits for the current user to load (or fail),
 * so pages don't fetch with the public endpoints after a reload.
 */
export const currentUserGuard: CanActivateFn = () => {
  if (!inject(AuthService).isAuthenticated()) {
    return true;
  }
  return inject(Store)
    .select(selectCurrentUser)
    .pipe(
      filter((user) => user !== undefined),
      map(() => true),
      take(1),
    );
};

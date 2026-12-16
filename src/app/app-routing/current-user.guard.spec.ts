import { TestBed } from "@angular/core/testing";
import { ActivatedRouteSnapshot, RouterStateSnapshot } from "@angular/router";
import { MockStore, provideMockStore } from "@ngrx/store/testing";
import { Observable } from "rxjs";
import { AuthService } from "shared/services/auth/auth.service";
import { selectCurrentUser } from "state-management/selectors/user.selectors";
import { currentUserGuard } from "./current-user.guard";

describe("currentUserGuard", () => {
  let store: MockStore;
  let authService: jasmine.SpyObj<AuthService>;

  const runGuard = () =>
    TestBed.runInInjectionContext(() =>
      currentUserGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  beforeEach(() => {
    authService = jasmine.createSpyObj("AuthService", ["isAuthenticated"]);
    TestBed.configureTestingModule({
      providers: [
        provideMockStore({
          selectors: [{ selector: selectCurrentUser, value: undefined }],
        }),
        { provide: AuthService, useValue: authService },
      ],
    });
    store = TestBed.inject(MockStore);
  });

  it("should let visitors in at once", () => {
    authService.isAuthenticated.and.returnValue(false);

    expect(runGuard()).toBeTrue();
  });

  it("should wait for the user of a saved login to load", () => {
    authService.isAuthenticated.and.returnValue(true);
    let result: boolean | undefined;
    (runGuard() as Observable<boolean>).subscribe((r) => (result = r));

    expect(result).toBeUndefined();

    store.overrideSelector(selectCurrentUser, { id: "user" } as never);
    store.refreshState();

    expect(result).toBeTrue();
  });

  it("should complete after letting the user in", () => {
    authService.isAuthenticated.and.returnValue(true);
    let completed = false;
    (runGuard() as Observable<boolean>).subscribe({
      complete: () => (completed = true),
    });

    expect(completed).toBeFalse();

    store.overrideSelector(selectCurrentUser, { id: "user" } as never);
    store.refreshState();

    expect(completed).toBeTrue();
  });

  it("should let the user in when the user failed to load", () => {
    authService.isAuthenticated.and.returnValue(true);
    let result: boolean | undefined;
    (runGuard() as Observable<boolean>).subscribe((r) => (result = r));

    store.overrideSelector(selectCurrentUser, null);
    store.refreshState();

    expect(result).toBeTrue();
  });
});

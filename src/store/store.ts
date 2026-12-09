import { configureStore, type Middleware } from "@reduxjs/toolkit";
import { api } from "@/store/services/api";
import { authReducer, sessionCleared, type AuthState } from "@/features/auth/authSlice";
import { renewSession } from "@/features/auth/authThunks";
import { assetsReducer, assetsCleared } from "@/features/presentations/assetsSlice";
import { liveReducer, liveReset } from "@/features/live/liveSlice";
import { creditNoticeReducer, creditNoticeReset } from "@/features/credits/creditNoticeSlice";
import { workspaceReducer, workspaceReset } from "@/features/workspace/workspaceSlice";
import { ApiRuntime, type RuntimeOptions } from "@/lib/api/ApiRuntime";

const refreshLeadMs = 60_000;
const refreshRetryMs = 15_000;

export function makeStore(options: RuntimeOptions = {}) {
  const resources = new ApiRuntime(options);
  const lifecycle: Middleware = (store) => (next) => (action) => {
    const previous = (store.getState() as { auth: AuthState }).auth;
    const result = next(action);
    const auth = (store.getState() as { auth: AuthState }).auth;
    if (previous.generation !== auth.generation) {
      resources.reset();
      store.dispatch(api.util.resetApiState());
      store.dispatch(assetsCleared());
      store.dispatch(liveReset());
      store.dispatch(workspaceReset());
      store.dispatch(creditNoticeReset());
    }
    if (previous.generation !== auth.generation || previous.accessToken !== auth.accessToken ||
        previous.expiresAt !== auth.expiresAt) {
      if (auth.expiresAt !== null && auth.browserSessionId) {
        const generation = auth.generation;
        const attempt = auth.loginAttempt;
        const current = () => {
          const auth = resources.auth();
          return auth.generation === generation && auth.loginAttempt === attempt;
        };
        const renew = () => {
          void resources.refreshAccess().then((renewed) => {
            if (current() && (!renewed || auth.accessToken === resources.auth().accessToken)) {
              resources.armExpiry(Date.now() + refreshRetryMs, renew);
            }
          });
        };
        resources.armExpiry(Math.max(Date.now() + refreshRetryMs, auth.expiresAt - refreshLeadMs), renew);
      } else {
        resources.armExpiry(auth.expiresAt, () => store.dispatch(sessionCleared({ reason: "Session expired." })));
      }
    }
    return result;
  };
  const store = configureStore({
    reducer: {
      auth: authReducer,
      workspace: workspaceReducer,
      assets: assetsReducer,
      live: liveReducer,
      creditNotice: creditNoticeReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware({
      thunk: { extraArgument: resources },
    }).concat(lifecycle, api.middleware),
    // Auth state contains an in-memory token; do not expose it through action/state history.
    devTools: false,
  });
  resources.bind(() => store.getState().auth, () => store.dispatch(renewSession()));
  return Object.assign(store, { resources });
}
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];

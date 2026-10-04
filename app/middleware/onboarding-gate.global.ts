import { fetchCurrentUser } from "~/features/auth/fetchCurrentUser";
import { isAuthenticatedSession } from "~/lib/auth-session";

function shouldSkipGate(path: string): boolean {
  if (path === "/login") {
    return true;
  }

  if (path.startsWith("/auth/")) {
    return true;
  }

  return false;
}

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) {
    return;
  }

  if (shouldSkipGate(to.path)) {
    return;
  }

  if (to.path.startsWith("/onboarding")) {
    return navigateTo("/");
  }

  if (!(await isAuthenticatedSession())) {
    return;
  }

  const currentUser = await fetchCurrentUser();
  if (!currentUser) {
    return;
  }
});

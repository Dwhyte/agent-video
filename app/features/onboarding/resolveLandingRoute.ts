import type { AuthUser } from "~/types/trpc";
import { workspaceHome } from "../../../shared/workspacePaths";

export type LandingRouteUser = {
  onboardingCompleted: boolean;
  name: string | null;
  workspaceSlug: string | null;
};

export function toLandingRouteUserFromAuth(user: AuthUser): LandingRouteUser {
  return {
    onboardingCompleted: user.onboardingCompleted,
    name: user.name,
    workspaceSlug: user.workspaceSlug,
  };
}

export function resolveLandingRoute(user: LandingRouteUser): string {
  if (!user.onboardingCompleted) {
    return "/onboarding";
  }

  return user.workspaceSlug ? workspaceHome(user.workspaceSlug) : "/";
}

export function resolvePostAuthDestination(
  user: LandingRouteUser,
  storedRedirect?: string | null,
  queryRedirect?: string | null,
): string {
  if (!user.onboardingCompleted) return "/onboarding";

  if (storedRedirect && isSafePostAuthRedirect(storedRedirect)) {
    return storedRedirect;
  }

  if (queryRedirect && isSafePostAuthRedirect(queryRedirect)) {
    return queryRedirect;
  }

  return resolveLandingRoute(user);
}

export function isSafePostAuthRedirect(path: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//")) {
    return false;
  }

  if (path.startsWith("/login") || path.startsWith("/auth/")) {
    return false;
  }

  return true;
}

export function isAllowedOnboardingRoute(_path: string): boolean {
  return _path === "/onboarding" || _path.startsWith("/onboarding/");
}

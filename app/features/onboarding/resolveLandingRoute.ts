import type { AuthUser } from "~/types/trpc";

export type LandingRouteUser = {
  onboardingCompleted: boolean;
  name: string | null;
};

export function toLandingRouteUserFromAuth(user: AuthUser): LandingRouteUser {
  return {
    onboardingCompleted: user.onboardingCompleted,
    name: user.name,
  };
}

export function resolveLandingRoute(user: LandingRouteUser): string {
  return user.onboardingCompleted ? "/" : "/onboarding";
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

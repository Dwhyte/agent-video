export type UserProfile = {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  onboardingCompleted: boolean
  workspaceSlug: string | null
}

type UserRecord = {
  id: string
  name: string
  email: string
  image: string | null
  onboardingCompletedAt: Date | null
  workspaceSlug: string | null
}

export function toUserProfile(user: UserRecord): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.image,
    onboardingCompleted: user.onboardingCompletedAt !== null,
    workspaceSlug: user.workspaceSlug,
  }
}

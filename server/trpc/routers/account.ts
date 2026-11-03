import { CompleteNameInputSchema } from '../../schemas/account'
import { completeOnboardingName, completeOnboarding } from '../../services/onboarding/onboardingService'
import { toUserProfile } from '../../lib/userProfile'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const accountRouter = router({
  saveOnboardingName: protectedProcedure.input(CompleteNameInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => toUserProfile(await completeOnboardingName(ctx.userId, input.name))),
  ),
  completeOnboarding: protectedProcedure.mutation(({ ctx }) =>
    withTrpcError(async () => toUserProfile(await completeOnboarding(ctx.userId))),
  ),
  completeName: protectedProcedure.input(CompleteNameInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => {
      const user = await completeOnboardingName(ctx.userId, input.name)
      return toUserProfile(user)
    }),
  ),
})

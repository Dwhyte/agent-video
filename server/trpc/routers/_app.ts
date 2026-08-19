import { accountRouter } from './account'
import { assetsRouter } from './assets'
import { authRouter } from './auth'
import { demoRouter } from './demo'
import { pinsRouter, reelsRouter } from './reels'
import { publicRouter } from './public'
import { uploadsRouter } from './uploads'
import { userRouter } from './user'
import { router } from '../trpc'

export const appRouter = router({
  auth: authRouter,
  user: userRouter,
  account: accountRouter,
  demo: demoRouter,
  public: publicRouter,
  uploads: uploadsRouter,
  reels: reelsRouter,
  pins: pinsRouter,
  assets: assetsRouter,
})

export type AppRouter = typeof appRouter

import { router } from "../trpc";
import { accountRouter } from "./account";
import { assetsRouter } from "./assets";
import { authRouter } from "./auth";
import { demoRouter } from "./demo";
import { dummyRouter } from "./dummy";
import { publicRouter } from "./public";
import { pinsRouter, reelsRouter } from "./reels";
import { projectsRouter } from "./projects";
import { signatureBooksRouter } from "./signatureBooks";
import { uploadsRouter } from "./uploads";
import { userRouter } from "./user";

export const appRouter = router({
  auth: authRouter,
  user: userRouter,
  account: accountRouter,
  demo: demoRouter,
  public: publicRouter,
  uploads: uploadsRouter,
  reels: reelsRouter,
  pins: pinsRouter,
  projects: projectsRouter,
  signatureBooks: signatureBooksRouter,
  assets: assetsRouter,
  dummy: dummyRouter,
});

export type AppRouter = typeof appRouter;

import { accountRouter } from "./account";
import { assetsRouter } from "./assets";
import { chatRouter } from "./chat";
import { demoRouter } from "./demo";
import { publicRouter } from "./public";
import { pinsRouter, reelsRouter } from "./reels";
import { signatureBooksRouter } from "./signatureBooks";
import { mcpRouter } from "./mcp";
import { studioRouter } from "./studio";
import { uploadsRouter } from "./uploads";
import { userRouter } from "./user";
import { router } from "../trpc";

import { reviewRouter } from "./review";

export const appRouter = router({
  review: reviewRouter,
  user: userRouter,
  account: accountRouter,
  chat: chatRouter,
  demo: demoRouter,
  public: publicRouter,
  uploads: uploadsRouter,
  studio: studioRouter,
  mcp: mcpRouter,
  reels: reelsRouter,
  pins: pinsRouter,
  signatureBooks: signatureBooksRouter,
  assets: assetsRouter,
});

export type AppRouter = typeof appRouter;

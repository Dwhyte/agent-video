import { accountRouter } from "./account";
import { chatRouter } from "./chat";
import { publicRouter } from "./public";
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
  public: publicRouter,
  uploads: uploadsRouter,
  studio: studioRouter,
  mcp: mcpRouter,
});

export type AppRouter = typeof appRouter;

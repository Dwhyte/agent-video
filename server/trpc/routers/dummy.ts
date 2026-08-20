import { publicProcedure, router } from "../trpc";

export const dummyRouter = router({
  dummy: publicProcedure.query(() => {
    return {
      message: "Dummy message from tRPC",
    };
  }),
});

import { publicProcedure, router } from "../trpc";

export const dummyRouter = router({
  dummy: publicProcedure.query(() => {
    return {
      message: "Dummy message from tRPC",
      timestamp: new Date().toISOString(),
      randomNumber: Math.random(),
      randomString: Math.random().toString(36).substring(2, 15),
      randomBoolean: Math.random() > 0.5,
      randomArray: Array.from({ length: 10 }, () => Math.random()),
      randomObject: {
        name: "Random Object",
        value: Math.random(),
      },
      Darren: "Darren is NOT a fool",
    };
  }),
});

import { defineQueryOptions, useQuery } from "@pinia/colada";

export const DUMMY_KEYS = {
  dummy: () => ["dummy"] as const,
};

export const dummyQuery = defineQueryOptions({
  key: DUMMY_KEYS.dummy(),
  query: () => useNuxtApp().$trpc.dummy.dummy.query(),
});

export function useDummy() {
  return useQuery(dummyQuery);
}

export function useDummyQuery() {
  return useDummy();
}

import type { PiniaColadaOptions } from '@pinia/colada'

export default {
  queryOptions: {
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  },
} satisfies PiniaColadaOptions

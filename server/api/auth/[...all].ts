import { getAuth } from '../../lib/auth'

export default defineEventHandler((event) => {
  return getAuth(event).handler(toWebRequest(event))
})

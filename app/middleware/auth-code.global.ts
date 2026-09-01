export default defineNuxtRouteMiddleware((to) => {
  if (to.path === '/auth/callback') {
    return
  }

  const hasCode = typeof to.query.code === 'string' && to.query.code.length > 0
  if (!hasCode) {
    return
  }

  return navigateTo(
    {
      path: '/auth/callback',
      query: to.query,
      hash: to.hash,
    },
    { replace: true },
  )
})

export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()
  if (auth.token && !auth.user) await auth.fetchMe()
  if (!auth.loggedIn || !auth.user) return navigateTo('/auth')

  const required = to.meta.role as string | undefined
  if (required && auth.user.role !== required) return navigateTo(auth.homeFor(auth.user.role))
})

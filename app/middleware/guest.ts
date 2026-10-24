export default defineNuxtRouteMiddleware(async () => {
  const auth = useAuthStore()
  if (auth.token && !auth.user) await auth.fetchMe()
  if (auth.user) return navigateTo(auth.homeFor(auth.user.role))
})
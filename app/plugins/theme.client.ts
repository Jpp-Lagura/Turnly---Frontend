import { useSettingsStore } from '~/stores/settings'

export default defineNuxtPlugin(async () => {
  const settings = useSettingsStore()
  await settings.load()
})

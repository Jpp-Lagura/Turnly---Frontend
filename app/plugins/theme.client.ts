import { useSettingsStore } from '~/stores/settings'

export default defineNuxtPlugin(() => {
  const settings = useSettingsStore()
  settings.load()

  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', () => {
    if (settings.draft.appearance.theme === 'system') {
      settings.applyTheme('system')
    }
  })
})

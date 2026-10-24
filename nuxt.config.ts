// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  srcDir: 'app/',

  modules: [
    '@nuxt/icon',      // usually just the package name, no /module
    '@pinia/nuxt',
  ],

  css: [
    '~/assets/css/sidebar-layout.css', // color variables
    '~/assets/css/main.css',           // resets + base typography
  ],

  vite: {
    optimizeDeps: {
      include: ['@vue/devtools-core', 'lucide-vue-next'],
    },
  },

  runtimeConfig: {
    public: {
      apiBase: 'http://127.0.0.1:3001',
    },
  },
  routeRules: {
  '/student/**': { ssr: false },
  '/instructor/**': { ssr: false },
},
})
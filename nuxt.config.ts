import tailwindcss from '@tailwindcss/vite'

const externalApiProxy = process.env.NUXT_API_PROXY_TARGET?.trim().replace(/\/+$/, '')

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  srcDir: 'app/',

  app: {
    head: {
      htmlAttrs: {
        lang: 'en',
      },
      title: 'Turnly',
      titleTemplate: '%s · Turnly',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'Turnly keeps students, instructors, and administrators in sync across coursework submissions, rubric grading, and academic analytics.',
        },
      ],
    },
  },

  modules: [
    '@nuxt/icon',      // usually just the package name, no /module
    '@pinia/nuxt',
  ],

  css: [
    '~/assets/css/tokens.css',         // Design system custom properties & WCAG focus rules
    '~/assets/css/tailwind.css',       // Tailwind CSS v4 utilities & theme tokens
    '~/assets/css/sidebar-layout.css', // color variables
    '~/assets/css/main.css',           // resets + base typography
    '~/assets/css/animations.css',     // system-wide animations & transitions
    '~/assets/css/dark-theme.css',     // global dark mode overrides
  ],

  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: ['@vue/devtools-core', 'lucide-vue-next', 'zod'],
    },
  },

  nitro: {
    preset: 'node-server',
  },

  runtimeConfig: {
    public: {
      apiBase: '/api',
    },
  },

  routeRules: {
    '/student/**': { ssr: false },
    '/instructor/**': { ssr: false },
    '/admin/**': { ssr: false },
    ...(externalApiProxy ? { '/api/**': { proxy: `${externalApiProxy}/**` } } : {}),
  },

  $development: {
    routeRules: {
      '/api/**': { proxy: 'http://127.0.0.1:3001/**' },
    },
  },
})
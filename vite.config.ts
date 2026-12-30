import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // `pnpm dev:mock` swaps the Supabase client for a local fake with invented data. This needs the
  // dev server as well as the mode: `vite build` always bundles the real client, even with
  // `--mode mock`, so no production build can contain or enable it.
  const useMock = command === 'serve' && mode === 'mock'

  return {
    plugins: [
      vue(),
      // Adds the manifest and src/sw.ts to production builds only. The dev server has neither.
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        injectRegister: false, // Registered in src/composables/useAppUpdate.ts
        includeManifestIcons: false,
        injectManifest: {
          // Hashed files, plus index.html as the offline fallback (see src/sw.ts)
          globPatterns: ['index.html', 'assets/*.{js,css,woff2}'],
          dontCacheBustURLsMatching: /^assets\//
        },
        manifest: {
          id: '/',
          name: 'TripFlow',
          short_name: 'TripFlow',
          description: 'Plan a trip backwards from its departure time and know exactly when to set your alarm.',
          lang: 'en',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          theme_color: '#f4f5f3', // --page
          background_color: '#f4f5f3',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
            { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        }
      })
    ],
    resolve: {
      alias: useMock
        ? [{ find: /^(\.{1,2}\/)+supabase$/, replacement: '/src/dev/mockSupabase.ts' }]
        : []
    }
  }
})

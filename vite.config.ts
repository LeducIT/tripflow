import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // `pnpm dev:mock` swaps the Supabase client for a local fake with invented data. This needs the
  // dev server as well as the mode: `vite build` always bundles the real client, even with
  // `--mode mock`, so no production build can contain or enable it.
  const useMock = command === 'serve' && mode === 'mock'

  return {
    plugins: [vue()],
    resolve: {
      alias: useMock
        ? [{ find: /^(\.{1,2}\/)+supabase$/, replacement: '/src/dev/mockSupabase.ts' }]
        : []
    }
  }
})

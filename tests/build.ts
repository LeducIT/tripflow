import { build } from 'vite'
import { DIST, SUPABASE_URL } from './app'

/** Tests run against a production build that points to a Supabase project that does not exist. */
export default async function () {
  process.env.VITE_SUPABASE_URL = SUPABASE_URL
  process.env.VITE_SUPABASE_ANON_KEY = 'test'
  await build({ logLevel: 'warn', build: { outDir: DIST, emptyOutDir: true } })
}

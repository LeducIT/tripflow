import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/supabase'

// These will need to be updated with actual Supabase project values
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials. Make sure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set in your .env file.')
}

const supabase = createClient<Database>(supabaseUrl, supabaseKey)

export default supabase 
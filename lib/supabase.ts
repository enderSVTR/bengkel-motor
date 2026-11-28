import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://jyyzniqnmjkurkgpavdi.supabase.co";
const supabaseAnonKey = "sb_publishable_qkzSEjYa9WkvAgIclv6s9A_OOM0E6Ws";

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variable.",
  );
}

// This browser client may use only the public anon/publishable key. Never put
// a Supabase service-role/secret key in a NEXT_PUBLIC_ variable.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

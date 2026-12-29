'use client';

// Dedicated browser Supabase client WITH session persistence for Team Gorkodi Admin Console.
// Keeps the existing student `lib/supabase.ts` client untouched.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isSupabaseConfigured } from './supabase';

let authClient: SupabaseClient | null = null;

export function getAdminAuthClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (authClient) return authClient;

  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/^['"]|['"]$/g, '');
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim().replace(/^['"]|['"]$/g, '');

  authClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'sitlab_admin_auth',
    },
  });
  return authClient;
}

// Supabase client for ClassFlow AI
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://mxrlqdvgcyjfsoccbyga.supabase.co';
// Public anon key — safe to use client-side (RLS protects data)
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im14cmxxZHZnY3lqZnNvY2NieWdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MjA1MDAwMDAwMH0.placeholder';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Database types
export interface SupabaseNote {
  id: string;
  user_id: string; // USN as user identifier
  title: string;
  content: string;
  category: 'homework' | 'important' | 'study' | 'reminder';
  is_pinned: boolean;
  image_url?: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseChatMessage {
  id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

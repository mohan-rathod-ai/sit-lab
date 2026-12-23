// ClassFlow AI — Supabase client + full typed Database interface
import { createClient } from '@supabase/supabase-js';

const RAW_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const RAW_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

const SUPABASE_URL = RAW_SUPABASE_URL || 'https://mxrlqdvgcyjfsoccbyga.supabase.co';
const SUPABASE_ANON_KEY = RAW_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im14cmxxZHZnY3lqZnNvY2NieWdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MjA1MDAwMDAwMH0.placeholder';

export function isSupabaseConfigured(): boolean {
  const url = RAW_SUPABASE_URL.trim();
  const key = RAW_SUPABASE_ANON_KEY.trim();
  if (!url || !key) return false;
  if (url.includes('your-project-ref') || url.includes('[SUPABASE_')) return false;
  if (key.includes('placeholder') || key.includes('your-supabase') || key.includes('[SUPABASE_')) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  } catch {
    return false;
  }
  return true;
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false }, // USN-based identity, no auth sessions
});

// ─── Database Types ───────────────────────────────────────────────────────────

export interface SupabaseTask {
  id: string;
  user_id: string;               // USN
  title: string;
  subject_id?: string;
  description?: string;
  priority: 'high' | 'medium' | 'low';
  category: 'academic' | 'practice' | 'personal';
  due_date?: string;             // YYYY-MM-DD
  due_time?: string;             // HH:MM
  estimated_minutes?: number;
  status: 'pending' | 'completed';
  reminder_minutes?: number;
  recurring?: 'daily' | 'weekly' | null;
  streak_count?: number;
  last_completed_date?: string;
  is_morning_task?: boolean;
  completed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseNote {
  id: string;
  user_id: string;
  title: string;
  content: string;
  category: 'homework' | 'important' | 'study' | 'reminder';
  is_pinned: boolean;
  image_url?: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseExam {
  id: string;
  user_id: string;
  title: string;
  subject_id: string;
  date: string;
  time?: string;
  room?: string;
  syllabus?: string;
  preparation_percent: number;
  created_at: string;
  updated_at: string;
}

export interface SupabaseAttendance {
  id: string;
  user_id: string;
  subject_id: string;
  date: string;
  status: 'present' | 'absent';
  class_id?: string;
  created_at: string;
}

export interface SupabaseChatMessage {
  id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

// ─── Connection test ──────────────────────────────────────────────────────────

export async function testSupabaseConnection(): Promise<boolean> {
  try {
    const { error } = await supabase.from('sections').select('id').limit(1);
    return !error;
  } catch {
    return false;
  }
}

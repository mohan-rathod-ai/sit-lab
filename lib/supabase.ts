// ClassFlow AI — Supabase client + full typed Database interface
import { createClient } from '@supabase/supabase-js';

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  return raw.trim().replace(/^['"]|['"]$/g, '').trim();
}

const RAW_SUPABASE_URL = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
const RAW_SUPABASE_ANON_KEY = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSupabaseConfigured(): boolean {
  if (!RAW_SUPABASE_URL || !RAW_SUPABASE_ANON_KEY) return false;
  if (
    RAW_SUPABASE_URL.includes('your-project-ref') ||
    RAW_SUPABASE_URL.includes('[SUPABASE_') ||
    RAW_SUPABASE_URL === 'https://mxrlqdvgcyjfsoccbyga.supabase.co'
  ) {
    return false;
  }
  if (
    RAW_SUPABASE_ANON_KEY.includes('placeholder') ||
    RAW_SUPABASE_ANON_KEY.includes('your-supabase') ||
    RAW_SUPABASE_ANON_KEY.includes('[SUPABASE_')
  ) {
    return false;
  }
  return isValidHttpUrl(RAW_SUPABASE_URL);
}

// Safe inert fallback keeps createClient from crashing the app during build/preview
// when env vars are missing; queries are guarded by isSupabaseConfigured().
const SUPABASE_URL = isValidHttpUrl(RAW_SUPABASE_URL)
  ? RAW_SUPABASE_URL
  : 'https://unconfigured.invalid';
const SUPABASE_ANON_KEY = RAW_SUPABASE_ANON_KEY || 'unconfigured-anon-key';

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

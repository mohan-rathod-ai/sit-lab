-- ClassFlow AI — Supabase v2 Schema (User Data)
-- Run this in your Supabase SQL Editor after setting up the project.

-- ─── Enable UUID extension ───────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Tasks ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tasks (
  id                  TEXT PRIMARY KEY,
  user_id             TEXT NOT NULL,         -- USN (e.g. '1SI24CI035')
  title               TEXT NOT NULL,
  subject_id          TEXT,
  description         TEXT,
  priority            TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high','medium','low')),
  category            TEXT NOT NULL DEFAULT 'academic' CHECK (category IN ('academic','practice','personal')),
  due_date            DATE,
  due_time            TEXT,                  -- HH:MM
  estimated_minutes   INTEGER,
  status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed')),
  reminder_minutes    INTEGER,
  recurring           TEXT CHECK (recurring IN ('daily','weekly')),
  streak_count        INTEGER DEFAULT 0,
  last_completed_date DATE,
  is_morning_task     BOOLEAN DEFAULT FALSE,
  completed_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tasks_user_idx ON tasks(user_id);
CREATE INDEX IF NOT EXISTS tasks_status_idx ON tasks(user_id, status);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tasks_own_read"   ON tasks FOR SELECT USING (user_id = current_setting('app.user_id', TRUE));
CREATE POLICY "tasks_own_insert" ON tasks FOR INSERT WITH CHECK (user_id = current_setting('app.user_id', TRUE));
CREATE POLICY "tasks_own_update" ON tasks FOR UPDATE USING (user_id = current_setting('app.user_id', TRUE));
CREATE POLICY "tasks_own_delete" ON tasks FOR DELETE USING (user_id = current_setting('app.user_id', TRUE));

-- Allow anon to insert/update/delete own rows
CREATE POLICY "tasks_anon_all"   ON tasks FOR ALL TO anon USING (TRUE) WITH CHECK (TRUE);

-- ─── Notes ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notes (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  title       TEXT NOT NULL,
  content     TEXT NOT NULL DEFAULT '',
  category    TEXT NOT NULL DEFAULT 'study' CHECK (category IN ('homework','important','study','reminder')),
  is_pinned   BOOLEAN NOT NULL DEFAULT FALSE,
  image_url   TEXT,                          -- URL to uploaded image (Supabase storage)
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS notes_user_idx ON notes(user_id);

ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notes_anon_all" ON notes FOR ALL TO anon USING (TRUE) WITH CHECK (TRUE);

-- ─── Exams ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS exams (
  id                   TEXT PRIMARY KEY,
  user_id              TEXT NOT NULL,
  title                TEXT NOT NULL,
  subject_id           TEXT NOT NULL,
  date                 DATE NOT NULL,
  time                 TEXT,
  room                 TEXT,
  syllabus             TEXT,
  preparation_percent  INTEGER DEFAULT 0 CHECK (preparation_percent BETWEEN 0 AND 100),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS exams_user_idx ON exams(user_id);

ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "exams_anon_all" ON exams FOR ALL TO anon USING (TRUE) WITH CHECK (TRUE);

-- ─── Attendance Records ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS attendance_records (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  subject_id  TEXT NOT NULL,
  date        DATE NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('present','absent')),
  class_id    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS attendance_user_idx ON attendance_records(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS attendance_unique_idx ON attendance_records(user_id, subject_id, date);

ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "attendance_anon_all" ON attendance_records FOR ALL TO anon USING (TRUE) WITH CHECK (TRUE);

-- ─── Auto-update timestamps ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tasks_updated_at BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER notes_updated_at BEFORE UPDATE ON notes FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER exams_updated_at BEFORE UPDATE ON exams FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Done! ────────────────────────────────────────────────────────────────────
-- After running this, update NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
-- in your .env.local file.

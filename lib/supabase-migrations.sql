-- ============================================================
-- ClassFlow AI — Collaborative Live Timetable System
-- Supabase Migration SQL
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

-- Enable realtime on required tables (run after table creation)

-- ─── sections ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sections (
  id            TEXT PRIMARY KEY,          -- e.g. 'sit-cse-iii-m'
  college       TEXT NOT NULL DEFAULT 'Siddaganga Institute of Technology',
  department    TEXT NOT NULL,             -- e.g. 'Computer Science and Engineering'
  program       TEXT NOT NULL,             -- e.g. 'CSE'
  batch         TEXT NOT NULL,             -- e.g. '2024-28'
  semester      INTEGER NOT NULL,          -- e.g. 3
  section_label TEXT NOT NULL,             -- e.g. 'M'
  academic_year TEXT NOT NULL,             -- e.g. '2026-27'
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- ─── user_section_roles ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_section_roles (
  id            BIGSERIAL PRIMARY KEY,
  user_id       TEXT NOT NULL,             -- USN
  section_id    TEXT NOT NULL REFERENCES public.sections(id),
  role          TEXT NOT NULL DEFAULT 'STUDENT'
                CHECK (role IN ('STUDENT','CLASS_REP','FACULTY','DEPT_ADMIN','SUPER_ADMIN')),
  granted_by    TEXT,
  granted_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, section_id)
);

-- ─── shared_timetable_slots ───────────────────────────────────────────────────
-- Recurring weekly timetable — one per section, never per student
CREATE TABLE IF NOT EXISTS public.shared_timetable_slots (
  id            BIGSERIAL PRIMARY KEY,
  section_id    TEXT NOT NULL REFERENCES public.sections(id),
  day_of_week   INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sun,1=Mon...6=Sat
  start_time    TEXT NOT NULL,             -- 'HH:MM' 24h
  end_time      TEXT NOT NULL,
  subject_name  TEXT NOT NULL,
  subject_code  TEXT,
  faculty_name  TEXT,
  room          TEXT,
  slot_type     TEXT NOT NULL DEFAULT 'CLASS'
                CHECK (slot_type IN ('CLASS','LAB','TUTORIAL','STUDY_HOUR','BREAK','LUNCH')),
  is_active     BOOLEAN DEFAULT TRUE,
  source_type   TEXT NOT NULL DEFAULT 'OFFICIAL_DOCUMENT'
                CHECK (source_type IN ('OFFICIAL_DOCUMENT','ADMIN_CHANGE','FACULTY_CHANGE','APPROVED_STUDENT_REQUEST','EXTRA_CLASS','SPECIAL_EVENT')),
  lab_group     TEXT,                      -- e.g. 'M1', 'M2', null = all
  notes         TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now(),
  created_by    TEXT                       -- USN of creator
);

CREATE INDEX IF NOT EXISTS idx_timetable_slots_section ON public.shared_timetable_slots(section_id);
CREATE INDEX IF NOT EXISTS idx_timetable_slots_day ON public.shared_timetable_slots(day_of_week);
CREATE INDEX IF NOT EXISTS idx_timetable_slots_section_day ON public.shared_timetable_slots(section_id, day_of_week);

-- ─── timetable_overrides ─────────────────────────────────────────────────────
-- Date-specific modifications — NEVER modifies recurring timetable
CREATE TABLE IF NOT EXISTS public.timetable_overrides (
  id                BIGSERIAL PRIMARY KEY,
  slot_id           BIGINT REFERENCES public.shared_timetable_slots(id) ON DELETE SET NULL,
  section_id        TEXT NOT NULL REFERENCES public.sections(id),
  override_date     DATE NOT NULL,         -- specific date
  start_time        TEXT NOT NULL,
  end_time          TEXT NOT NULL,
  subject_name      TEXT,
  subject_code      TEXT,
  faculty_name      TEXT,
  substitute_faculty TEXT,                 -- for SUBSTITUTE type
  room              TEXT,
  slot_type         TEXT DEFAULT 'CLASS',
  override_type     TEXT NOT NULL
                    CHECK (override_type IN ('CANCEL','RESCHEDULE','SUBSTITUTE','TIME_CHANGE','ROOM_CHANGE','SUBJECT_CHANGE','FACULTY_CHANGE')),
  reason            TEXT,
  status            TEXT NOT NULL DEFAULT 'APPROVED'
                    CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  approved_by       TEXT,
  approved_at       TIMESTAMPTZ,
  created_by        TEXT NOT NULL,
  created_at        TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_overrides_section_date ON public.timetable_overrides(section_id, override_date);

-- ─── extra_classes ────────────────────────────────────────────────────────────
-- One-time additional classes — do NOT touch recurring timetable
CREATE TABLE IF NOT EXISTS public.extra_classes (
  id            BIGSERIAL PRIMARY KEY,
  section_id    TEXT NOT NULL REFERENCES public.sections(id),
  date          DATE NOT NULL,
  start_time    TEXT NOT NULL,
  end_time      TEXT NOT NULL,
  subject_name  TEXT NOT NULL,
  subject_code  TEXT,
  faculty_name  TEXT,
  room          TEXT,
  notes         TEXT,
  status        TEXT NOT NULL DEFAULT 'APPROVED'
                CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  approved_by   TEXT,
  approved_at   TIMESTAMPTZ,
  created_by    TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_extra_section_date ON public.extra_classes(section_id, date);

-- ─── timetable_change_history ─────────────────────────────────────────────────
-- Immutable audit log — never delete rows
CREATE TABLE IF NOT EXISTS public.timetable_change_history (
  id              BIGSERIAL PRIMARY KEY,
  slot_id         BIGINT,
  section_id      TEXT NOT NULL,
  changed_by      TEXT NOT NULL,           -- USN
  changed_by_role TEXT NOT NULL,
  changed_at      TIMESTAMPTZ DEFAULT now(),
  change_type     TEXT NOT NULL
                  CHECK (change_type IN (
                    'CLASS_TIME_CHANGED','SUBJECT_CHANGED','FACULTY_CHANGED','ROOM_CHANGED',
                    'CLASS_CANCELLED','CLASS_ADDED','EXTRA_CLASS_ADDED','CLASS_RESCHEDULED',
                    'FACULTY_SUBSTITUTION','HOLIDAY_OVERRIDE','SPECIAL_CLASS','SLOT_RESTORED'
                  )),
  scope           TEXT NOT NULL DEFAULT 'THIS_OCCURRENCE'
                  CHECK (scope IN ('THIS_OCCURRENCE','THIS_WEEK','EVERY_WEEK')),
  old_data        JSONB,
  new_data        JSONB,
  reason          TEXT,
  approval_status TEXT DEFAULT 'APPROVED'
);

CREATE INDEX IF NOT EXISTS idx_history_section ON public.timetable_change_history(section_id);
CREATE INDEX IF NOT EXISTS idx_history_slot ON public.timetable_change_history(slot_id);

-- ─── timetable_change_requests ────────────────────────────────────────────────
-- Student suggestions awaiting admin review
CREATE TABLE IF NOT EXISTS public.timetable_change_requests (
  id               BIGSERIAL PRIMARY KEY,
  section_id       TEXT NOT NULL REFERENCES public.sections(id),
  requested_by     TEXT NOT NULL,          -- USN
  slot_id          BIGINT REFERENCES public.shared_timetable_slots(id) ON DELETE SET NULL,
  override_date    DATE,
  proposed_changes JSONB NOT NULL,
  reason           TEXT,
  status           TEXT NOT NULL DEFAULT 'PENDING'
                   CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by      TEXT,
  reviewed_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT now()
);

-- ─── notifications ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.timetable_notifications (
  id          BIGSERIAL PRIMARY KEY,
  section_id  TEXT NOT NULL REFERENCES public.sections(id),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  change_type TEXT,
  slot_id     BIGINT,
  old_data    JSONB,
  new_data    JSONB,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notif_section ON public.timetable_notifications(section_id);

-- ─── Enable Realtime ──────────────────────────────────────────────────────────
-- Run these in Supabase Dashboard → Database → Replication → Source
ALTER PUBLICATION supabase_realtime ADD TABLE public.shared_timetable_slots;
ALTER PUBLICATION supabase_realtime ADD TABLE public.timetable_overrides;
ALTER PUBLICATION supabase_realtime ADD TABLE public.extra_classes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.timetable_notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.timetable_change_requests;

-- ─── Row Level Security ───────────────────────────────────────────────────────
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_timetable_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extra_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_change_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_section_roles ENABLE ROW LEVEL SECURITY;

-- Allow public read on sections (needed for section selection)
CREATE POLICY "sections_public_read" ON public.sections FOR SELECT USING (true);

-- Allow public read on timetable slots (students can read their section's timetable)
-- (In production, restrict to authenticated users or section members)
CREATE POLICY "slots_public_read" ON public.shared_timetable_slots FOR SELECT USING (true);
CREATE POLICY "overrides_public_read" ON public.timetable_overrides FOR SELECT USING (true);
CREATE POLICY "extra_classes_public_read" ON public.extra_classes FOR SELECT USING (true);
CREATE POLICY "history_public_read" ON public.timetable_change_history FOR SELECT USING (true);
CREATE POLICY "requests_public_read" ON public.timetable_change_requests FOR SELECT USING (true);
CREATE POLICY "notifications_public_read" ON public.timetable_notifications FOR SELECT USING (true);

-- Allow inserts from authenticated anon key (client-side with RLS)
CREATE POLICY "slots_insert" ON public.shared_timetable_slots FOR INSERT WITH CHECK (true);
CREATE POLICY "slots_update" ON public.shared_timetable_slots FOR UPDATE USING (true);
CREATE POLICY "overrides_insert" ON public.timetable_overrides FOR INSERT WITH CHECK (true);
CREATE POLICY "extra_insert" ON public.extra_classes FOR INSERT WITH CHECK (true);
CREATE POLICY "history_insert" ON public.timetable_change_history FOR INSERT WITH CHECK (true);
CREATE POLICY "requests_insert" ON public.timetable_change_requests FOR INSERT WITH CHECK (true);
CREATE POLICY "requests_update" ON public.timetable_change_requests FOR UPDATE USING (true);
CREATE POLICY "notifications_insert" ON public.timetable_notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "roles_read" ON public.user_section_roles FOR SELECT USING (true);
CREATE POLICY "roles_insert" ON public.user_section_roles FOR INSERT WITH CHECK (true);

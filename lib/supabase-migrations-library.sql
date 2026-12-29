-- ============================================================================
-- SIT Lab — Dynamic Academic Library (Google Drive API v3 Metadata Schema)
-- Developer: Team Gorkodi
--
-- Storage policy: metadata only (never duplicates original PDF binaries).
-- Public READ on non-hidden, non-deleted resources; writes strictly via
-- server service role after verified admin RBAC (`public.user_roles`) or cron.
--
-- Apply after `lib/supabase-migrations-buddy.sql` (uses `public.user_roles`).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Approved Google Drive Root Folders
CREATE TABLE IF NOT EXISTS public.library_approved_roots (
  id              TEXT PRIMARY KEY,              -- Google Drive folder ID
  label           TEXT NOT NULL,
  description     TEXT,
  enabled         BOOLEAN NOT NULL DEFAULT TRUE,
  sync_frequency  TEXT NOT NULL DEFAULT 'daily'
                  CHECK (sync_frequency IN ('hourly', 'daily', 'weekly', 'manual')),
  max_depth       INTEGER NOT NULL DEFAULT 10 CHECK (max_depth BETWEEN 1 AND 20),
  last_synced_at  TIMESTAMPTZ,
  last_status     TEXT NOT NULL DEFAULT 'pending'
                  CHECK (last_status IN ('pending', 'running', 'success', 'partial', 'error')),
  last_error      TEXT,
  folder_count    INTEGER NOT NULL DEFAULT 0,
  file_count      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed the approved SIT Lab Academic Library root folder
INSERT INTO public.library_approved_roots (id, label, description, enabled, sync_frequency)
VALUES (
  '1Cg8kYHdVB4ZWl_Vv64ervFTJtTLgf9vp',
  'SIT Lab Academic Library',
  'Primary shared Google Drive academic resources folder',
  TRUE,
  'daily'
)
ON CONFLICT (id) DO NOTHING;

-- 2. Discovered Google Drive Folders (Preserves exact hierarchy)
CREATE TABLE IF NOT EXISTS public.library_folders (
  id                   TEXT PRIMARY KEY,         -- Google Drive folder ID
  root_id              TEXT NOT NULL REFERENCES public.library_approved_roots(id) ON DELETE CASCADE,
  parent_id            TEXT,
  name                 TEXT NOT NULL,
  path_names           TEXT[] NOT NULL DEFAULT '{}',
  path_ids             TEXT[] NOT NULL DEFAULT '{}',
  depth                INTEGER NOT NULL DEFAULT 0,
  web_view_link        TEXT,
  resource_key         TEXT,
  accessibility_status TEXT NOT NULL DEFAULT 'accessible'
                       CHECK (accessibility_status IN ('accessible', 'restricted', 'inaccessible', 'broken')),
  academic_year        TEXT,
  department           TEXT,
  branch               TEXT,
  semester             TEXT,
  subject              TEXT,
  module               TEXT,
  default_category     TEXT,
  item_count           INTEGER NOT NULL DEFAULT 0,
  subfolder_count      INTEGER NOT NULL DEFAULT 0,
  is_hidden            BOOLEAN NOT NULL DEFAULT FALSE,
  is_deleted           BOOLEAN NOT NULL DEFAULT FALSE,
  created_time         TIMESTAMPTZ,
  modified_time        TIMESTAMPTZ,
  last_seen_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  synced_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_library_folders_root_parent
  ON public.library_folders (root_id, parent_id)
  WHERE is_deleted = FALSE AND is_hidden = FALSE;

CREATE INDEX IF NOT EXISTS idx_library_folders_classification
  ON public.library_folders (department, semester, subject)
  WHERE is_deleted = FALSE AND is_hidden = FALSE;

-- 3. Discovered Academic Library Documents & Shortcuts
CREATE TABLE IF NOT EXISTS public.library_items (
  id                      TEXT PRIMARY KEY,      -- Stable Google Drive file ID
  root_id                 TEXT NOT NULL REFERENCES public.library_approved_roots(id) ON DELETE CASCADE,
  parent_folder_id        TEXT,
  shortcut_target_id      TEXT,
  raw_name                TEXT NOT NULL,
  title                   TEXT NOT NULL,
  mime_type               TEXT NOT NULL,
  file_kind               TEXT NOT NULL DEFAULT 'other'
                          CHECK (file_kind IN ('pdf', 'doc', 'slides', 'sheet', 'image', 'text', 'archive', 'video', 'other')),
  category                TEXT NOT NULL DEFAULT 'uncategorized'
                          CHECK (category IN (
                            'notes', 'question_paper', 'lab_manual', 'textbook',
                            'syllabus', 'reference', 'assignment', 'important_questions',
                            'uncategorized'
                          )),
  classification_source   TEXT NOT NULL DEFAULT 'auto'
                          CHECK (classification_source IN ('auto', 'admin_mapping', 'admin_override', 'uncategorized')),
  classification_confidence NUMERIC(4,3) NOT NULL DEFAULT 0,
  academic_year           TEXT,
  department              TEXT,
  branch                  TEXT,
  semester                TEXT,
  subject                 TEXT,
  module                  TEXT,
  path_names              TEXT[] NOT NULL DEFAULT '{}',
  path_ids                TEXT[] NOT NULL DEFAULT '{}',
  file_size_bytes         BIGINT,
  web_view_link           TEXT,
  resource_key            TEXT,
  thumbnail_link          TEXT,
  accessibility_status    TEXT NOT NULL DEFAULT 'accessible'
                          CHECK (accessibility_status IN ('accessible', 'restricted', 'inaccessible', 'broken')),
  is_broken_link          BOOLEAN NOT NULL DEFAULT FALSE,
  broken_reason           TEXT,
  is_featured             BOOLEAN NOT NULL DEFAULT FALSE,
  is_hidden               BOOLEAN NOT NULL DEFAULT FALSE,
  is_deleted              BOOLEAN NOT NULL DEFAULT FALSE,
  content_extractable     BOOLEAN NOT NULL DEFAULT FALSE,
  drive_created_time      TIMESTAMPTZ,
  drive_modified_time     TIMESTAMPTZ,
  first_seen_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  synced_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  search_vector           TSVECTOR GENERATED ALWAYS AS (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' ||
      coalesce(raw_name, '') || ' ' ||
      coalesce(subject, '') || ' ' ||
      coalesce(module, '') || ' ' ||
      coalesce(department, '') || ' ' ||
      coalesce(branch, '') || ' ' ||
      coalesce(semester, '') || ' ' ||
      coalesce(academic_year, '') || ' ' ||
      coalesce(category, '')
    )
  ) STORED
);

CREATE INDEX IF NOT EXISTS idx_library_items_browse
  ON public.library_items (root_id, parent_folder_id)
  WHERE is_deleted = FALSE AND is_hidden = FALSE;

CREATE INDEX IF NOT EXISTS idx_library_items_category
  ON public.library_items (category, department, semester)
  WHERE is_deleted = FALSE AND is_hidden = FALSE;

CREATE INDEX IF NOT EXISTS idx_library_items_subject
  ON public.library_items (subject, module)
  WHERE is_deleted = FALSE AND is_hidden = FALSE;

CREATE INDEX IF NOT EXISTS idx_library_items_search
  ON public.library_items USING GIN (search_vector)
  WHERE is_deleted = FALSE AND is_hidden = FALSE;

CREATE INDEX IF NOT EXISTS idx_library_items_featured
  ON public.library_items (is_featured, drive_modified_time DESC)
  WHERE is_deleted = FALSE AND is_hidden = FALSE;

-- 4. Administrator-Defined Folder Academic Mappings
CREATE TABLE IF NOT EXISTS public.library_folder_mappings (
  folder_id      TEXT PRIMARY KEY,
  academic_year  TEXT,
  department     TEXT,
  branch         TEXT,
  semester       TEXT,
  subject        TEXT,
  module         TEXT,
  category       TEXT CHECK (
                   category IS NULL OR category IN (
                     'notes', 'question_paper', 'lab_manual', 'textbook',
                     'syllabus', 'reference', 'assignment', 'important_questions',
                     'uncategorized'
                   )
                 ),
  notes          TEXT,
  updated_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Synchronization History & Error Logs
CREATE TABLE IF NOT EXISTS public.library_sync_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  root_id         TEXT NOT NULL REFERENCES public.library_approved_roots(id) ON DELETE CASCADE,
  run_type        TEXT NOT NULL CHECK (run_type IN ('initial', 'manual', 'cron')),
  status          TEXT NOT NULL CHECK (status IN ('running', 'success', 'partial', 'error')),
  folders_scanned INTEGER NOT NULL DEFAULT 0,
  files_scanned   INTEGER NOT NULL DEFAULT 0,
  added_count     INTEGER NOT NULL DEFAULT 0,
  renamed_count   INTEGER NOT NULL DEFAULT 0,
  moved_count     INTEGER NOT NULL DEFAULT 0,
  updated_count   INTEGER NOT NULL DEFAULT 0,
  deleted_count   INTEGER NOT NULL DEFAULT 0,
  skipped_count   INTEGER NOT NULL DEFAULT 0,
  broken_count    INTEGER NOT NULL DEFAULT 0,
  error_message   TEXT,
  error_details   JSONB NOT NULL DEFAULT '[]'::JSONB,
  triggered_by    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_library_sync_logs_recent
  ON public.library_sync_logs (started_at DESC);

-- 6. Row-Level Security (RLS)
ALTER TABLE public.library_approved_roots  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_folders         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_items           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_folder_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_sync_logs       ENABLE ROW LEVEL SECURITY;

-- Public read access for visible, non-deleted academic resources (no secrets stored here)
DROP POLICY IF EXISTS "public_read_enabled_library_roots" ON public.library_approved_roots;
CREATE POLICY "public_read_enabled_library_roots"
  ON public.library_approved_roots FOR SELECT
  USING (enabled = TRUE);

DROP POLICY IF EXISTS "public_read_visible_library_folders" ON public.library_folders;
CREATE POLICY "public_read_visible_library_folders"
  ON public.library_folders FOR SELECT
  USING (is_deleted = FALSE AND is_hidden = FALSE);

DROP POLICY IF EXISTS "public_read_visible_library_items" ON public.library_items;
CREATE POLICY "public_read_visible_library_items"
  ON public.library_items FOR SELECT
  USING (is_deleted = FALSE AND is_hidden = FALSE);

DROP POLICY IF EXISTS "public_read_library_mappings" ON public.library_folder_mappings;
CREATE POLICY "public_read_library_mappings"
  ON public.library_folder_mappings FOR SELECT
  USING (TRUE);

-- Admin read access on sync logs (writes happen exclusively via server service role)
DROP POLICY IF EXISTS "admin_read_library_sync_logs" ON public.library_sync_logs;
CREATE POLICY "admin_read_library_sync_logs"
  ON public.library_sync_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role IN ('admin', 'editor')
    )
  );

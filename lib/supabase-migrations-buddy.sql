-- =============================================================================
-- SIT Lab — Buddy AI (by Team Gorkodi)
-- Supabase PostgreSQL + pgvector RAG, Live Sync & Admin RBAC Migration
-- =============================================================================
-- Run this script inside the Supabase SQL Editor on your project.
-- Idempotent: safe to re-run without destroying existing records.
--
-- After running, promote an authenticated Supabase Auth user to admin:
--   INSERT INTO public.user_roles (user_id, role, email)
--   VALUES ('<AUTH_USER_UUID>', 'admin', 'admin@example.com')
--   ON CONFLICT (user_id) DO UPDATE SET role = 'admin';
-- =============================================================================

-- 1. Required Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Role-Based Access Control (Supabase Auth ONLY)
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      TEXT,
  role       TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')) DEFAULT 'viewer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.is_buddy_admin(uid UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = uid
      AND ur.role IN ('admin', 'editor')
  );
$$;

-- 3. Approved Institutional Sources (Allowlist)
CREATE TABLE IF NOT EXISTS public.knowledge_sources (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  url             TEXT NOT NULL UNIQUE,
  domain          TEXT NOT NULL,
  title           TEXT NOT NULL,
  category        TEXT NOT NULL DEFAULT 'general'
                  CHECK (category IN ('regulations', 'academics', 'exams', 'attendance', 'students', 'iqac', 'contact', 'circulars', 'calendar', 'department', 'placements', 'scholarships', 'general')),
  source_type     TEXT NOT NULL DEFAULT 'webpage'
                  CHECK (source_type IN ('webpage', 'pdf', 'upload')),
  crawl_frequency TEXT NOT NULL DEFAULT 'daily'
                  CHECK (crawl_frequency IN ('hourly', 'daily', 'weekly', 'manual')),
  etag            TEXT,
  last_modified   TEXT,
  last_checked_at TIMESTAMPTZ,
  last_status     TEXT DEFAULT 'pending',
  last_error      TEXT,
  enabled         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Versioned Institutional Documents
CREATE TABLE IF NOT EXISTS public.knowledge_documents (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id           UUID REFERENCES public.knowledge_sources(id) ON DELETE SET NULL,
  canonical_url       TEXT NOT NULL,
  title               TEXT NOT NULL,
  category            TEXT NOT NULL DEFAULT 'general',
  academic_year       TEXT,
  batch               TEXT,
  department          TEXT,
  programme           TEXT,
  semester            TEXT,
  regulation_number   TEXT,
  published_date      DATE,
  effective_date      DATE,
  last_checked_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  content_hash        TEXT NOT NULL,
  version             INTEGER NOT NULL DEFAULT 1,
  is_current          BOOLEAN NOT NULL DEFAULT TRUE,
  verification_status TEXT NOT NULL DEFAULT 'verified'
                      CHECK (verification_status IN ('verified', 'live_checked', 'cached', 'unverified', 'superseded')),
  approval_status     TEXT NOT NULL DEFAULT 'approved'
                      CHECK (approval_status IN ('pending', 'approved', 'rejected', 'archived')),
  raw_excerpt         TEXT,
  metadata            JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (canonical_url, content_hash)
);

CREATE INDEX IF NOT EXISTS idx_kdocs_current_approved
  ON public.knowledge_documents (is_current, approval_status, category);
CREATE INDEX IF NOT EXISTS idx_kdocs_batch_year
  ON public.knowledge_documents (batch, academic_year);

-- 5. Semantic Chunks + pgvector Embeddings + Full-Text Search
-- Dimension 1536 matches openai/text-embedding-3-small (configurable via OPENROUTER_EMBEDDING_MODEL).
CREATE TABLE IF NOT EXISTS public.knowledge_chunks (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id    UUID NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  chunk_index    INTEGER NOT NULL,
  heading_path   TEXT,
  section_number TEXT,
  page_number    INTEGER,
  table_context  TEXT,
  content        TEXT NOT NULL,
  token_count    INTEGER NOT NULL DEFAULT 0,
  embedding      VECTOR(1536),
  fts            TSVECTOR GENERATED ALWAYS AS (
    to_tsvector(
      'english',
      COALESCE(heading_path, '') || ' ' ||
      COALESCE(section_number, '') || ' ' ||
      COALESCE(content, '')
    )
  ) STORED,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_kchunks_fts ON public.knowledge_chunks USING GIN (fts);
CREATE INDEX IF NOT EXISTS idx_kchunks_doc ON public.knowledge_chunks (document_id);
CREATE INDEX IF NOT EXISTS idx_kchunks_embedding_hnsw
  ON public.knowledge_chunks USING hnsw (embedding vector_cosine_ops);

-- 6. Hybrid Semantic + Keyword Search RPC (Reciprocal Rank Fusion)
CREATE OR REPLACE FUNCTION public.match_knowledge_hybrid(
  query_text          TEXT,
  query_embedding     VECTOR(1536) DEFAULT NULL,
  match_count         INTEGER DEFAULT 8,
  filter_category     TEXT DEFAULT NULL,
  filter_batch        TEXT DEFAULT NULL,
  filter_academic_yr  TEXT DEFAULT NULL,
  include_superseded  BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  chunk_id            UUID,
  document_id         UUID,
  canonical_url       TEXT,
  title               TEXT,
  category            TEXT,
  academic_year       TEXT,
  batch               TEXT,
  department          TEXT,
  regulation_number   TEXT,
  page_number         INTEGER,
  section_number      TEXT,
  heading_path        TEXT,
  content             TEXT,
  published_date      DATE,
  effective_date      DATE,
  last_checked_at     TIMESTAMPTZ,
  verification_status TEXT,
  version             INTEGER,
  semantic_score      DOUBLE PRECISION,
  keyword_score       DOUBLE PRECISION,
  combined_score      DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
AS $$
  WITH semantic AS (
    SELECT
      c.id AS chunk_id,
      (1 - (c.embedding <=> query_embedding))::DOUBLE PRECISION AS sem_score,
      ROW_NUMBER() OVER (ORDER BY c.embedding <=> query_embedding ASC) AS sem_rank
    FROM public.knowledge_chunks c
    JOIN public.knowledge_documents d ON d.id = c.document_id
    WHERE query_embedding IS NOT NULL
      AND c.embedding IS NOT NULL
      AND d.approval_status = 'approved'
      AND (include_superseded OR d.is_current = TRUE)
      AND (filter_category IS NULL OR d.category = filter_category)
      AND (filter_batch IS NULL OR d.batch IS NULL OR d.batch = filter_batch)
      AND (filter_academic_yr IS NULL OR d.academic_year IS NULL OR d.academic_year = filter_academic_yr)
    ORDER BY c.embedding <=> query_embedding ASC
    LIMIT GREATEST(match_count * 4, 20)
  ),
  keyword AS (
    SELECT
      c.id AS chunk_id,
      ts_rank_cd(c.fts, websearch_to_tsquery('english', query_text))::DOUBLE PRECISION AS kw_score,
      ROW_NUMBER() OVER (
        ORDER BY ts_rank_cd(c.fts, websearch_to_tsquery('english', query_text)) DESC
      ) AS kw_rank
    FROM public.knowledge_chunks c
    JOIN public.knowledge_documents d ON d.id = c.document_id
    WHERE LENGTH(TRIM(COALESCE(query_text, ''))) > 0
      AND c.fts @@ websearch_to_tsquery('english', query_text)
      AND d.approval_status = 'approved'
      AND (include_superseded OR d.is_current = TRUE)
      AND (filter_category IS NULL OR d.category = filter_category)
      AND (filter_batch IS NULL OR d.batch IS NULL OR d.batch = filter_batch)
      AND (filter_academic_yr IS NULL OR d.academic_year IS NULL OR d.academic_year = filter_academic_yr)
    ORDER BY kw_score DESC
    LIMIT GREATEST(match_count * 4, 20)
  ),
  combined AS (
    SELECT
      COALESCE(s.chunk_id, k.chunk_id) AS chunk_id,
      COALESCE(s.sem_score, 0.0) AS sem_score,
      COALESCE(k.kw_score, 0.0) AS kw_score,
      (COALESCE(1.0 / (60 + s.sem_rank), 0.0) + COALESCE(1.0 / (60 + k.kw_rank), 0.0))::DOUBLE PRECISION AS rrf_score
    FROM semantic s
    FULL OUTER JOIN keyword k ON k.chunk_id = s.chunk_id
  )
  SELECT
    c.id AS chunk_id,
    d.id AS document_id,
    d.canonical_url,
    d.title,
    d.category,
    d.academic_year,
    d.batch,
    d.department,
    d.regulation_number,
    c.page_number,
    c.section_number,
    c.heading_path,
    c.content,
    d.published_date,
    d.effective_date,
    d.last_checked_at,
    d.verification_status,
    d.version,
    cb.sem_score AS semantic_score,
    cb.kw_score AS keyword_score,
    cb.rrf_score AS combined_score
  FROM combined cb
  JOIN public.knowledge_chunks c ON c.id = cb.chunk_id
  JOIN public.knowledge_documents d ON d.id = c.document_id
  ORDER BY cb.rrf_score DESC
  LIMIT LEAST(GREATEST(match_count, 1), 20);
$$;

-- 7. Campus Announcements & Update Approval Queue
CREATE TABLE IF NOT EXISTS public.campus_announcements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id       UUID REFERENCES public.knowledge_sources(id) ON DELETE SET NULL,
  source_url      TEXT NOT NULL,
  title           TEXT NOT NULL,
  summary         TEXT NOT NULL,
  category        TEXT NOT NULL DEFAULT 'circulars',
  academic_year   TEXT,
  published_date  DATE,
  fetched_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  content_hash    TEXT NOT NULL,
  impact_level    TEXT NOT NULL DEFAULT 'normal' CHECK (impact_level IN ('low', 'normal', 'high')),
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at     TIMESTAMPTZ,
  raw_diff        TEXT,
  UNIQUE (source_url, content_hash)
);

CREATE INDEX IF NOT EXISTS idx_announcements_status
  ON public.campus_announcements (approval_status, fetched_at DESC);

-- 8. Background Ingestion & Sync Logs
CREATE TABLE IF NOT EXISTS public.ingestion_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id     UUID REFERENCES public.knowledge_sources(id) ON DELETE SET NULL,
  run_type      TEXT NOT NULL DEFAULT 'cron' CHECK (run_type IN ('cron', 'manual', 'upload')),
  status        TEXT NOT NULL CHECK (status IN ('running', 'success', 'skipped', 'failed')),
  pages_scanned INTEGER NOT NULL DEFAULT 0,
  docs_added    INTEGER NOT NULL DEFAULT 0,
  docs_updated  INTEGER NOT NULL DEFAULT 0,
  chunks_created INTEGER NOT NULL DEFAULT 0,
  diff_summary  TEXT,
  error_message TEXT,
  duration_ms   INTEGER,
  started_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at  TIMESTAMPTZ
);

-- 9. Runtime Buddy AI Configuration (Admin-managed)
CREATE TABLE IF NOT EXISTS public.buddy_config (
  id                 TEXT PRIMARY KEY DEFAULT 'default',
  brand_name         TEXT NOT NULL DEFAULT 'SIT Lab',
  assistant_name     TEXT NOT NULL DEFAULT 'Buddy AI',
  developer_name     TEXT NOT NULL DEFAULT 'Team Gorkodi',
  tagline            TEXT NOT NULL DEFAULT 'Your Intelligent Campus Companion',
  fast_model         TEXT NOT NULL DEFAULT 'meta-llama/llama-3.2-3b-instruct:free',
  reasoning_model    TEXT NOT NULL DEFAULT 'deepseek/deepseek-chat-v3-0324:free',
  embedding_model    TEXT NOT NULL DEFAULT 'openai/text-embedding-3-small',
  enable_web_search  BOOLEAN NOT NULL DEFAULT FALSE,
  rate_limit_per_min INTEGER NOT NULL DEFAULT 24,
  max_tokens         INTEGER NOT NULL DEFAULT 1500,
  features           JSONB NOT NULL DEFAULT '{
    "voiceInput": true,
    "readAloud": true,
    "attachments": true,
    "liveWebSearch": true,
    "toolCalling": true,
    "multilingual": true
  }'::JSONB,
  updated_by         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Versioned Protected System Prompts
CREATE TABLE IF NOT EXISTS public.buddy_prompt_versions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version     INTEGER NOT NULL,
  label       TEXT NOT NULL,
  prompt_text TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT FALSE,
  created_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Student Feedback & Incorrect-Answer Reports
CREATE TABLE IF NOT EXISTS public.buddy_feedback (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id         TEXT,
  message_id         TEXT,
  rating             TEXT NOT NULL CHECK (rating IN ('up', 'down', 'report')),
  category           TEXT DEFAULT 'general',
  comment            TEXT,
  user_query         TEXT,
  assistant_excerpt  TEXT,
  verification_badge TEXT,
  mode               TEXT,
  resolved           BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_by        UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Token Usage & Cost Logs
CREATE TABLE IF NOT EXISTS public.buddy_usage_logs (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id         TEXT,
  user_key_hash      TEXT,
  mode               TEXT,
  language           TEXT,
  model_used         TEXT,
  key_source         TEXT CHECK (key_source IN ('server', 'user', 'none')),
  verification_badge TEXT,
  prompt_tokens      INTEGER NOT NULL DEFAULT 0,
  completion_tokens  INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  latency_ms         INTEGER NOT NULL DEFAULT 0,
  cached             BOOLEAN NOT NULL DEFAULT FALSE,
  tools_used         JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Immutable Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email   TEXT,
  action        TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id   TEXT,
  details       JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Strict Row-Level Security Policies
ALTER TABLE public.user_roles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_sources    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_documents  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_chunks     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_logs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_config         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_prompt_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_feedback       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_usage_logs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs     ENABLE ROW LEVEL SECURITY;

-- Public read only on approved/enabled institutional records
DROP POLICY IF EXISTS ksources_public_read ON public.knowledge_sources;
CREATE POLICY ksources_public_read ON public.knowledge_sources
  FOR SELECT USING (enabled = TRUE OR public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS kdocs_public_read ON public.knowledge_documents;
CREATE POLICY kdocs_public_read ON public.knowledge_documents
  FOR SELECT USING (approval_status = 'approved' OR public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS kchunks_public_read ON public.knowledge_chunks;
CREATE POLICY kchunks_public_read ON public.knowledge_chunks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.knowledge_documents d
      WHERE d.id = document_id AND (d.approval_status = 'approved' OR public.is_buddy_admin(auth.uid()))
    )
  );

DROP POLICY IF EXISTS announcements_public_read ON public.campus_announcements;
CREATE POLICY announcements_public_read ON public.campus_announcements
  FOR SELECT USING (approval_status = 'approved' OR public.is_buddy_admin(auth.uid()));

-- Users may read their own role; admins manage roles
DROP POLICY IF EXISTS user_roles_self_read ON public.user_roles;
CREATE POLICY user_roles_self_read ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.is_buddy_admin(auth.uid()));

-- Admin-only full management on operational tables
DROP POLICY IF EXISTS ksources_admin_all ON public.knowledge_sources;
CREATE POLICY ksources_admin_all ON public.knowledge_sources
  FOR ALL USING (public.is_buddy_admin(auth.uid())) WITH CHECK (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS kdocs_admin_all ON public.knowledge_documents;
CREATE POLICY kdocs_admin_all ON public.knowledge_documents
  FOR ALL USING (public.is_buddy_admin(auth.uid())) WITH CHECK (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS kchunks_admin_all ON public.knowledge_chunks;
CREATE POLICY kchunks_admin_all ON public.knowledge_chunks
  FOR ALL USING (public.is_buddy_admin(auth.uid())) WITH CHECK (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS announcements_admin_all ON public.campus_announcements;
CREATE POLICY announcements_admin_all ON public.campus_announcements
  FOR ALL USING (public.is_buddy_admin(auth.uid())) WITH CHECK (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS ingestion_admin_all ON public.ingestion_logs;
CREATE POLICY ingestion_admin_all ON public.ingestion_logs
  FOR ALL USING (public.is_buddy_admin(auth.uid())) WITH CHECK (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS config_admin_all ON public.buddy_config;
CREATE POLICY config_admin_all ON public.buddy_config
  FOR ALL USING (public.is_buddy_admin(auth.uid())) WITH CHECK (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS prompts_admin_all ON public.buddy_prompt_versions;
CREATE POLICY prompts_admin_all ON public.buddy_prompt_versions
  FOR ALL USING (public.is_buddy_admin(auth.uid())) WITH CHECK (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS feedback_admin_read ON public.buddy_feedback;
CREATE POLICY feedback_admin_read ON public.buddy_feedback
  FOR SELECT USING (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS feedback_admin_update ON public.buddy_feedback;
CREATE POLICY feedback_admin_update ON public.buddy_feedback
  FOR UPDATE USING (public.is_buddy_admin(auth.uid())) WITH CHECK (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS usage_admin_read ON public.buddy_usage_logs;
CREATE POLICY usage_admin_read ON public.buddy_usage_logs
  FOR SELECT USING (public.is_buddy_admin(auth.uid()));

DROP POLICY IF EXISTS audit_admin_read ON public.admin_audit_logs;
CREATE POLICY audit_admin_read ON public.admin_audit_logs
  FOR SELECT USING (public.is_buddy_admin(auth.uid()));

-- Note: buddy_feedback INSERT and buddy_usage_logs INSERT are performed server-side
-- via SUPABASE_SERVICE_ROLE_KEY so anon clients cannot spam tables directly.

-- 15. Seed Default Buddy AI Config & Official SIT Public Sources
INSERT INTO public.buddy_config (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.knowledge_sources (url, domain, title, category, source_type, crawl_frequency)
VALUES
  ('https://sit.ac.in/', 'sit.ac.in', 'SIT Tumakuru Official Home', 'general', 'webpage', 'hourly'),
  ('https://sit.ac.in/academic-procedure/', 'sit.ac.in', 'Academic Procedure', 'regulations', 'webpage', 'daily'),
  ('https://sit.ac.in/academics/', 'sit.ac.in', 'Academics Overview', 'academics', 'webpage', 'daily'),
  ('https://sit.ac.in/students/', 'sit.ac.in', 'Students Portal Info', 'students', 'webpage', 'daily'),
  ('https://sit.ac.in/attendance/', 'sit.ac.in', 'Attendance Rules & Policy', 'attendance', 'webpage', 'daily'),
  ('https://sit.ac.in/controller-of-examinations/', 'sit.ac.in', 'Controller of Examinations', 'exams', 'webpage', 'hourly'),
  ('https://sit.ac.in/iqac-2/', 'sit.ac.in', 'IQAC Quality Assurance', 'iqac', 'webpage', 'weekly'),
  ('https://sit.ac.in/contact-us/', 'sit.ac.in', 'SIT Contact Directory', 'contact', 'webpage', 'weekly'),
  ('https://sit.ac.in/wp-content/uploads/2026/10/Academic_Rules_and_Regulations-2026-27.pdf', 'sit.ac.in', 'Academic Rules & Regulations 2026-27', 'regulations', 'pdf', 'daily'),
  ('https://sit.ac.in/wp-content/uploads/2026/04/Academic_Rules_and_Regulations_2025-26.pdf', 'sit.ac.in', 'Academic Rules & Regulations 2025-26', 'regulations', 'pdf', 'daily')
ON CONFLICT (url) DO NOTHING;

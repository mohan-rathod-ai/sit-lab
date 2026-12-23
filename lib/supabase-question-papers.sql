-- ============================================================================
-- ClassFlow AI — Question Papers Schema, Indexes, RLS & Scalable RPCs
-- Target table: public.question_papers (507+ existing SIT library records)
-- Run this in Supabase Dashboard → SQL Editor.
-- Safe to run on an existing table: uses IF NOT EXISTS / CREATE OR REPLACE.
-- ============================================================================

-- 1. Optional table creation guard (preserves existing table & data untouched)
CREATE TABLE IF NOT EXISTS public.question_papers (
  id                BIGSERIAL PRIMARY KEY,
  catalogue_id      TEXT,
  department_search TEXT,
  title             TEXT,
  branch            TEXT,
  semester          TEXT,
  subject_name      TEXT,
  subject_code      TEXT,
  exam_year         TEXT,
  exam_month        TEXT,
  filename          TEXT,
  resource_id       TEXT,
  record_url        TEXT,
  pdf_url           TEXT
);

-- 2. Performance Indexes (supports thousands of papers across depts/sems/years)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_qp_branch
  ON public.question_papers (branch);

CREATE INDEX IF NOT EXISTS idx_qp_department_search
  ON public.question_papers (department_search);

CREATE INDEX IF NOT EXISTS idx_qp_semester
  ON public.question_papers (semester);

CREATE INDEX IF NOT EXISTS idx_qp_exam_year
  ON public.question_papers (exam_year);

CREATE INDEX IF NOT EXISTS idx_qp_exam_month
  ON public.question_papers (exam_month);

CREATE INDEX IF NOT EXISTS idx_qp_subject_code
  ON public.question_papers (subject_code);

CREATE INDEX IF NOT EXISTS idx_qp_subject_name_trgm
  ON public.question_papers USING gin (subject_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_qp_title_trgm
  ON public.question_papers USING gin (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_qp_subject_code_trgm
  ON public.question_papers USING gin (subject_code gin_trgm_ops);

-- 3. Row Level Security (RLS)
-- Read: public (anon + authenticated) for authorized catalogue records.
-- Write (INSERT / UPDATE / DELETE): restricted strictly to admins via
-- auth.jwt() -> 'app_metadata' ->> 'role' = 'admin' (not user-editable).
-- Service role automatically bypasses RLS for library import scripts.
ALTER TABLE public.question_papers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "qp_public_read" ON public.question_papers;
DROP POLICY IF EXISTS "qp_admin_insert" ON public.question_papers;
DROP POLICY IF EXISTS "qp_admin_update" ON public.question_papers;
DROP POLICY IF EXISTS "qp_admin_delete" ON public.question_papers;

CREATE POLICY "qp_public_read"
  ON public.question_papers
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "qp_admin_insert"
  ON public.question_papers
  FOR INSERT
  TO authenticated
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

CREATE POLICY "qp_admin_update"
  ON public.question_papers
  FOR UPDATE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

CREATE POLICY "qp_admin_delete"
  ON public.question_papers
  FOR DELETE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- 4. Optional RPC: Fast server-side facet aggregation for thousands of records
-- The frontend calls this first and gracefully falls back to projected queries
-- if this function has not been installed yet.
CREATE OR REPLACE FUNCTION public.get_question_paper_facets()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  WITH normalized AS (
    SELECT
      COALESCE(NULLIF(BTRIM(branch), ''), NULLIF(BTRIM(department_search), ''), 'Unclassified') AS department,
      COALESCE(NULLIF(BTRIM(semester::TEXT), ''), 'Unclassified') AS semester,
      COALESCE(NULLIF(BTRIM(exam_year::TEXT), ''), 'Date unavailable') AS exam_year,
      NULLIF(BTRIM(exam_month), '') AS exam_month,
      (NULLIF(BTRIM(pdf_url), '') IS NOT NULL) AS has_pdf
    FROM public.question_papers
  )
  SELECT jsonb_build_object(
    'total', (SELECT COUNT(*) FROM normalized),
    'with_pdf', (SELECT COUNT(*) FROM normalized WHERE has_pdf),
    'departments', (
      SELECT COALESCE(jsonb_agg(row_to_json(d) ORDER BY d.count DESC, d.name ASC), '[]'::jsonb)
      FROM (
        SELECT department AS name, COUNT(*)::INT AS count,
               COUNT(*) FILTER (WHERE has_pdf)::INT AS pdf_count
        FROM normalized
        GROUP BY department
      ) d
    ),
    'semesters', (
      SELECT COALESCE(jsonb_agg(row_to_json(s) ORDER BY s.name ASC), '[]'::jsonb)
      FROM (
        SELECT semester AS name, COUNT(*)::INT AS count
        FROM normalized
        GROUP BY semester
      ) s
    ),
    'years', (
      SELECT COALESCE(jsonb_agg(row_to_json(y) ORDER BY y.name DESC), '[]'::jsonb)
      FROM (
        SELECT exam_year AS name, COUNT(*)::INT AS count
        FROM normalized
        GROUP BY exam_year
      ) y
    ),
    'months', (
      SELECT COALESCE(jsonb_agg(row_to_json(m) ORDER BY m.name ASC), '[]'::jsonb)
      FROM (
        SELECT exam_month AS name, COUNT(*)::INT AS count
        FROM normalized
        WHERE exam_month IS NOT NULL
        GROUP BY exam_month
      ) m
    )
  );
$$;

REVOKE ALL ON FUNCTION public.get_question_paper_facets() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_question_paper_facets() TO anon, authenticated;

-- 5. Optional RPC: Fast server-side department/semester hierarchy counts
CREATE OR REPLACE FUNCTION public.get_question_paper_hierarchy(p_department TEXT DEFAULT NULL)
RETURNS TABLE (
  department TEXT,
  semester TEXT,
  paper_count INT,
  pdf_count INT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  WITH normalized AS (
    SELECT
      COALESCE(NULLIF(BTRIM(branch), ''), NULLIF(BTRIM(department_search), ''), 'Unclassified') AS dept,
      COALESCE(NULLIF(BTRIM(semester::TEXT), ''), 'Unclassified') AS sem,
      (NULLIF(BTRIM(pdf_url), '') IS NOT NULL) AS has_pdf
    FROM public.question_papers
  )
  SELECT
    dept AS department,
    sem AS semester,
    COUNT(*)::INT AS paper_count,
    COUNT(*) FILTER (WHERE has_pdf)::INT AS pdf_count
  FROM normalized
  WHERE p_department IS NULL OR dept = p_department
  GROUP BY dept, sem
  ORDER BY dept ASC, sem ASC;
$$;

REVOKE ALL ON FUNCTION public.get_question_paper_hierarchy(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_question_paper_hierarchy(TEXT) TO anon, authenticated;

-- Phase 15 (v1.2): permanent pro contacts (private-album download requests).
-- NOT applied automatically: human action (see .planning/DEPLOY-CHECKLIST-v1.2.md).
-- Rollback (manual):
--   DROP FUNCTION IF EXISTS public.upsert_pro_contact(text, uuid, text, text);
--   DROP TABLE IF EXISTS public.pro_contacts;

CREATE TABLE IF NOT EXISTS public.pro_contacts (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  email            text        NOT NULL CHECK (email = lower(email)),
  album_id         uuid        REFERENCES public.albums(id) ON DELETE SET NULL,
  album_title      text        NOT NULL,
  lang             text        NOT NULL DEFAULT 'fr',
  first_request_at timestamptz NOT NULL DEFAULT now(),
  last_request_at  timestamptz NOT NULL DEFAULT now(),
  request_count    int         NOT NULL DEFAULT 1,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email, album_id)
);
CREATE INDEX IF NOT EXISTS pro_contacts_last_request_idx ON public.pro_contacts (last_request_at DESC);
CREATE INDEX IF NOT EXISTS pro_contacts_album_idx        ON public.pro_contacts (album_id);

-- Closed RLS (same convention as v1.1): enabled, no policy, privileges revoked, service role only.
ALTER TABLE public.pro_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pro_contacts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pro_contacts TO service_role;

-- Atomic upsert (supabase-js cannot increment on conflict).
CREATE OR REPLACE FUNCTION public.upsert_pro_contact(p_email text, p_album_id uuid, p_album_title text, p_lang text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  INSERT INTO public.pro_contacts AS c (email, album_id, album_title, lang)
  VALUES (lower(p_email), p_album_id, p_album_title, CASE WHEN p_lang = 'en' THEN 'en' ELSE 'fr' END)
  ON CONFLICT (email, album_id) DO UPDATE
    SET last_request_at = now(),
        request_count   = c.request_count + 1,
        album_title     = EXCLUDED.album_title,
        lang            = EXCLUDED.lang,
        updated_at      = now();
$$;
REVOKE ALL ON FUNCTION public.upsert_pro_contact(text, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_pro_contact(text, uuid, text, text) TO service_role;

-- One-time idempotent backfill from the download_requests still present (private albums only,
-- resolved through the photos since download_requests.album_id is NULL for mixed requests).
INSERT INTO public.pro_contacts (email, album_id, album_title, lang, first_request_at, last_request_at, request_count)
SELECT lower(dr.email), a.id, a.title,
       (array_agg(dr.lang ORDER BY dr.created_at DESC))[1],
       min(dr.created_at), max(dr.created_at), count(DISTINCT dr.id)
  FROM public.download_requests dr
  CROSS JOIN LATERAL (
    SELECT DISTINCT ap.album_id
      FROM jsonb_array_elements(dr.photos) p
      JOIN public.album_photos ap ON ap.id = (p->>'photo_id')::uuid
     WHERE p->>'source' = 'album_photos'
  ) x
  JOIN public.albums a ON a.id = x.album_id AND a.is_public = false
 WHERE dr.email_status <> 'failed'
 GROUP BY lower(dr.email), a.id, a.title
ON CONFLICT (email, album_id) DO NOTHING;

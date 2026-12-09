-- ============================================================================
-- RouteLedger / ADAMA HEAVY TRUCK DRIVERS EDIR
-- Supabase PostgreSQL Schema, RLS Lockdown & Role-Scoped Portal RPCs
--
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Sync secret configuration (server-side hashed office sync key)
CREATE TABLE IF NOT EXISTS public.ada_sync_config (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  sync_key_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Core domain tables (lossless JSONB + indexed relational columns)
CREATE TABLE IF NOT EXISTS public.ada_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ada_members (
  id TEXT PRIMARY KEY,
  member_id TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'Member',
  status TEXT NOT NULL DEFAULT 'Active',
  deleted_at TEXT,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ada_members_code ON public.ada_members (UPPER(member_id));
CREATE INDEX IF NOT EXISTS idx_ada_members_role ON public.ada_members (role);

CREATE TABLE IF NOT EXISTS public.ada_payments (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  status TEXT NOT NULL,
  date TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ada_payments_member ON public.ada_payments (member_id);

CREATE TABLE IF NOT EXISTS public.ada_penalties (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  status TEXT NOT NULL,
  date TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ada_penalties_member ON public.ada_penalties (member_id);

CREATE TABLE IF NOT EXISTS public.ada_expenses (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ada_trips (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  status TEXT NOT NULL,
  dispatch_date TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ada_trips_member ON public.ada_trips (member_id);

CREATE TABLE IF NOT EXISTS public.ada_mutual_aid (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  status TEXT NOT NULL,
  date TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ada_mutual_aid_member ON public.ada_mutual_aid (member_id);

CREATE TABLE IF NOT EXISTS public.ada_incidents (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  status TEXT NOT NULL,
  date TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ada_incidents_member ON public.ada_incidents (member_id);

-- 3. Member portal login credentials (default password = '0000', bcrypt hashed)
CREATE TABLE IF NOT EXISTS public.ada_member_credentials (
  member_pk TEXT PRIMARY KEY REFERENCES public.ada_members(id) ON DELETE CASCADE,
  member_code TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Ephemeral portal sessions (stored in client memory only)
CREATE TABLE IF NOT EXISTS public.ada_portal_sessions (
  token TEXT PRIMARY KEY,
  member_pk TEXT NOT NULL REFERENCES public.ada_members(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ada_portal_sessions_exp ON public.ada_portal_sessions (expires_at);

-- 5. Enable Row Level Security on ALL tables (blocks raw anon REST table queries)
ALTER TABLE public.ada_sync_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_penalties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_mutual_aid ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_member_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ada_portal_sessions ENABLE ROW LEVEL SECURITY;

-- 6. Internal helper: check whether a member role has full office access
CREATE OR REPLACE FUNCTION public._ada_is_full_access_role(
  p_role TEXT,
  p_settings JSONB
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_roles JSONB;
  v_role TEXT := LOWER(TRIM(COALESCE(p_role, 'Member')));
BEGIN
  IF v_role = '' OR v_role = 'member' THEN
    RETURN FALSE;
  END IF;

  -- Automatically grant full access to any chairperson, chairman, manager, treasurer, or office role
  IF v_role LIKE '%chair%' OR v_role LIKE '%manag%' OR v_role LIKE '%treasur%' OR 
     v_role LIKE '%account%' OR v_role LIKE '%secretar%' OR v_role LIKE '%committ%' OR 
     v_role LIKE '%admin%' OR v_role LIKE '%direct%' OR v_role LIKE '%execut%' OR v_role LIKE '%vice%' THEN
    RETURN TRUE;
  END IF;

  v_roles := p_settings->'portalFullAccessRoles';
  IF v_roles IS NOT NULL AND jsonb_typeof(v_roles) = 'array' THEN
    RETURN EXISTS (
      SELECT 1
      FROM jsonb_array_elements_text(v_roles) AS r(val)
      WHERE LOWER(TRIM(r.val)) = v_role
    );
  END IF;

  -- Default rule: any non-member role has full access
  RETURN TRUE;
END;
$$;

-- 7. Internal helper: sanitize settings JSON before returning to portal users
CREATE OR REPLACE FUNCTION public._ada_public_settings(p_settings JSONB)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(p_settings, '{}'::jsonb)
    - 'loginPassword'
    - 'loginUsername'
    - 'supabaseSyncKey'
    - 'supabaseAnonKey'
    - 'supabaseUrl';
$$;

-- 7B. Internal helpers: field-level conflict-free JSONB merging for multi-device sync
CREATE OR REPLACE FUNCTION public._ada_is_empty_jsonb(p_val JSONB)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_val IS NULL
      OR jsonb_typeof(p_val) = 'null'
      OR (jsonb_typeof(p_val) = 'string' AND BTRIM(p_val #>> '{}') = '')
      OR (jsonb_typeof(p_val) = 'array' AND jsonb_array_length(p_val) = 0);
$$;

CREATE OR REPLACE FUNCTION public._ada_status_priority(p_status TEXT)
RETURNS INT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE COALESCE(p_status, '')
    WHEN 'Approved' THEN 2
    WHEN 'Rejected' THEN 2
    WHEN 'Paid' THEN 2
    WHEN 'Completed' THEN 2
    WHEN 'Cancelled' THEN 2
    WHEN 'Settled' THEN 2
    WHEN 'Pending' THEN 1
    WHEN 'Unpaid' THEN 1
    WHEN 'Dispatched' THEN 1
    WHEN 'Open' THEN 1
    ELSE 0
  END;
$$;

CREATE OR REPLACE FUNCTION public._ada_merge_spouse(
  p_existing JSONB,
  p_incoming JSONB,
  p_prefer_incoming BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_primary JSONB;
  v_secondary JSONB;
  v_out JSONB := '{}'::jsonb;
  v_key TEXT;
  v_pval JSONB;
  v_sval JSONB;
BEGIN
  IF p_existing IS NULL OR jsonb_typeof(p_existing) <> 'object' THEN
    RETURN p_incoming;
  END IF;
  IF p_incoming IS NULL OR jsonb_typeof(p_incoming) <> 'object' THEN
    RETURN p_existing;
  END IF;

  IF p_prefer_incoming THEN
    v_primary := p_incoming;
    v_secondary := p_existing;
  ELSE
    v_primary := p_existing;
    v_secondary := p_incoming;
  END IF;

  FOREACH v_key IN ARRAY ARRAY[
    'name', 'age', 'occupation', 'phone',
    'photoDataUrl', 'faydaFrontDataUrl', 'faydaBackDataUrl'
  ]
  LOOP
    v_pval := v_primary->v_key;
    v_sval := v_secondary->v_key;
    IF NOT public._ada_is_empty_jsonb(v_pval) THEN
      v_out := jsonb_set(v_out, ARRAY[v_key], v_pval, TRUE);
    ELSIF v_sval IS NOT NULL AND jsonb_typeof(v_sval) <> 'null' THEN
      v_out := jsonb_set(v_out, ARRAY[v_key], v_sval, TRUE);
    ELSIF v_pval IS NOT NULL AND jsonb_typeof(v_pval) <> 'null' THEN
      v_out := jsonb_set(v_out, ARRAY[v_key], v_pval, TRUE);
    END IF;
  END LOOP;

  RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION public._ada_merge_children(
  p_existing JSONB,
  p_incoming JSONB,
  p_prefer_incoming BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_map JSONB := '{}'::jsonb;
  v_order TEXT[] := ARRAY[]::TEXT[];
  v_extras JSONB := '[]'::jsonb;
  v_child JSONB;
  v_cid TEXT;
  v_prev JSONB;
  v_primary JSONB;
  v_secondary JSONB;
  v_merged JSONB;
  v_key TEXT;
  v_pval JSONB;
  v_sval JSONB;
  v_out JSONB := '[]'::jsonb;
BEGIN
  IF p_existing IS NULL OR jsonb_typeof(p_existing) <> 'array' OR jsonb_array_length(p_existing) = 0 THEN
    RETURN COALESCE(p_incoming, '[]'::jsonb);
  END IF;
  IF p_incoming IS NULL OR jsonb_typeof(p_incoming) <> 'array' OR jsonb_array_length(p_incoming) = 0 THEN
    RETURN p_existing;
  END IF;

  FOR v_child IN SELECT elem FROM jsonb_array_elements(p_existing) AS elem LOOP
    v_cid := NULLIF(v_child->>'id', '');
    IF v_cid IS NULL THEN
      v_extras := v_extras || jsonb_build_array(v_child);
    ELSE
      IF NOT (v_map ? v_cid) THEN
        v_order := array_append(v_order, v_cid);
      END IF;
      v_map := jsonb_set(v_map, ARRAY[v_cid], v_child, TRUE);
    END IF;
  END LOOP;

  FOR v_child IN SELECT elem FROM jsonb_array_elements(p_incoming) AS elem LOOP
    v_cid := NULLIF(v_child->>'id', '');
    IF v_cid IS NULL THEN
      v_extras := v_extras || jsonb_build_array(v_child);
      CONTINUE;
    END IF;

    IF NOT (v_map ? v_cid) THEN
      v_order := array_append(v_order, v_cid);
      v_map := jsonb_set(v_map, ARRAY[v_cid], v_child, TRUE);
    ELSE
      v_prev := v_map->v_cid;
      IF p_prefer_incoming THEN
        v_primary := v_child;
        v_secondary := v_prev;
      ELSE
        v_primary := v_prev;
        v_secondary := v_child;
      END IF;

      v_merged := jsonb_build_object('id', v_cid);
      FOREACH v_key IN ARRAY ARRAY[
        'name', 'gender', 'dateOfBirth', 'age', 'occupationOrGrade',
        'photoDataUrl', 'faydaFrontDataUrl', 'faydaBackDataUrl'
      ]
      LOOP
        v_pval := v_primary->v_key;
        v_sval := v_secondary->v_key;
        IF NOT public._ada_is_empty_jsonb(v_pval) THEN
          v_merged := jsonb_set(v_merged, ARRAY[v_key], v_pval, TRUE);
        ELSIF v_sval IS NOT NULL AND jsonb_typeof(v_sval) <> 'null' THEN
          v_merged := jsonb_set(v_merged, ARRAY[v_key], v_sval, TRUE);
        ELSIF v_pval IS NOT NULL AND jsonb_typeof(v_pval) <> 'null' THEN
          v_merged := jsonb_set(v_merged, ARRAY[v_key], v_pval, TRUE);
        END IF;
      END LOOP;
      v_map := jsonb_set(v_map, ARRAY[v_cid], v_merged, TRUE);
    END IF;
  END LOOP;

  FOREACH v_cid IN ARRAY v_order LOOP
    v_out := v_out || jsonb_build_array(v_map->v_cid);
  END LOOP;

  IF jsonb_array_length(v_extras) > 0 THEN
    v_out := v_out || v_extras;
  END IF;

  RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION public._ada_smart_merge_jsonb(
  p_existing JSONB,
  p_incoming JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_ex JSONB := p_existing;
  v_in JSONB := p_incoming;
  v_ex_ts JSONB;
  v_in_ts JSONB;
  v_merged_ts JSONB;
  v_result JSONB;
  v_key TEXT;
  v_ex_has BOOLEAN;
  v_in_has BOOLEAN;
  v_ex_val JSONB;
  v_in_val JSONB;
  v_ex_t TEXT;
  v_in_t TEXT;
  v_chosen_t TEXT;
  v_take_incoming BOOLEAN;
  v_ex_upd TEXT;
  v_in_upd TEXT;
  v_final_upd TEXT;
BEGIN
  IF v_ex IS NULL OR jsonb_typeof(v_ex) <> 'object' THEN
    RETURN v_in;
  END IF;
  IF v_in IS NULL OR jsonb_typeof(v_in) <> 'object' THEN
    RETURN v_ex;
  END IF;

  v_ex_ts := CASE WHEN jsonb_typeof(v_ex->'fieldTimestamps') = 'object' THEN v_ex->'fieldTimestamps' ELSE '{}'::jsonb END;
  v_in_ts := CASE WHEN jsonb_typeof(v_in->'fieldTimestamps') = 'object' THEN v_in->'fieldTimestamps' ELSE '{}'::jsonb END;
  v_result := v_ex;
  v_merged_ts := v_ex_ts;

  FOR v_key IN
    SELECT DISTINCT k FROM (
      SELECT jsonb_object_keys(v_ex) AS k
      UNION ALL
      SELECT jsonb_object_keys(v_in) AS k
      UNION ALL
      SELECT jsonb_object_keys(v_ex_ts) AS k
      UNION ALL
      SELECT jsonb_object_keys(v_in_ts) AS k
    ) keys_union
    WHERE k NOT IN ('updatedAt', 'fieldTimestamps')
  LOOP
    v_ex_has := v_ex ? v_key;
    v_in_has := v_in ? v_key;
    v_ex_val := CASE WHEN v_ex_has THEN v_ex->v_key ELSE NULL END;
    v_in_val := CASE WHEN v_in_has THEN v_in->v_key ELSE NULL END;
    v_ex_t := NULLIF(v_ex_ts->>v_key, '');
    v_in_t := NULLIF(v_in_ts->>v_key, '');

    IF (v_ex_val IS NOT DISTINCT FROM v_in_val)
       OR (public._ada_is_empty_jsonb(v_ex_val) AND public._ada_is_empty_jsonb(v_in_val)) THEN
      IF v_in_t IS NOT NULL AND (v_ex_t IS NULL OR v_in_t > v_ex_t) THEN
        v_merged_ts := jsonb_set(v_merged_ts, ARRAY[v_key], to_jsonb(v_in_t), TRUE);
      END IF;
      CONTINUE;
    END IF;

    IF v_ex_t IS NOT NULL AND v_in_t IS NOT NULL THEN
      v_take_incoming := (v_in_t >= v_ex_t);
    ELSIF v_in_t IS NOT NULL AND v_ex_t IS NULL THEN
      IF v_key = 'bloodType'
         AND v_in_val = '"O+"'::jsonb
         AND NOT public._ada_is_empty_jsonb(v_ex_val)
         AND v_ex_val <> '"O+"'::jsonb
         AND v_in_t <= COALESCE(NULLIF(v_in->>'createdAt', ''), v_in_t) THEN
        v_take_incoming := FALSE;
      ELSE
        v_take_incoming := TRUE;
      END IF;
    ELSIF v_ex_t IS NOT NULL AND v_in_t IS NULL THEN
      IF (v_in->'fieldTimestamps' IS NULL)
         AND public._ada_is_empty_jsonb(v_ex_val)
         AND NOT public._ada_is_empty_jsonb(v_in_val) THEN
        v_take_incoming := TRUE;
      ELSE
        v_take_incoming := FALSE;
      END IF;
    ELSE
      IF public._ada_is_empty_jsonb(v_in_val) AND NOT public._ada_is_empty_jsonb(v_ex_val) THEN
        v_take_incoming := FALSE;
      ELSIF NOT public._ada_is_empty_jsonb(v_in_val) AND public._ada_is_empty_jsonb(v_ex_val) THEN
        v_take_incoming := TRUE;
      ELSIF v_key = 'bloodType' AND v_in_val = '"O+"'::jsonb AND v_ex_val <> '"O+"'::jsonb THEN
        v_take_incoming := FALSE;
      ELSIF v_key = 'status' AND public._ada_status_priority(v_ex->>'status') <> public._ada_status_priority(v_in->>'status') THEN
        v_take_incoming := public._ada_status_priority(v_in->>'status') > public._ada_status_priority(v_ex->>'status');
      ELSE
        v_take_incoming := TRUE;
      END IF;
    END IF;

    IF v_key = 'spouse' AND jsonb_typeof(v_ex_val) = 'object' AND jsonb_typeof(v_in_val) = 'object' THEN
      v_result := jsonb_set(v_result, ARRAY['spouse'], public._ada_merge_spouse(v_ex_val, v_in_val, v_take_incoming), TRUE);
    ELSIF v_key = 'children' AND jsonb_typeof(v_ex_val) = 'array' AND jsonb_typeof(v_in_val) = 'array' THEN
      v_result := jsonb_set(v_result, ARRAY['children'], public._ada_merge_children(v_ex_val, v_in_val, v_take_incoming), TRUE);
    ELSIF v_take_incoming THEN
      IF v_in_has AND v_in_val IS NOT NULL AND jsonb_typeof(v_in_val) <> 'null' THEN
        v_result := jsonb_set(v_result, ARRAY[v_key], v_in_val, TRUE);
      ELSE
        v_result := v_result - v_key;
      END IF;
    ELSE
      IF v_ex_has AND v_ex_val IS NOT NULL AND jsonb_typeof(v_ex_val) <> 'null' THEN
        v_result := jsonb_set(v_result, ARRAY[v_key], v_ex_val, TRUE);
      ELSE
        v_result := v_result - v_key;
      END IF;
    END IF;

    v_chosen_t := CASE WHEN v_take_incoming THEN v_in_t ELSE v_ex_t END;
    IF v_chosen_t IS NOT NULL THEN
      v_merged_ts := jsonb_set(v_merged_ts, ARRAY[v_key], to_jsonb(v_chosen_t), TRUE);
    END IF;
  END LOOP;

  v_ex_upd := NULLIF(v_ex->>'updatedAt', '');
  v_in_upd := NULLIF(v_in->>'updatedAt', '');
  v_final_upd := CASE
    WHEN v_ex_upd IS NOT NULL AND v_in_upd IS NOT NULL THEN
      CASE WHEN v_ex_upd > v_in_upd THEN v_ex_upd ELSE v_in_upd END
    ELSE COALESCE(v_in_upd, v_ex_upd)
  END;

  IF v_final_upd IS NOT NULL THEN
    v_result := jsonb_set(v_result, ARRAY['updatedAt'], to_jsonb(v_final_upd), TRUE);
  END IF;

  IF v_merged_ts <> '{}'::jsonb THEN
    v_result := jsonb_set(v_result, ARRAY['fieldTimestamps'], v_merged_ts, TRUE);
  END IF;

  RETURN v_result;
END;
$$;

-- 8. Public branding for login screen (returns association name, logo, language, holiday theme)
CREATE OR REPLACE FUNCTION public.portal_public_branding()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_settings JSONB;
BEGIN
  SELECT data INTO v_settings FROM public.ada_settings WHERE id = 'primary';
  RETURN jsonb_build_object(
    'associationName', COALESCE(v_settings->>'associationName', 'ADAMA HEAVY TRUCK DRIVERS EDIR'),
    'logoDataUrl', v_settings->'logoDataUrl',
    'language', COALESCE(v_settings->>'language', 'en'),
    'holidayTheme', COALESCE(NULLIF(v_settings->>'holidayTheme', ''), 'none')
  );
END;
$$;

-- 9. Portal Sign-In (Member ID + Password; default password is '0000')
CREATE OR REPLACE FUNCTION public.portal_login(
  p_member_id TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_clean_code TEXT := UPPER(TRIM(COALESCE(p_member_id, '')));
  v_member public.ada_members%ROWTYPE;
  v_cred public.ada_member_credentials%ROWTYPE;
  v_settings JSONB;
  v_is_full BOOLEAN;
  v_token TEXT;
BEGIN
  IF v_clean_code = '' OR COALESCE(p_password, '') = '' THEN
    RAISE EXCEPTION 'Member ID and password are required';
  END IF;

  SELECT * INTO v_member
  FROM public.ada_members
  WHERE UPPER(TRIM(member_id)) = v_clean_code
     OR UPPER(REGEXP_REPLACE(member_id, '[^A-Z0-9]', '', 'g')) = REGEXP_REPLACE(v_clean_code, '[^A-Z0-9]', '', 'g')
     OR (v_clean_code ~ '^[0-9]{1,6}$' AND UPPER(TRIM(member_id)) = 'ADA-' || LPAD(v_clean_code, 4, '0'))
  ORDER BY
    CASE WHEN UPPER(TRIM(member_id)) = v_clean_code THEN 0 ELSE 1 END
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid Member ID or password';
  END IF;

  IF v_member.deleted_at IS NOT NULL OR v_member.status <> 'Active' THEN
    RAISE EXCEPTION 'This member account is inactive or archived';
  END IF;

  -- Ensure default '0000' credential exists if member was synced before credentials row
  SELECT * INTO v_cred
  FROM public.ada_member_credentials
  WHERE member_pk = v_member.id;

  IF NOT FOUND THEN
    INSERT INTO public.ada_member_credentials (member_pk, member_code, password_hash, must_change_password)
    VALUES (v_member.id, v_member.member_id, crypt('0000', gen_salt('bf')), TRUE)
    ON CONFLICT (member_pk) DO NOTHING;

    SELECT * INTO v_cred
    FROM public.ada_member_credentials
    WHERE member_pk = v_member.id;
  END IF;

  IF crypt(p_password, v_cred.password_hash) <> v_cred.password_hash THEN
    RAISE EXCEPTION 'Invalid Member ID or password';
  END IF;

  SELECT data INTO v_settings FROM public.ada_settings WHERE id = 'primary';
  v_is_full := public._ada_is_full_access_role(v_member.role, v_settings);

  -- Clean expired sessions opportunistically
  DELETE FROM public.ada_portal_sessions WHERE expires_at <= NOW();

  v_token := encode(gen_random_bytes(32), 'hex');
  INSERT INTO public.ada_portal_sessions (token, member_pk, expires_at)
  VALUES (v_token, v_member.id, NOW() + INTERVAL '7 days');

  RETURN jsonb_build_object(
    'token', v_token,
    'mustChangePassword', v_cred.must_change_password,
    'memberPk', v_member.id,
    'memberId', v_member.member_id,
    'fullName', COALESCE(v_member.data->>'fullName', v_member.member_id),
    'role', v_member.role,
    'isFullAccess', v_is_full
  );
END;
$$;

-- 10. Change own password once signed in
CREATE OR REPLACE FUNCTION public.portal_change_password(
  p_token TEXT,
  p_current_password TEXT,
  p_new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_session public.ada_portal_sessions%ROWTYPE;
  v_cred public.ada_member_credentials%ROWTYPE;
BEGIN
  SELECT * INTO v_session
  FROM public.ada_portal_sessions
  WHERE token = p_token AND expires_at > NOW();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session expired. Please sign in again.';
  END IF;

  IF LENGTH(COALESCE(p_new_password, '')) < 4 THEN
    RAISE EXCEPTION 'New password must be at least 4 characters.';
  END IF;

  IF p_new_password = '0000' THEN
    RAISE EXCEPTION 'Please choose a new password different from 0000.';
  END IF;

  SELECT * INTO v_cred
  FROM public.ada_member_credentials
  WHERE member_pk = v_session.member_pk;

  IF NOT FOUND OR crypt(COALESCE(p_current_password, ''), v_cred.password_hash) <> v_cred.password_hash THEN
    RAISE EXCEPTION 'Current password is incorrect.';
  END IF;

  UPDATE public.ada_member_credentials
  SET
    password_hash = crypt(p_new_password, gen_salt('bf')),
    must_change_password = FALSE,
    updated_at = NOW()
  WHERE member_pk = v_session.member_pk;

  RETURN jsonb_build_object('success', TRUE, 'mustChangePassword', FALSE);
END;
$$;

-- 11. Sign out
CREATE OR REPLACE FUNCTION public.portal_logout(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  DELETE FROM public.ada_portal_sessions WHERE token = p_token;
  RETURN jsonb_build_object('success', TRUE);
END;
$$;

-- 12. Fetch role-scoped workspace data
--     Regular 'Member' -> ONLY their own profile, payments, penalties, trips, mutualAid, incidents
--     Office Role      -> ALL association data (full office view)
CREATE OR REPLACE FUNCTION public.portal_get_workspace(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
SET statement_timeout = '120s'
AS $$
DECLARE
  v_session public.ada_portal_sessions%ROWTYPE;
  v_member public.ada_members%ROWTYPE;
  v_cred public.ada_member_credentials%ROWTYPE;
  v_settings JSONB;
  v_is_full BOOLEAN;
BEGIN
  SELECT * INTO v_session
  FROM public.ada_portal_sessions
  WHERE token = p_token AND expires_at > NOW();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized or expired session';
  END IF;

  SELECT * INTO v_member FROM public.ada_members WHERE id = v_session.member_pk;
  IF NOT FOUND OR v_member.deleted_at IS NOT NULL OR v_member.status <> 'Active' THEN
    DELETE FROM public.ada_portal_sessions WHERE token = p_token;
    RAISE EXCEPTION 'Member account is no longer active';
  END IF;

  SELECT * INTO v_cred FROM public.ada_member_credentials WHERE member_pk = v_member.id;
  SELECT data INTO v_settings FROM public.ada_settings WHERE id = 'primary';
  v_is_full := public._ada_is_full_access_role(v_member.role, v_settings);

  IF v_is_full THEN
    RETURN jsonb_build_object(
      'isFullAccess', TRUE,
      'mustChangePassword', COALESCE(v_cred.must_change_password, TRUE),
      'currentMember', v_member.data,
      'settings', public._ada_public_settings(v_settings),
      'members', COALESCE((SELECT jsonb_agg(data ORDER BY member_id) FROM public.ada_members), '[]'::jsonb),
      'payments', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_payments), '[]'::jsonb),
      'penalties', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_penalties), '[]'::jsonb),
      'expenses', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_expenses), '[]'::jsonb),
      'trips', COALESCE((SELECT jsonb_agg(data ORDER BY dispatch_date DESC) FROM public.ada_trips), '[]'::jsonb),
      'mutualAid', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_mutual_aid), '[]'::jsonb),
      'incidents', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_incidents), '[]'::jsonb)
    );
  ELSE
    RETURN jsonb_build_object(
      'isFullAccess', FALSE,
      'mustChangePassword', COALESCE(v_cred.must_change_password, TRUE),
      'currentMember', v_member.data,
      'settings', public._ada_public_settings(v_settings),
      'members', jsonb_build_array(v_member.data),
      'payments', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_payments WHERE member_id = v_member.id), '[]'::jsonb),
      'penalties', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_penalties WHERE member_id = v_member.id), '[]'::jsonb),
      'expenses', '[]'::jsonb,
      'trips', COALESCE((SELECT jsonb_agg(data ORDER BY dispatch_date DESC) FROM public.ada_trips WHERE member_id = v_member.id), '[]'::jsonb),
      'mutualAid', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_mutual_aid WHERE member_id = v_member.id), '[]'::jsonb),
      'incidents', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_incidents WHERE member_id = v_member.id), '[]'::jsonb)
    );
  END IF;
END;
$$;

-- 13. Office-role mutation RPC from the Cloudflare portal
CREATE OR REPLACE FUNCTION public.portal_admin_mutate(
  p_token TEXT,
  p_entity TEXT,
  p_record JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_session public.ada_portal_sessions%ROWTYPE;
  v_member public.ada_members%ROWTYPE;
  v_settings JSONB;
  v_id TEXT := p_record->>'id';
  v_existing JSONB;
  v_merged JSONB;
  v_code TEXT;
  v_max_num INT;
  v_candidate TEXT;
BEGIN
  SELECT * INTO v_session
  FROM public.ada_portal_sessions
  WHERE token = p_token AND expires_at > NOW();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized or expired session';
  END IF;

  SELECT * INTO v_member FROM public.ada_members WHERE id = v_session.member_pk;
  SELECT data INTO v_settings FROM public.ada_settings WHERE id = 'primary';

  IF NOT FOUND OR v_member.deleted_at IS NOT NULL OR v_member.status <> 'Active' OR NOT public._ada_is_full_access_role(v_member.role, v_settings) THEN
    RAISE EXCEPTION 'Forbidden: Office role required';
  END IF;

  IF p_entity = 'members' THEN
    SELECT data INTO v_existing FROM public.ada_members WHERE id = v_id FOR UPDATE;
    v_merged := CASE WHEN v_existing IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing, p_record) ELSE p_record END;
    v_code := UPPER(TRIM(COALESCE(v_merged->>'memberId', '')));

    IF EXISTS (SELECT 1 FROM public.ada_members WHERE UPPER(TRIM(member_id)) = v_code AND id <> v_id) THEN
      SELECT COALESCE(MAX((REGEXP_MATCH(UPPER(TRIM(member_id)), '^ADA-([0-9]+)$'))[1]::INT), 0)
      INTO v_max_num
      FROM public.ada_members
      WHERE UPPER(TRIM(member_id)) ~ '^ADA-[0-9]+$';

      LOOP
        v_max_num := v_max_num + 1;
        v_candidate := 'ADA-' || LPAD(v_max_num::TEXT, 4, '0');
        EXIT WHEN NOT EXISTS (
          SELECT 1 FROM public.ada_members WHERE UPPER(TRIM(member_id)) = v_candidate AND id <> v_id
        );
      END LOOP;
      v_code := v_candidate;
      v_merged := jsonb_set(v_merged, '{memberId}', to_jsonb(v_code), TRUE);
    END IF;

    INSERT INTO public.ada_members (id, member_id, role, status, deleted_at, data, updated_at)
    VALUES (
      v_id,
      v_code,
      COALESCE(v_merged->>'role', 'Member'),
      COALESCE(v_merged->>'status', 'Active'),
      v_merged->>'deletedAt',
      v_merged,
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      member_id = EXCLUDED.member_id,
      role = EXCLUDED.role,
      status = EXCLUDED.status,
      deleted_at = EXCLUDED.deleted_at,
      data = EXCLUDED.data,
      updated_at = NOW();

    DELETE FROM public.ada_member_credentials c
    WHERE UPPER(TRIM(c.member_code)) = v_code
      AND c.member_pk <> v_id
      AND NOT EXISTS (
        SELECT 1 FROM public.ada_members m
        WHERE m.id = c.member_pk AND UPPER(TRIM(m.member_id)) = v_code
      );

    INSERT INTO public.ada_member_credentials (member_pk, member_code, password_hash, must_change_password)
    VALUES (v_id, v_code, crypt('0000', gen_salt('bf')), TRUE)
    ON CONFLICT (member_pk) DO UPDATE SET
      member_code = EXCLUDED.member_code;

  ELSIF p_entity = 'payments' THEN
    SELECT data INTO v_existing FROM public.ada_payments WHERE id = v_id FOR UPDATE;
    v_merged := CASE WHEN v_existing IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing, p_record) ELSE p_record END;
    INSERT INTO public.ada_payments (id, member_id, status, date, data, updated_at)
    VALUES (v_id, COALESCE(v_merged->>'memberId', ''), COALESCE(v_merged->>'status', 'Pending'), COALESCE(v_merged->>'date', ''), v_merged, NOW())
    ON CONFLICT (id) DO UPDATE SET
      member_id = EXCLUDED.member_id, status = EXCLUDED.status, date = EXCLUDED.date, data = EXCLUDED.data, updated_at = NOW();

  ELSIF p_entity = 'penalties' THEN
    SELECT data INTO v_existing FROM public.ada_penalties WHERE id = v_id FOR UPDATE;
    v_merged := CASE WHEN v_existing IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing, p_record) ELSE p_record END;
    INSERT INTO public.ada_penalties (id, member_id, status, date, data, updated_at)
    VALUES (v_id, COALESCE(v_merged->>'memberId', ''), COALESCE(v_merged->>'status', 'Unpaid'), COALESCE(v_merged->>'date', ''), v_merged, NOW())
    ON CONFLICT (id) DO UPDATE SET
      member_id = EXCLUDED.member_id, status = EXCLUDED.status, date = EXCLUDED.date, data = EXCLUDED.data, updated_at = NOW();

  ELSIF p_entity = 'expenses' THEN
    SELECT data INTO v_existing FROM public.ada_expenses WHERE id = v_id FOR UPDATE;
    v_merged := CASE WHEN v_existing IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing, p_record) ELSE p_record END;
    INSERT INTO public.ada_expenses (id, date, data, updated_at)
    VALUES (v_id, COALESCE(v_merged->>'date', ''), v_merged, NOW())
    ON CONFLICT (id) DO UPDATE SET
      date = EXCLUDED.date, data = EXCLUDED.data, updated_at = NOW();

  ELSIF p_entity = 'trips' THEN
    SELECT data INTO v_existing FROM public.ada_trips WHERE id = v_id FOR UPDATE;
    v_merged := CASE WHEN v_existing IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing, p_record) ELSE p_record END;
    INSERT INTO public.ada_trips (id, member_id, status, dispatch_date, data, updated_at)
    VALUES (v_id, COALESCE(v_merged->>'memberId', ''), COALESCE(v_merged->>'status', 'Dispatched'), COALESCE(v_merged->>'dispatchDate', ''), v_merged, NOW())
    ON CONFLICT (id) DO UPDATE SET
      member_id = EXCLUDED.member_id, status = EXCLUDED.status, dispatch_date = EXCLUDED.dispatch_date, data = EXCLUDED.data, updated_at = NOW();

  ELSIF p_entity = 'mutualAid' THEN
    SELECT data INTO v_existing FROM public.ada_mutual_aid WHERE id = v_id FOR UPDATE;
    v_merged := CASE WHEN v_existing IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing, p_record) ELSE p_record END;
    INSERT INTO public.ada_mutual_aid (id, member_id, status, date, data, updated_at)
    VALUES (v_id, COALESCE(v_merged->>'memberId', ''), COALESCE(v_merged->>'status', 'Pending'), COALESCE(v_merged->>'date', ''), v_merged, NOW())
    ON CONFLICT (id) DO UPDATE SET
      member_id = EXCLUDED.member_id, status = EXCLUDED.status, date = EXCLUDED.date, data = EXCLUDED.data, updated_at = NOW();

  ELSIF p_entity = 'incidents' THEN
    SELECT data INTO v_existing FROM public.ada_incidents WHERE id = v_id FOR UPDATE;
    v_merged := CASE WHEN v_existing IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing, p_record) ELSE p_record END;
    INSERT INTO public.ada_incidents (id, member_id, status, date, data, updated_at)
    VALUES (v_id, COALESCE(v_merged->>'memberId', ''), COALESCE(v_merged->>'status', 'Open'), COALESCE(v_merged->>'date', ''), v_merged, NOW())
    ON CONFLICT (id) DO UPDATE SET
      member_id = EXCLUDED.member_id, status = EXCLUDED.status, date = EXCLUDED.date, data = EXCLUDED.data, updated_at = NOW();

  ELSIF p_entity = 'settings' THEN
    SELECT data INTO v_existing FROM public.ada_settings WHERE id = 'primary' FOR UPDATE;
    v_merged := CASE
      WHEN v_existing IS NOT NULL THEN public._ada_smart_merge_jsonb(public._ada_public_settings(v_existing), public._ada_public_settings(p_record))
      ELSE public._ada_public_settings(p_record)
    END;
    INSERT INTO public.ada_settings (id, data, updated_at)
    VALUES ('primary', v_merged, NOW())
    ON CONFLICT (id) DO UPDATE SET
      data = EXCLUDED.data, updated_at = NOW();
  ELSE
    RAISE EXCEPTION 'Unknown entity: %', p_entity;
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'id', v_id);
END;
$$;

-- 14. Office-role reset a member's portal password back to '0000'
CREATE OR REPLACE FUNCTION public.portal_admin_reset_member_password(
  p_token TEXT,
  p_target_member_pk TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_session public.ada_portal_sessions%ROWTYPE;
  v_caller public.ada_members%ROWTYPE;
  v_target public.ada_members%ROWTYPE;
  v_settings JSONB;
BEGIN
  SELECT * INTO v_session
  FROM public.ada_portal_sessions
  WHERE token = p_token AND expires_at > NOW();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized or expired session';
  END IF;

  SELECT * INTO v_caller FROM public.ada_members WHERE id = v_session.member_pk;
  SELECT data INTO v_settings FROM public.ada_settings WHERE id = 'primary';

  IF NOT FOUND OR NOT public._ada_is_full_access_role(v_caller.role, v_settings) THEN
    RAISE EXCEPTION 'Forbidden: Office role required';
  END IF;

  SELECT * INTO v_target FROM public.ada_members WHERE id = p_target_member_pk;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found';
  END IF;

  INSERT INTO public.ada_member_credentials (member_pk, member_code, password_hash, must_change_password, updated_at)
  VALUES (v_target.id, v_target.member_id, crypt('0000', gen_salt('bf')), TRUE, NOW())
  ON CONFLICT (member_pk) DO UPDATE SET
    password_hash = crypt('0000', gen_salt('bf')),
    must_change_password = TRUE,
    updated_at = NOW();

  RETURN jsonb_build_object('success', TRUE);
END;
$$;

-- 15. Offline Desktop App -> Supabase Sync Push (verifies office sync key)
--     Performs non-destructive field-level smart merging and safe ADA-XXXX collision reassignment
--     so concurrent uploads from multiple devices NEVER delete or overwrite each other's changes.
CREATE OR REPLACE FUNCTION public.office_sync_push(
  p_sync_key TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
SET statement_timeout = '120s'
AS $$
DECLARE
  v_cfg public.ada_sync_config%ROWTYPE;
  v_count INT := 0;
  v_default_pwd_hash TEXT;
  v_elem JSONB;
  v_id TEXT;
  v_existing_data JSONB;
  v_merged_data JSONB;
  v_code TEXT;
  v_candidate TEXT;
  v_max_num INT := 0;
BEGIN
  IF LENGTH(TRIM(COALESCE(p_sync_key, ''))) < 6 THEN
    RAISE EXCEPTION 'Office Sync Secret must be at least 6 characters';
  END IF;

  SELECT * INTO v_cfg FROM public.ada_sync_config WHERE id = 'primary';
  IF NOT FOUND THEN
    INSERT INTO public.ada_sync_config (id, sync_key_hash, updated_at)
    VALUES ('primary', crypt(p_sync_key, gen_salt('bf')), NOW());
  ELSIF crypt(p_sync_key, v_cfg.sync_key_hash) <> v_cfg.sync_key_hash THEN
    RAISE EXCEPTION 'Invalid Office Sync Secret';
  END IF;

  IF p_payload ? 'settings' AND jsonb_typeof(p_payload->'settings') = 'object' THEN
    SELECT data INTO v_existing_data FROM public.ada_settings WHERE id = 'primary' FOR UPDATE;
    v_merged_data := CASE
      WHEN v_existing_data IS NOT NULL THEN
        public._ada_smart_merge_jsonb(
          public._ada_public_settings(v_existing_data),
          public._ada_public_settings(p_payload->'settings')
        )
      ELSE public._ada_public_settings(p_payload->'settings')
    END;

    INSERT INTO public.ada_settings (id, data, updated_at)
    VALUES ('primary', v_merged_data, NOW())
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW();
    v_count := v_count + 1;
  END IF;

  IF p_payload ? 'members' AND jsonb_typeof(p_payload->'members') = 'array' AND jsonb_array_length(p_payload->'members') > 0 THEN
    -- Serialize member_id collision resolution across simultaneous multi-PC pushes
    PERFORM pg_advisory_xact_lock(hashtext('ada_members_code_lock'));

    -- Pre-compute bcrypt hash ONCE for all members in this request
    v_default_pwd_hash := crypt('0000', gen_salt('bf'));

    SELECT COALESCE(MAX((REGEXP_MATCH(UPPER(TRIM(member_id)), '^ADA-([0-9]+)$'))[1]::INT), 0)
    INTO v_max_num
    FROM public.ada_members
    WHERE UPPER(TRIM(member_id)) ~ '^ADA-[0-9]+$';

    FOR v_elem IN SELECT elem FROM jsonb_array_elements(p_payload->'members') AS elem LOOP
      v_id := NULLIF(TRIM(v_elem->>'id'), '');
      IF v_id IS NULL OR NULLIF(TRIM(v_elem->>'memberId'), '') IS NULL THEN
        CONTINUE;
      END IF;

      SELECT data INTO v_existing_data FROM public.ada_members WHERE id = v_id FOR UPDATE;
      v_merged_data := CASE
        WHEN v_existing_data IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing_data, v_elem)
        ELSE v_elem
      END;

      v_code := UPPER(TRIM(COALESCE(NULLIF(v_merged_data->>'memberId', ''), v_elem->>'memberId')));

      -- Never delete another member if two offline devices both assigned e.g. ADA-0401;
      -- instead reassign the colliding incoming new member to the next available ADA-XXXX code.
      IF EXISTS (
        SELECT 1 FROM public.ada_members
        WHERE UPPER(TRIM(member_id)) = v_code
          AND id <> v_id
      ) THEN
        IF v_code LIKE 'DEL-%' THEN
          v_candidate := v_code || '-' || RIGHT(v_id, 4);
          IF EXISTS (SELECT 1 FROM public.ada_members WHERE UPPER(TRIM(member_id)) = v_candidate AND id <> v_id) THEN
            v_candidate := v_code || '-' || SUBSTRING(MD5(v_id) FROM 1 FOR 6);
          END IF;
        ELSE
          LOOP
            v_max_num := v_max_num + 1;
            v_candidate := 'ADA-' || LPAD(v_max_num::TEXT, 4, '0');
            EXIT WHEN NOT EXISTS (
              SELECT 1 FROM public.ada_members
              WHERE UPPER(TRIM(member_id)) = v_candidate AND id <> v_id
            );
          END LOOP;
        END IF;
        v_code := v_candidate;
        v_merged_data := jsonb_set(v_merged_data, '{memberId}', to_jsonb(v_code), TRUE);
      END IF;

      -- Keep credential member_code synchronized with its owning member before updating credentials
      DELETE FROM public.ada_member_credentials c
      WHERE UPPER(TRIM(c.member_code)) = v_code
        AND c.member_pk <> v_id
        AND NOT EXISTS (
          SELECT 1 FROM public.ada_members m
          WHERE m.id = c.member_pk AND UPPER(TRIM(m.member_id)) = v_code
        );

      INSERT INTO public.ada_members (id, member_id, role, status, deleted_at, data, updated_at)
      VALUES (
        v_id,
        v_code,
        COALESCE(NULLIF(v_merged_data->>'role', ''), 'Member'),
        COALESCE(NULLIF(v_merged_data->>'status', ''), 'Active'),
        NULLIF(v_merged_data->>'deletedAt', ''),
        v_merged_data,
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        member_id = EXCLUDED.member_id,
        role = EXCLUDED.role,
        status = EXCLUDED.status,
        deleted_at = EXCLUDED.deleted_at,
        data = EXCLUDED.data,
        updated_at = NOW();

      INSERT INTO public.ada_member_credentials (member_pk, member_code, password_hash, must_change_password)
      VALUES (v_id, v_code, v_default_pwd_hash, TRUE)
      ON CONFLICT (member_pk) DO UPDATE SET
        member_code = EXCLUDED.member_code;

      v_count := v_count + 1;
    END LOOP;
  END IF;

  IF p_payload ? 'payments' AND jsonb_typeof(p_payload->'payments') = 'array' AND jsonb_array_length(p_payload->'payments') > 0 THEN
    FOR v_elem IN SELECT elem FROM jsonb_array_elements(p_payload->'payments') AS elem LOOP
      v_id := NULLIF(TRIM(v_elem->>'id'), '');
      IF v_id IS NULL THEN CONTINUE; END IF;

      SELECT data INTO v_existing_data FROM public.ada_payments WHERE id = v_id FOR UPDATE;
      v_merged_data := CASE WHEN v_existing_data IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing_data, v_elem) ELSE v_elem END;

      INSERT INTO public.ada_payments (id, member_id, status, date, data, updated_at)
      VALUES (
        v_id,
        COALESCE(v_merged_data->>'memberId', ''),
        COALESCE(v_merged_data->>'status', 'Pending'),
        COALESCE(v_merged_data->>'date', ''),
        v_merged_data,
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        member_id = EXCLUDED.member_id,
        status = EXCLUDED.status,
        date = EXCLUDED.date,
        data = EXCLUDED.data,
        updated_at = NOW();

      v_count := v_count + 1;
    END LOOP;
  END IF;

  IF p_payload ? 'penalties' AND jsonb_typeof(p_payload->'penalties') = 'array' AND jsonb_array_length(p_payload->'penalties') > 0 THEN
    FOR v_elem IN SELECT elem FROM jsonb_array_elements(p_payload->'penalties') AS elem LOOP
      v_id := NULLIF(TRIM(v_elem->>'id'), '');
      IF v_id IS NULL THEN CONTINUE; END IF;

      SELECT data INTO v_existing_data FROM public.ada_penalties WHERE id = v_id FOR UPDATE;
      v_merged_data := CASE WHEN v_existing_data IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing_data, v_elem) ELSE v_elem END;

      INSERT INTO public.ada_penalties (id, member_id, status, date, data, updated_at)
      VALUES (
        v_id,
        COALESCE(v_merged_data->>'memberId', ''),
        COALESCE(v_merged_data->>'status', 'Unpaid'),
        COALESCE(v_merged_data->>'date', ''),
        v_merged_data,
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        member_id = EXCLUDED.member_id,
        status = EXCLUDED.status,
        date = EXCLUDED.date,
        data = EXCLUDED.data,
        updated_at = NOW();

      v_count := v_count + 1;
    END LOOP;
  END IF;

  IF p_payload ? 'expenses' AND jsonb_typeof(p_payload->'expenses') = 'array' AND jsonb_array_length(p_payload->'expenses') > 0 THEN
    FOR v_elem IN SELECT elem FROM jsonb_array_elements(p_payload->'expenses') AS elem LOOP
      v_id := NULLIF(TRIM(v_elem->>'id'), '');
      IF v_id IS NULL THEN CONTINUE; END IF;

      SELECT data INTO v_existing_data FROM public.ada_expenses WHERE id = v_id FOR UPDATE;
      v_merged_data := CASE WHEN v_existing_data IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing_data, v_elem) ELSE v_elem END;

      INSERT INTO public.ada_expenses (id, date, data, updated_at)
      VALUES (v_id, COALESCE(v_merged_data->>'date', ''), v_merged_data, NOW())
      ON CONFLICT (id) DO UPDATE SET
        date = EXCLUDED.date,
        data = EXCLUDED.data,
        updated_at = NOW();

      v_count := v_count + 1;
    END LOOP;
  END IF;

  IF p_payload ? 'trips' AND jsonb_typeof(p_payload->'trips') = 'array' AND jsonb_array_length(p_payload->'trips') > 0 THEN
    FOR v_elem IN SELECT elem FROM jsonb_array_elements(p_payload->'trips') AS elem LOOP
      v_id := NULLIF(TRIM(v_elem->>'id'), '');
      IF v_id IS NULL THEN CONTINUE; END IF;

      SELECT data INTO v_existing_data FROM public.ada_trips WHERE id = v_id FOR UPDATE;
      v_merged_data := CASE WHEN v_existing_data IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing_data, v_elem) ELSE v_elem END;

      INSERT INTO public.ada_trips (id, member_id, status, dispatch_date, data, updated_at)
      VALUES (
        v_id,
        COALESCE(v_merged_data->>'memberId', ''),
        COALESCE(v_merged_data->>'status', 'Dispatched'),
        COALESCE(v_merged_data->>'dispatchDate', ''),
        v_merged_data,
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        member_id = EXCLUDED.member_id,
        status = EXCLUDED.status,
        dispatch_date = EXCLUDED.dispatch_date,
        data = EXCLUDED.data,
        updated_at = NOW();

      v_count := v_count + 1;
    END LOOP;
  END IF;

  IF p_payload ? 'mutualAid' AND jsonb_typeof(p_payload->'mutualAid') = 'array' AND jsonb_array_length(p_payload->'mutualAid') > 0 THEN
    FOR v_elem IN SELECT elem FROM jsonb_array_elements(p_payload->'mutualAid') AS elem LOOP
      v_id := NULLIF(TRIM(v_elem->>'id'), '');
      IF v_id IS NULL THEN CONTINUE; END IF;

      SELECT data INTO v_existing_data FROM public.ada_mutual_aid WHERE id = v_id FOR UPDATE;
      v_merged_data := CASE WHEN v_existing_data IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing_data, v_elem) ELSE v_elem END;

      INSERT INTO public.ada_mutual_aid (id, member_id, status, date, data, updated_at)
      VALUES (
        v_id,
        COALESCE(v_merged_data->>'memberId', ''),
        COALESCE(v_merged_data->>'status', 'Pending'),
        COALESCE(v_merged_data->>'date', ''),
        v_merged_data,
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        member_id = EXCLUDED.member_id,
        status = EXCLUDED.status,
        date = EXCLUDED.date,
        data = EXCLUDED.data,
        updated_at = NOW();

      v_count := v_count + 1;
    END LOOP;
  END IF;

  IF p_payload ? 'incidents' AND jsonb_typeof(p_payload->'incidents') = 'array' AND jsonb_array_length(p_payload->'incidents') > 0 THEN
    FOR v_elem IN SELECT elem FROM jsonb_array_elements(p_payload->'incidents') AS elem LOOP
      v_id := NULLIF(TRIM(v_elem->>'id'), '');
      IF v_id IS NULL THEN CONTINUE; END IF;

      SELECT data INTO v_existing_data FROM public.ada_incidents WHERE id = v_id FOR UPDATE;
      v_merged_data := CASE WHEN v_existing_data IS NOT NULL THEN public._ada_smart_merge_jsonb(v_existing_data, v_elem) ELSE v_elem END;

      INSERT INTO public.ada_incidents (id, member_id, status, date, data, updated_at)
      VALUES (
        v_id,
        COALESCE(v_merged_data->>'memberId', ''),
        COALESCE(v_merged_data->>'status', 'Open'),
        COALESCE(v_merged_data->>'date', ''),
        v_merged_data,
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        member_id = EXCLUDED.member_id,
        status = EXCLUDED.status,
        date = EXCLUDED.date,
        data = EXCLUDED.data,
        updated_at = NOW();

      v_count := v_count + 1;
    END LOOP;
  END IF;

  IF p_payload ? 'resetPasswordMemberIds' AND jsonb_typeof(p_payload->'resetPasswordMemberIds') = 'array' AND jsonb_array_length(p_payload->'resetPasswordMemberIds') > 0 THEN
    v_default_pwd_hash := COALESCE(v_default_pwd_hash, crypt('0000', gen_salt('bf')));
    UPDATE public.ada_member_credentials
    SET
      password_hash = v_default_pwd_hash,
      must_change_password = TRUE,
      updated_at = NOW()
    WHERE member_pk IN (SELECT jsonb_array_elements_text(p_payload->'resetPasswordMemberIds'));
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'syncedCount', v_count, 'syncedAt', NOW());
END;
$$;

-- 16. Offline Desktop App <- Supabase Sync Pull
CREATE OR REPLACE FUNCTION public.office_sync_pull(p_sync_key TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
SET statement_timeout = '120s'
AS $$
DECLARE
  v_cfg public.ada_sync_config%ROWTYPE;
BEGIN
  SELECT * INTO v_cfg FROM public.ada_sync_config WHERE id = 'primary';
  IF NOT FOUND OR crypt(COALESCE(p_sync_key, ''), v_cfg.sync_key_hash) <> v_cfg.sync_key_hash THEN
    RAISE EXCEPTION 'Invalid Office Sync Secret';
  END IF;

  RETURN jsonb_build_object(
    'settings', (SELECT data FROM public.ada_settings WHERE id = 'primary'),
    'members', COALESCE((SELECT jsonb_agg(data ORDER BY member_id) FROM public.ada_members), '[]'::jsonb),
    'payments', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_payments), '[]'::jsonb),
    'penalties', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_penalties), '[]'::jsonb),
    'expenses', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_expenses), '[]'::jsonb),
    'trips', COALESCE((SELECT jsonb_agg(data ORDER BY dispatch_date DESC) FROM public.ada_trips), '[]'::jsonb),
    'mutualAid', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_mutual_aid), '[]'::jsonb),
    'incidents', COALESCE((SELECT jsonb_agg(data ORDER BY date DESC) FROM public.ada_incidents), '[]'::jsonb),
    'pulledAt', NOW()
  );
END;
$$;

-- 17. Grant execute permissions for Supabase anon/authenticated RPC calls
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_public_branding() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_login(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_change_password(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_logout(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_get_workspace(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_admin_mutate(TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_admin_reset_member_password(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.office_sync_push(TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.office_sync_pull(TEXT) TO anon, authenticated;

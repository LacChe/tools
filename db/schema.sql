-- Generated from Supabase (public schema) by .github/workflows/db-snapshot.yml.
-- Do not edit by hand: change the database, then run the workflow again.




SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';


SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."exercise_sets" (
    "id" bigint NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "session_id" bigint NOT NULL,
    "exercise_id" bigint NOT NULL,
    "position" integer NOT NULL,
    "reps" integer,
    "weight" numeric,
    "duration_sec" integer,
    "distance_m" numeric,
    "rpe" numeric,
    "side" "text",
    "is_warmup" boolean DEFAULT false NOT NULL,
    "notes" "text",
    "client_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    CONSTRAINT "exercise_sets_rpe_check" CHECK ((("rpe" >= (1)::numeric) AND ("rpe" <= (10)::numeric))),
    CONSTRAINT "exercise_sets_side_check" CHECK (("side" = ANY (ARRAY['left'::"text", 'right'::"text"])))
);


ALTER TABLE "public"."exercise_sets" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."exercise_add_set"("p_entry_date" "date", "p_exercise_id" bigint, "p_reps" integer DEFAULT NULL::integer, "p_weight" numeric DEFAULT NULL::numeric, "p_duration_sec" integer DEFAULT NULL::integer, "p_distance_m" numeric DEFAULT NULL::numeric, "p_rpe" numeric DEFAULT NULL::numeric, "p_side" "text" DEFAULT NULL::"text", "p_is_warmup" boolean DEFAULT false, "p_notes" "text" DEFAULT NULL::"text") RETURNS "public"."exercise_sets"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  v_session bigint;
  v_row public.exercise_sets;
begin
  insert into public.exercise_sessions (entry_date) values (p_entry_date)
  on conflict (user_id, entry_date) do nothing;

  select id into v_session from public.exercise_sessions
  where user_id = auth.uid() and entry_date = p_entry_date;

  insert into public.exercise_sets
    (session_id, exercise_id, position, reps, weight, duration_sec, distance_m, rpe, side, is_warmup, notes)
  values (
    v_session, p_exercise_id,
    coalesce((select max(position) from public.exercise_sets where session_id = v_session), 0) + 1,
    p_reps, p_weight, p_duration_sec, p_distance_m, p_rpe, p_side, p_is_warmup, p_notes
  )
  returning * into v_row;
  return v_row;
end $$;


ALTER FUNCTION "public"."exercise_add_set"("p_entry_date" "date", "p_exercise_id" bigint, "p_reps" integer, "p_weight" numeric, "p_duration_sec" integer, "p_distance_m" numeric, "p_rpe" numeric, "p_side" "text", "p_is_warmup" boolean, "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."exercise_add_set_once"("p_client_id" "uuid", "p_entry_date" "date", "p_exercise_id" bigint, "p_reps" integer DEFAULT NULL::integer, "p_weight" numeric DEFAULT NULL::numeric, "p_duration_sec" integer DEFAULT NULL::integer, "p_distance_m" numeric DEFAULT NULL::numeric, "p_side" "text" DEFAULT NULL::"text", "p_is_warmup" boolean DEFAULT false) RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare v_session bigint;
begin
  insert into public.exercise_sessions (entry_date) values (p_entry_date) on conflict (user_id, entry_date) do nothing;
  select id into v_session from public.exercise_sessions
    where user_id = auth.uid() and entry_date = p_entry_date for update;  -- one set at a time per day
  if exists (select 1 from public.exercise_sets where client_id = p_client_id) then return; end if;
  insert into public.exercise_sets
    (client_id, session_id, exercise_id, position, reps, weight, duration_sec, distance_m, side, is_warmup)
  values (p_client_id, v_session, p_exercise_id,
    coalesce((select max(position) from public.exercise_sets where session_id = v_session), 0) + 1,
    p_reps, p_weight, p_duration_sec, p_distance_m, p_side, p_is_warmup);
end $$;


ALTER FUNCTION "public"."exercise_add_set_once"("p_client_id" "uuid", "p_entry_date" "date", "p_exercise_id" bigint, "p_reps" integer, "p_weight" numeric, "p_duration_sec" integer, "p_distance_m" numeric, "p_side" "text", "p_is_warmup" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."exercise_drop_empty_session"("p_entry_date" "date") RETURNS "void"
    LANGUAGE "sql"
    SET "search_path" TO ''
    AS $$
  delete from public.exercise_sessions s
  where s.user_id = auth.uid() and s.entry_date = p_entry_date and s.routine_id is null
    and not exists (select 1 from public.exercise_sets x where x.session_id = s.id);
$$;


ALTER FUNCTION "public"."exercise_drop_empty_session"("p_entry_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."exercise_progress"("p_exercise_ids" bigint[], "p_from" "date", "p_to" "date") RETURNS TABLE("entry_date" "date", "exercise_id" bigint, "top_weight" numeric, "volume" numeric, "max_duration_sec" integer, "total_distance_m" numeric)
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
  select s.entry_date,
         l.exercise_id,
         max(l.weight),
         sum(case when l.reps is null then 0 when l.weight is null then l.reps else l.reps * l.weight end),
         max(l.duration_sec),
         sum(l.distance_m)
  from public.exercise_sets l
  join public.exercise_sessions s on s.id = l.session_id and s.user_id = l.user_id
  where l.exercise_id = any (p_exercise_ids)
    and not l.is_warmup
    and s.entry_date between p_from and p_to
  group by s.entry_date, l.exercise_id
  order by s.entry_date;
$$;


ALTER FUNCTION "public"."exercise_progress"("p_exercise_ids" bigint[], "p_from" "date", "p_to" "date") OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expenses_entries" (
    "id" bigint NOT NULL,
    "entry_date" "date" NOT NULL,
    "category" "text" NOT NULL,
    "currency" "text" NOT NULL,
    "amount" numeric(14,2) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."expenses_entries" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."expenses_add_entry"("p_entry_date" "date", "p_category" "text", "p_currency" "text", "p_amount" numeric) RETURNS "public"."expenses_entries"
    LANGUAGE "sql"
    SET "search_path" TO ''
    AS $$
  insert into public.expenses_entries (entry_date, category, currency, amount)
  values (p_entry_date, p_category, p_currency, round(p_amount, 2))
  on conflict (entry_date, category, currency)
  do update set amount = public.expenses_entries.amount + excluded.amount
  returning *;
$$;


ALTER FUNCTION "public"."expenses_add_entry"("p_entry_date" "date", "p_category" "text", "p_currency" "text", "p_amount" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."expenses_add_entry_once"("p_client_id" "uuid", "p_entry_date" "date", "p_category" "text", "p_currency" "text", "p_amount" numeric) RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  insert into public.hub_applied (client_id) values (p_client_id) on conflict do nothing;
  if not found then return; end if;
  insert into public.expenses_entries (entry_date, category, currency, amount)
  values (p_entry_date, p_category, p_currency, round(p_amount, 2))
  on conflict (entry_date, category, currency) do update set amount = public.expenses_entries.amount + excluded.amount;
  delete from public.expenses_entries
  where entry_date = p_entry_date and category = p_category and currency = p_currency and amount = 0;
end $$;


ALTER FUNCTION "public"."expenses_add_entry_once"("p_client_id" "uuid", "p_entry_date" "date", "p_category" "text", "p_currency" "text", "p_amount" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."hub_has_access"("p_app_id" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select exists (
    select 1 from public.hub_app_access a
    where a.user_id = auth.uid() and a.app_id = p_app_id
  );
$$;


ALTER FUNCTION "public"."hub_has_access"("p_app_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."todo_apply_template"("p_template_id" bigint) RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  v_tasks text[];
begin
  select tasks into v_tasks from public.todo_templates where id = p_template_id and user_id = auth.uid();
  if not found then raise exception 'template not found'; end if;
  delete from public.todo_tasks where list = 'short' and user_id = auth.uid();
  insert into public.todo_tasks (list, title, position)
    select 'short', x.title, x.n from unnest(v_tasks) with ordinality as x(title, n);
end $$;


ALTER FUNCTION "public"."todo_apply_template"("p_template_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."todo_apply_template_once"("p_template" "uuid", "p_task_ids" "uuid"[]) RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare v_tasks text[];
begin
  if exists (select 1 from public.todo_tasks where client_id = p_task_ids[1] and user_id = auth.uid()) then return; end if;
  select tasks into v_tasks from public.todo_templates where client_id = p_template and user_id = auth.uid();
  if not found then raise exception 'template not found'; end if;
  delete from public.todo_tasks where list = 'short' and user_id = auth.uid();
  insert into public.todo_tasks (client_id, list, title, position)
    select coalesce(p_task_ids[x.n], gen_random_uuid()), 'short', x.title, x.n
    from unnest(v_tasks) with ordinality as x(title, n);
end $$;


ALTER FUNCTION "public"."todo_apply_template_once"("p_template" "uuid", "p_task_ids" "uuid"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."todo_reorder"("p_ids" bigint[]) RETURNS "void"
    LANGUAGE "sql"
    SET "search_path" TO ''
    AS $$
  update public.todo_tasks t set position = x.n
  from unnest(p_ids) with ordinality as x(id, n)
  where t.id = x.id and t.user_id = auth.uid();
$$;


ALTER FUNCTION "public"."todo_reorder"("p_ids" bigint[]) OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."cycle_entries" (
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "day_key" "text" NOT NULL,
    "iv" "text" NOT NULL,
    "ciphertext" "text" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."cycle_entries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."cycle_keys" (
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "password_salt" "text" NOT NULL,
    "iterations" integer NOT NULL,
    "password_wrapped" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "cycle_keys_iterations_check" CHECK (("iterations" >= 600000))
);


ALTER TABLE "public"."cycle_keys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."exercise_catalog" (
    "id" bigint NOT NULL,
    "created_by" "uuid" DEFAULT "auth"."uid"(),
    "name_en" "text",
    "name_zh" "text",
    "parent_id" bigint,
    "category" "text",
    "required_metrics" "text"[] NOT NULL,
    "optional_metrics" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "primary_metric" "text" NOT NULL,
    "unilateral" boolean DEFAULT false NOT NULL,
    "archived" boolean DEFAULT false NOT NULL,
    CONSTRAINT "exercise_catalog_name_en_check" CHECK ((("name_en" IS NULL) OR ("btrim"("name_en") <> ''::"text"))),
    CONSTRAINT "exercise_catalog_name_zh_check" CHECK ((("name_zh" IS NULL) OR ("btrim"("name_zh") <> ''::"text"))),
    CONSTRAINT "exercise_catalog_names_check" CHECK ((("name_en" IS NOT NULL) OR ("name_zh" IS NOT NULL))),
    CONSTRAINT "exercise_catalog_optional_check" CHECK (("optional_metrics" <@ ARRAY['reps'::"text", 'weight'::"text", 'duration'::"text", 'distance'::"text"])),
    CONSTRAINT "exercise_catalog_parent_check" CHECK (("parent_id" IS DISTINCT FROM "id")),
    CONSTRAINT "exercise_catalog_primary_check" CHECK (("primary_metric" = ANY (ARRAY['weight'::"text", 'volume'::"text", 'duration'::"text", 'distance'::"text"]))),
    CONSTRAINT "exercise_catalog_required_check" CHECK (("required_metrics" <@ ARRAY['reps'::"text", 'weight'::"text", 'duration'::"text", 'distance'::"text"])),
    CONSTRAINT "exercise_catalog_tiers_check" CHECK ((NOT ("required_metrics" && "optional_metrics")))
);


ALTER TABLE "public"."exercise_catalog" OWNER TO "postgres";


ALTER TABLE "public"."exercise_catalog" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."exercise_catalog_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."exercise_categories" (
    "slug" "text" NOT NULL,
    "label_en" "text" NOT NULL,
    "label_zh" "text",
    "sort_order" integer NOT NULL
);


ALTER TABLE "public"."exercise_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."exercise_routines" (
    "id" bigint NOT NULL,
    "created_by" "uuid" DEFAULT "auth"."uid"(),
    "name_en" "text",
    "name_zh" "text",
    "notes" "text",
    "items" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "archived" boolean DEFAULT false NOT NULL,
    CONSTRAINT "exercise_routines_items_check" CHECK (("jsonb_typeof"("items") = 'array'::"text")),
    CONSTRAINT "exercise_routines_name_en_check" CHECK ((("name_en" IS NULL) OR ("btrim"("name_en") <> ''::"text"))),
    CONSTRAINT "exercise_routines_name_zh_check" CHECK ((("name_zh" IS NULL) OR ("btrim"("name_zh") <> ''::"text"))),
    CONSTRAINT "exercise_routines_names_check" CHECK ((("name_en" IS NOT NULL) OR ("name_zh" IS NOT NULL)))
);


ALTER TABLE "public"."exercise_routines" OWNER TO "postgres";


ALTER TABLE "public"."exercise_routines" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."exercise_routines_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."exercise_sessions" (
    "id" bigint NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "entry_date" "date" NOT NULL,
    "routine_id" bigint,
    "bodyweight" numeric,
    "notes" "text"
);


ALTER TABLE "public"."exercise_sessions" OWNER TO "postgres";


ALTER TABLE "public"."exercise_sessions" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."exercise_sessions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



ALTER TABLE "public"."exercise_sets" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."exercise_sets_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."expenses_categories" (
    "slug" "text" NOT NULL,
    "label_en" "text" NOT NULL,
    "sort_order" integer NOT NULL,
    "label_zh" "text"
);


ALTER TABLE "public"."expenses_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expenses_currencies" (
    "code" "text" NOT NULL,
    "label_en" "text" NOT NULL,
    "sort_order" integer NOT NULL,
    "label_zh" "text"
);


ALTER TABLE "public"."expenses_currencies" OWNER TO "postgres";


ALTER TABLE "public"."expenses_entries" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."expenses_entries_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."expenses_settings" (
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "default_currency" "text" DEFAULT 'CNY'::"text" NOT NULL
);


ALTER TABLE "public"."expenses_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hub_app_access" (
    "user_id" "uuid" NOT NULL,
    "app_id" "text" NOT NULL
);


ALTER TABLE "public"."hub_app_access" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hub_applied" (
    "client_id" "uuid" NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "applied_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."hub_applied" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hub_profiles" (
    "user_id" "uuid" NOT NULL,
    "display_name" "text" NOT NULL,
    CONSTRAINT "hub_profiles_display_name_check" CHECK (("length"("btrim"("display_name")) > 0))
);


ALTER TABLE "public"."hub_profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hub_push_subscriptions" (
    "endpoint" "text" NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "p256dh" "text" NOT NULL,
    "auth_secret" "text" NOT NULL
);


ALTER TABLE "public"."hub_push_subscriptions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nutrition_body_metrics" (
    "id" bigint NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "entry_date" "date" NOT NULL,
    "weight_kg" numeric(6,3) NOT NULL,
    "note" "text",
    CONSTRAINT "nutrition_body_metrics_weight_kg_check" CHECK (("weight_kg" > (0)::numeric))
);


ALTER TABLE "public"."nutrition_body_metrics" OWNER TO "postgres";


ALTER TABLE "public"."nutrition_body_metrics" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."nutrition_body_metrics_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."nutrition_entries" (
    "id" bigint NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "entry_date" "date" NOT NULL,
    "name" "text",
    "qty_value" numeric(9,3),
    "qty_unit" "text",
    "protein" numeric(7,2) DEFAULT 0 NOT NULL,
    "fat" numeric(7,2) DEFAULT 0 NOT NULL,
    "carbs" numeric(7,2) DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "client_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    CONSTRAINT "nutrition_entries_carbs_check" CHECK (("carbs" >= (0)::numeric)),
    CONSTRAINT "nutrition_entries_fat_check" CHECK (("fat" >= (0)::numeric)),
    CONSTRAINT "nutrition_entries_protein_check" CHECK (("protein" >= (0)::numeric)),
    CONSTRAINT "nutrition_entries_qty_check" CHECK ((("qty_value" IS NULL) = ("qty_unit" IS NULL))),
    CONSTRAINT "nutrition_entries_qty_value_check" CHECK ((("qty_value" IS NULL) OR ("qty_value" > (0)::numeric)))
);


ALTER TABLE "public"."nutrition_entries" OWNER TO "postgres";


ALTER TABLE "public"."nutrition_entries" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."nutrition_entries_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."nutrition_goals" (
    "id" bigint NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "effective_from" "date" NOT NULL,
    "protein" numeric(7,2) NOT NULL,
    "fat" numeric(7,2) NOT NULL,
    "carbs" numeric(7,2) NOT NULL,
    CONSTRAINT "nutrition_goals_carbs_check" CHECK (("carbs" >= (0)::numeric)),
    CONSTRAINT "nutrition_goals_fat_check" CHECK (("fat" >= (0)::numeric)),
    CONSTRAINT "nutrition_goals_protein_check" CHECK (("protein" >= (0)::numeric))
);


ALTER TABLE "public"."nutrition_goals" OWNER TO "postgres";


ALTER TABLE "public"."nutrition_goals" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."nutrition_goals_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."nutrition_incomplete_days" (
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "entry_date" "date" NOT NULL
);


ALTER TABLE "public"."nutrition_incomplete_days" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nutrition_presets" (
    "id" bigint NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "name" "text" NOT NULL,
    "qty_value" numeric(9,3),
    "qty_unit" "text",
    "protein" numeric(7,2) DEFAULT 0 NOT NULL,
    "fat" numeric(7,2) DEFAULT 0 NOT NULL,
    "carbs" numeric(7,2) DEFAULT 0 NOT NULL,
    "last_used_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_amount" numeric(8,3),
    "client_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    CONSTRAINT "nutrition_presets_carbs_check" CHECK (("carbs" >= (0)::numeric)),
    CONSTRAINT "nutrition_presets_fat_check" CHECK (("fat" >= (0)::numeric)),
    CONSTRAINT "nutrition_presets_last_amount_check" CHECK (("last_amount" > (0)::numeric)),
    CONSTRAINT "nutrition_presets_protein_check" CHECK (("protein" >= (0)::numeric)),
    CONSTRAINT "nutrition_presets_qty_check" CHECK ((("qty_value" IS NULL) = ("qty_unit" IS NULL))),
    CONSTRAINT "nutrition_presets_qty_value_check" CHECK ((("qty_value" IS NULL) OR ("qty_value" > (0)::numeric)))
);


ALTER TABLE "public"."nutrition_presets" OWNER TO "postgres";


ALTER TABLE "public"."nutrition_presets" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."nutrition_presets_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."todo_tasks" (
    "id" bigint NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "list" "text" NOT NULL,
    "title" "text" NOT NULL,
    "done" boolean DEFAULT false NOT NULL,
    "position" double precision DEFAULT EXTRACT("epoch" FROM "clock_timestamp"()) NOT NULL,
    "client_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    CONSTRAINT "todo_tasks_list_check" CHECK (("list" = ANY (ARRAY['short'::"text", 'long'::"text"]))),
    CONSTRAINT "todo_tasks_title_check" CHECK (("btrim"("title") <> ''::"text"))
);


ALTER TABLE "public"."todo_tasks" OWNER TO "postgres";


ALTER TABLE "public"."todo_tasks" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."todo_tasks_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."todo_templates" (
    "id" bigint NOT NULL,
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "name" "text" NOT NULL,
    "tasks" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "client_id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    CONSTRAINT "todo_templates_name_check" CHECK (("btrim"("name") <> ''::"text"))
);


ALTER TABLE "public"."todo_templates" OWNER TO "postgres";


ALTER TABLE "public"."todo_templates" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."todo_templates_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."todo_widget" (
    "user_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "lang" "text" DEFAULT 'en'::"text" NOT NULL,
    "colors" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."todo_widget" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."wachter_items" (
    "id" integer NOT NULL,
    "book" "text" NOT NULL,
    "col" integer NOT NULL,
    "row" numeric NOT NULL,
    "label_en" "text" NOT NULL,
    "label_zh" "text" NOT NULL,
    "title_en" "text" NOT NULL,
    "title_zh" "text" NOT NULL,
    "body_en" "text" NOT NULL,
    "body_zh" "text" NOT NULL,
    CONSTRAINT "wachter_items_book_check" CHECK (("book" = ANY (ARRAY['wf'::"text", 'sw'::"text"])))
);


ALTER TABLE "public"."wachter_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."wachter_links" (
    "from_id" integer NOT NULL,
    "to_id" integer NOT NULL,
    "kind" "text" NOT NULL,
    "back_ref" boolean DEFAULT false NOT NULL,
    CONSTRAINT "wachter_links_kind_check" CHECK (("kind" = ANY (ARRAY['required'::"text", 'optional'::"text"])))
);


ALTER TABLE "public"."wachter_links" OWNER TO "postgres";


ALTER TABLE ONLY "public"."cycle_entries"
    ADD CONSTRAINT "cycle_entries_pkey" PRIMARY KEY ("user_id", "day_key");



ALTER TABLE ONLY "public"."cycle_keys"
    ADD CONSTRAINT "cycle_keys_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."exercise_catalog"
    ADD CONSTRAINT "exercise_catalog_name_en_key" UNIQUE ("name_en");



ALTER TABLE ONLY "public"."exercise_catalog"
    ADD CONSTRAINT "exercise_catalog_name_zh_key" UNIQUE ("name_zh");



ALTER TABLE ONLY "public"."exercise_catalog"
    ADD CONSTRAINT "exercise_catalog_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."exercise_categories"
    ADD CONSTRAINT "exercise_categories_pkey" PRIMARY KEY ("slug");



ALTER TABLE ONLY "public"."exercise_routines"
    ADD CONSTRAINT "exercise_routines_name_en_key" UNIQUE ("name_en");



ALTER TABLE ONLY "public"."exercise_routines"
    ADD CONSTRAINT "exercise_routines_name_zh_key" UNIQUE ("name_zh");



ALTER TABLE ONLY "public"."exercise_routines"
    ADD CONSTRAINT "exercise_routines_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."exercise_sessions"
    ADD CONSTRAINT "exercise_sessions_id_user_id_key" UNIQUE ("id", "user_id");



ALTER TABLE ONLY "public"."exercise_sessions"
    ADD CONSTRAINT "exercise_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."exercise_sessions"
    ADD CONSTRAINT "exercise_sessions_user_id_entry_date_key" UNIQUE ("user_id", "entry_date");



ALTER TABLE ONLY "public"."exercise_sets"
    ADD CONSTRAINT "exercise_sets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."exercise_sets"
    ADD CONSTRAINT "exercise_sets_session_id_position_key" UNIQUE ("session_id", "position");



ALTER TABLE ONLY "public"."expenses_categories"
    ADD CONSTRAINT "expenses_categories_pkey" PRIMARY KEY ("slug");



ALTER TABLE ONLY "public"."expenses_currencies"
    ADD CONSTRAINT "expenses_currencies_pkey" PRIMARY KEY ("code");



ALTER TABLE ONLY "public"."expenses_entries"
    ADD CONSTRAINT "expenses_entries_entry_date_category_currency_key" UNIQUE ("entry_date", "category", "currency");



ALTER TABLE ONLY "public"."expenses_entries"
    ADD CONSTRAINT "expenses_entries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expenses_settings"
    ADD CONSTRAINT "expenses_settings_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."hub_app_access"
    ADD CONSTRAINT "hub_app_access_pkey" PRIMARY KEY ("user_id", "app_id");



ALTER TABLE ONLY "public"."hub_applied"
    ADD CONSTRAINT "hub_applied_pkey" PRIMARY KEY ("client_id");



ALTER TABLE ONLY "public"."hub_profiles"
    ADD CONSTRAINT "hub_profiles_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."hub_push_subscriptions"
    ADD CONSTRAINT "hub_push_subscriptions_pkey" PRIMARY KEY ("endpoint");



ALTER TABLE ONLY "public"."nutrition_body_metrics"
    ADD CONSTRAINT "nutrition_body_metrics_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nutrition_body_metrics"
    ADD CONSTRAINT "nutrition_body_metrics_user_id_entry_date_key" UNIQUE ("user_id", "entry_date");



ALTER TABLE ONLY "public"."nutrition_entries"
    ADD CONSTRAINT "nutrition_entries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nutrition_goals"
    ADD CONSTRAINT "nutrition_goals_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nutrition_goals"
    ADD CONSTRAINT "nutrition_goals_user_id_effective_from_key" UNIQUE ("user_id", "effective_from");



ALTER TABLE ONLY "public"."nutrition_incomplete_days"
    ADD CONSTRAINT "nutrition_incomplete_days_pkey" PRIMARY KEY ("user_id", "entry_date");



ALTER TABLE ONLY "public"."nutrition_presets"
    ADD CONSTRAINT "nutrition_presets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."todo_tasks"
    ADD CONSTRAINT "todo_tasks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."todo_templates"
    ADD CONSTRAINT "todo_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."todo_widget"
    ADD CONSTRAINT "todo_widget_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."wachter_items"
    ADD CONSTRAINT "wachter_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."wachter_links"
    ADD CONSTRAINT "wachter_links_pkey" PRIMARY KEY ("from_id", "to_id");



CREATE UNIQUE INDEX "exercise_sets_client_id_key" ON "public"."exercise_sets" USING "btree" ("client_id");



CREATE INDEX "exercise_sets_user_exercise_idx" ON "public"."exercise_sets" USING "btree" ("user_id", "exercise_id");



CREATE UNIQUE INDEX "nutrition_entries_client_id_key" ON "public"."nutrition_entries" USING "btree" ("client_id");



CREATE INDEX "nutrition_entries_user_id_entry_date_idx" ON "public"."nutrition_entries" USING "btree" ("user_id", "entry_date");



CREATE UNIQUE INDEX "nutrition_presets_client_id_key" ON "public"."nutrition_presets" USING "btree" ("client_id");



CREATE UNIQUE INDEX "todo_tasks_client_id_key" ON "public"."todo_tasks" USING "btree" ("client_id");



CREATE UNIQUE INDEX "todo_templates_client_id_key" ON "public"."todo_templates" USING "btree" ("client_id");



ALTER TABLE ONLY "public"."cycle_entries"
    ADD CONSTRAINT "cycle_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."cycle_keys"
    ADD CONSTRAINT "cycle_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."exercise_catalog"
    ADD CONSTRAINT "exercise_catalog_category_fkey" FOREIGN KEY ("category") REFERENCES "public"."exercise_categories"("slug") ON UPDATE CASCADE;



ALTER TABLE ONLY "public"."exercise_catalog"
    ADD CONSTRAINT "exercise_catalog_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."hub_profiles"("user_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."exercise_catalog"
    ADD CONSTRAINT "exercise_catalog_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."exercise_catalog"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."exercise_routines"
    ADD CONSTRAINT "exercise_routines_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."hub_profiles"("user_id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."exercise_sessions"
    ADD CONSTRAINT "exercise_sessions_routine_id_fkey" FOREIGN KEY ("routine_id") REFERENCES "public"."exercise_routines"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."exercise_sessions"
    ADD CONSTRAINT "exercise_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."exercise_sets"
    ADD CONSTRAINT "exercise_sets_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercise_catalog"("id");



ALTER TABLE ONLY "public"."exercise_sets"
    ADD CONSTRAINT "exercise_sets_session_id_user_id_fkey" FOREIGN KEY ("session_id", "user_id") REFERENCES "public"."exercise_sessions"("id", "user_id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."exercise_sets"
    ADD CONSTRAINT "exercise_sets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."expenses_entries"
    ADD CONSTRAINT "expenses_entries_category_fkey" FOREIGN KEY ("category") REFERENCES "public"."expenses_categories"("slug") ON UPDATE CASCADE;



ALTER TABLE ONLY "public"."expenses_entries"
    ADD CONSTRAINT "expenses_entries_currency_fkey" FOREIGN KEY ("currency") REFERENCES "public"."expenses_currencies"("code") ON UPDATE CASCADE;



ALTER TABLE ONLY "public"."expenses_settings"
    ADD CONSTRAINT "expenses_settings_default_currency_fkey" FOREIGN KEY ("default_currency") REFERENCES "public"."expenses_currencies"("code") ON UPDATE CASCADE;



ALTER TABLE ONLY "public"."expenses_settings"
    ADD CONSTRAINT "expenses_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hub_app_access"
    ADD CONSTRAINT "hub_app_access_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hub_applied"
    ADD CONSTRAINT "hub_applied_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hub_profiles"
    ADD CONSTRAINT "hub_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hub_push_subscriptions"
    ADD CONSTRAINT "hub_push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."nutrition_body_metrics"
    ADD CONSTRAINT "nutrition_body_metrics_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."nutrition_entries"
    ADD CONSTRAINT "nutrition_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."nutrition_goals"
    ADD CONSTRAINT "nutrition_goals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."nutrition_incomplete_days"
    ADD CONSTRAINT "nutrition_incomplete_days_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."nutrition_presets"
    ADD CONSTRAINT "nutrition_presets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."todo_tasks"
    ADD CONSTRAINT "todo_tasks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."todo_templates"
    ADD CONSTRAINT "todo_templates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."todo_widget"
    ADD CONSTRAINT "todo_widget_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."wachter_links"
    ADD CONSTRAINT "wachter_links_from_id_fkey" FOREIGN KEY ("from_id") REFERENCES "public"."wachter_items"("id");



ALTER TABLE ONLY "public"."wachter_links"
    ADD CONSTRAINT "wachter_links_to_id_fkey" FOREIGN KEY ("to_id") REFERENCES "public"."wachter_items"("id");



ALTER TABLE "public"."cycle_entries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "cycle_entries_own" ON "public"."cycle_entries" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('cycle'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('cycle'::"text")));



ALTER TABLE "public"."cycle_keys" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "cycle_keys_own" ON "public"."cycle_keys" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('cycle'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('cycle'::"text")));



ALTER TABLE "public"."exercise_catalog" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "exercise_catalog_delete_own" ON "public"."exercise_catalog" FOR DELETE USING ((("created_by" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text")));



CREATE POLICY "exercise_catalog_insert_own" ON "public"."exercise_catalog" FOR INSERT WITH CHECK ((("created_by" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text")));



CREATE POLICY "exercise_catalog_read" ON "public"."exercise_catalog" FOR SELECT USING ("public"."hub_has_access"('exercise'::"text"));



CREATE POLICY "exercise_catalog_update_own" ON "public"."exercise_catalog" FOR UPDATE USING ((("created_by" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text"))) WITH CHECK ((("created_by" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text")));



ALTER TABLE "public"."exercise_categories" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "exercise_categories_read" ON "public"."exercise_categories" FOR SELECT USING ("public"."hub_has_access"('exercise'::"text"));



ALTER TABLE "public"."exercise_routines" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "exercise_routines_delete_own" ON "public"."exercise_routines" FOR DELETE USING ((("created_by" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text")));



CREATE POLICY "exercise_routines_insert_own" ON "public"."exercise_routines" FOR INSERT WITH CHECK ((("created_by" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text")));



CREATE POLICY "exercise_routines_read" ON "public"."exercise_routines" FOR SELECT USING ("public"."hub_has_access"('exercise'::"text"));



CREATE POLICY "exercise_routines_update_own" ON "public"."exercise_routines" FOR UPDATE USING ((("created_by" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text"))) WITH CHECK ((("created_by" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text")));



ALTER TABLE "public"."exercise_sessions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "exercise_sessions_own" ON "public"."exercise_sessions" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text")));



ALTER TABLE "public"."exercise_sets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "exercise_sets_own" ON "public"."exercise_sets" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('exercise'::"text")));



ALTER TABLE "public"."expenses_categories" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "expenses_categories_read" ON "public"."expenses_categories" FOR SELECT TO "authenticated" USING ("public"."hub_has_access"('expenses'::"text"));



ALTER TABLE "public"."expenses_currencies" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "expenses_currencies_read" ON "public"."expenses_currencies" FOR SELECT TO "authenticated" USING ("public"."hub_has_access"('expenses'::"text"));



ALTER TABLE "public"."expenses_entries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "expenses_entries_access" ON "public"."expenses_entries" TO "authenticated" USING ("public"."hub_has_access"('expenses'::"text")) WITH CHECK ("public"."hub_has_access"('expenses'::"text"));



ALTER TABLE "public"."expenses_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "expenses_settings_own" ON "public"."expenses_settings" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('expenses'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('expenses'::"text")));



ALTER TABLE "public"."hub_app_access" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hub_app_access_select_own" ON "public"."hub_app_access" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



ALTER TABLE "public"."hub_applied" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hub_applied_own" ON "public"."hub_applied" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



ALTER TABLE "public"."hub_profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hub_profiles_read" ON "public"."hub_profiles" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."hub_app_access" "a"
  WHERE ("a"."user_id" = "auth"."uid"()))));



CREATE POLICY "hub_profiles_update_own" ON "public"."hub_profiles" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



ALTER TABLE "public"."hub_push_subscriptions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hub_push_subscriptions_own" ON "public"."hub_push_subscriptions" TO "authenticated" USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



ALTER TABLE "public"."nutrition_body_metrics" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "nutrition_body_metrics_own" ON "public"."nutrition_body_metrics" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text")));



ALTER TABLE "public"."nutrition_entries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "nutrition_entries_own" ON "public"."nutrition_entries" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text")));



ALTER TABLE "public"."nutrition_goals" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "nutrition_goals_own" ON "public"."nutrition_goals" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text")));



ALTER TABLE "public"."nutrition_incomplete_days" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "nutrition_incomplete_days_own" ON "public"."nutrition_incomplete_days" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text")));



ALTER TABLE "public"."nutrition_presets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "nutrition_presets_own" ON "public"."nutrition_presets" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('nutrition'::"text")));



ALTER TABLE "public"."todo_tasks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "todo_tasks_own" ON "public"."todo_tasks" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('todo'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('todo'::"text")));



ALTER TABLE "public"."todo_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "todo_templates_own" ON "public"."todo_templates" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('todo'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('todo'::"text")));



ALTER TABLE "public"."todo_widget" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "todo_widget_own" ON "public"."todo_widget" TO "authenticated" USING ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('todo'::"text"))) WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."hub_has_access"('todo'::"text")));



ALTER TABLE "public"."wachter_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "wachter_items_read" ON "public"."wachter_items" FOR SELECT TO "authenticated" USING ("public"."hub_has_access"('wachter'::"text"));



ALTER TABLE "public"."wachter_links" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "wachter_links_read" ON "public"."wachter_links" FOR SELECT TO "authenticated" USING ("public"."hub_has_access"('wachter'::"text"));



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_sets" TO "anon";
GRANT ALL ON TABLE "public"."exercise_sets" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_sets" TO "service_role";



GRANT ALL ON FUNCTION "public"."exercise_add_set"("p_entry_date" "date", "p_exercise_id" bigint, "p_reps" integer, "p_weight" numeric, "p_duration_sec" integer, "p_distance_m" numeric, "p_rpe" numeric, "p_side" "text", "p_is_warmup" boolean, "p_notes" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."exercise_add_set_once"("p_client_id" "uuid", "p_entry_date" "date", "p_exercise_id" bigint, "p_reps" integer, "p_weight" numeric, "p_duration_sec" integer, "p_distance_m" numeric, "p_side" "text", "p_is_warmup" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."exercise_add_set_once"("p_client_id" "uuid", "p_entry_date" "date", "p_exercise_id" bigint, "p_reps" integer, "p_weight" numeric, "p_duration_sec" integer, "p_distance_m" numeric, "p_side" "text", "p_is_warmup" boolean) TO "authenticated";



REVOKE ALL ON FUNCTION "public"."exercise_drop_empty_session"("p_entry_date" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."exercise_drop_empty_session"("p_entry_date" "date") TO "authenticated";



GRANT ALL ON FUNCTION "public"."exercise_progress"("p_exercise_ids" bigint[], "p_from" "date", "p_to" "date") TO "authenticated";



GRANT ALL ON TABLE "public"."expenses_entries" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."expenses_entries" TO "service_role";



REVOKE ALL ON FUNCTION "public"."expenses_add_entry"("p_entry_date" "date", "p_category" "text", "p_currency" "text", "p_amount" numeric) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."expenses_add_entry"("p_entry_date" "date", "p_category" "text", "p_currency" "text", "p_amount" numeric) TO "authenticated";



REVOKE ALL ON FUNCTION "public"."expenses_add_entry_once"("p_client_id" "uuid", "p_entry_date" "date", "p_category" "text", "p_currency" "text", "p_amount" numeric) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."expenses_add_entry_once"("p_client_id" "uuid", "p_entry_date" "date", "p_category" "text", "p_currency" "text", "p_amount" numeric) TO "authenticated";



REVOKE ALL ON FUNCTION "public"."hub_has_access"("p_app_id" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."hub_has_access"("p_app_id" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."todo_apply_template"("p_template_id" bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."todo_apply_template"("p_template_id" bigint) TO "authenticated";



REVOKE ALL ON FUNCTION "public"."todo_apply_template_once"("p_template" "uuid", "p_task_ids" "uuid"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."todo_apply_template_once"("p_template" "uuid", "p_task_ids" "uuid"[]) TO "authenticated";



REVOKE ALL ON FUNCTION "public"."todo_reorder"("p_ids" bigint[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."todo_reorder"("p_ids" bigint[]) TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."cycle_entries" TO "anon";
GRANT ALL ON TABLE "public"."cycle_entries" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."cycle_entries" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."cycle_keys" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."cycle_keys" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."cycle_keys" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_catalog" TO "anon";
GRANT ALL ON TABLE "public"."exercise_catalog" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_catalog" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_categories" TO "anon";
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_categories" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_categories" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_routines" TO "anon";
GRANT ALL ON TABLE "public"."exercise_routines" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_routines" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_sessions" TO "anon";
GRANT ALL ON TABLE "public"."exercise_sessions" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."exercise_sessions" TO "service_role";



GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."expenses_categories" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."expenses_categories" TO "service_role";



GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."expenses_currencies" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."expenses_currencies" TO "service_role";



GRANT ALL ON TABLE "public"."expenses_settings" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."expenses_settings" TO "service_role";



GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_app_access" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_app_access" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_applied" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_applied" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_profiles" TO "anon";
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_profiles" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_profiles" TO "service_role";



GRANT UPDATE("display_name") ON TABLE "public"."hub_profiles" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_push_subscriptions" TO "anon";
GRANT ALL ON TABLE "public"."hub_push_subscriptions" TO "authenticated";
GRANT SELECT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."hub_push_subscriptions" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_body_metrics" TO "anon";
GRANT ALL ON TABLE "public"."nutrition_body_metrics" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_body_metrics" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_entries" TO "anon";
GRANT ALL ON TABLE "public"."nutrition_entries" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_entries" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_goals" TO "anon";
GRANT ALL ON TABLE "public"."nutrition_goals" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_goals" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_incomplete_days" TO "anon";
GRANT ALL ON TABLE "public"."nutrition_incomplete_days" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_incomplete_days" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_presets" TO "anon";
GRANT ALL ON TABLE "public"."nutrition_presets" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."nutrition_presets" TO "service_role";



GRANT ALL ON TABLE "public"."todo_tasks" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."todo_tasks" TO "service_role";



GRANT ALL ON TABLE "public"."todo_templates" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."todo_templates" TO "service_role";



GRANT ALL ON TABLE "public"."todo_widget" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."todo_widget" TO "service_role";



GRANT SELECT,MAINTAIN ON TABLE "public"."wachter_items" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."wachter_items" TO "service_role";



GRANT SELECT,MAINTAIN ON TABLE "public"."wachter_links" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."wachter_links" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";








-- One-time setup for the to-do app. Run in the Supabase SQL editor, then run the "DB schema snapshot" workflow.
begin;

create table public.todo_tasks (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  list text not null constraint todo_tasks_list_check check (list in ('short', 'long')),
  title text not null constraint todo_tasks_title_check check (btrim(title) <> ''),
  done boolean not null default false,
  -- New tasks go to the bottom: the time is always larger than the 1, 2, 3... written by a reorder.
  position double precision not null default extract(epoch from clock_timestamp())
);

create table public.todo_templates (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null constraint todo_templates_name_check check (btrim(name) <> ''),
  tasks text[] not null default '{}'
);

-- What the Android widget needs to look like the web app. Written by the web app, read by the widget.
create table public.todo_widget (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  lang text not null default 'en',
  colors jsonb not null default '{}'
);

alter table public.todo_tasks enable row level security;
alter table public.todo_templates enable row level security;
alter table public.todo_widget enable row level security;

create policy todo_tasks_own on public.todo_tasks to authenticated
  using (user_id = auth.uid() and public.hub_has_access('todo'))
  with check (user_id = auth.uid() and public.hub_has_access('todo'));
create policy todo_templates_own on public.todo_templates to authenticated
  using (user_id = auth.uid() and public.hub_has_access('todo'))
  with check (user_id = auth.uid() and public.hub_has_access('todo'));
create policy todo_widget_own on public.todo_widget to authenticated
  using (user_id = auth.uid() and public.hub_has_access('todo'))
  with check (user_id = auth.uid() and public.hub_has_access('todo'));

revoke all on public.todo_tasks, public.todo_templates, public.todo_widget from anon;
grant select, insert, update, delete on public.todo_tasks, public.todo_templates, public.todo_widget to authenticated;

-- Replaces the short-term list in one step, so a lost connection cannot leave half a list.
create function public.todo_apply_template(p_template_id bigint) returns void
  language plpgsql set search_path to '' as $$
declare
  v_tasks text[];
begin
  select tasks into v_tasks from public.todo_templates where id = p_template_id and user_id = auth.uid();
  if not found then raise exception 'template not found'; end if;
  delete from public.todo_tasks where list = 'short' and user_id = auth.uid();
  insert into public.todo_tasks (list, title, position)
    select 'short', x.title, x.n from unnest(v_tasks) with ordinality as x(title, n);
end $$;

create function public.todo_reorder(p_ids bigint[]) returns void
  language sql set search_path to '' as $$
  update public.todo_tasks t set position = x.n
  from unnest(p_ids) with ordinality as x(id, n)
  where t.id = x.id and t.user_id = auth.uid();
$$;

revoke all on function public.todo_apply_template(bigint), public.todo_reorder(bigint[]) from public, anon;
grant execute on function public.todo_apply_template(bigint), public.todo_reorder(bigint[]) to authenticated;

-- Give yourself access. PUT YOUR SIGN-IN EMAIL HERE before running.
insert into public.hub_app_access (user_id, app_id)
  select id, 'todo' from auth.users where email = 'YOUR_EMAIL';

commit;

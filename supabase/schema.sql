-- LEVEL UP schema. Run once in Supabase → SQL Editor (safe to re-run).
-- One table per feature; each record is stored as JSON in `data`.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['tasks','goals','habits','habit_completions','focus_sessions','achievements',
                           'xp_transactions','notifications','notes','reflections','settings','profiles']
  loop
    execute format('create table if not exists public.%I (
      user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
      id text not null,
      data jsonb not null,
      deleted boolean not null default false,
      updated_at timestamptz not null default now(),
      primary key (user_id, id))', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated
      using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

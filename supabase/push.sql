-- Уведомления (применено в Supabase). Секретные ключи сюда НЕ кладём:
-- они лежат только в базе, в private.push_config (vapid_public, vapid_private, cron_key).
create extension if not exists pg_cron;
create extension if not exists pg_net;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.push_config(k text primary key, v text not null);

create table if not exists public.push_subs(
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null, auth text not null,
  created_at timestamptz not null default now());
alter table public.push_subs enable row level security;
create policy "own subs" on public.push_subs for all to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select, insert, update, delete on public.push_subs to authenticated;

create table if not exists public.push_queue(
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null, kind text not null, title text not null, body text not null,
  sent_at timestamptz);
alter table public.push_queue enable row level security;
create policy "own queue read" on public.push_queue for select to authenticated using ((select auth.uid())=user_id);
grant select on public.push_queue to authenticated;
-- серверной функции (service_role) нужны права явно — без них она молча видела пустые таблицы
grant select, insert, update, delete on public.push_subs, public.push_queue to service_role;
grant usage, select on sequence public.push_queue_id_seq to service_role;

-- set_my_push_plan(items jsonb): заменяет будущее расписание человека (≤40 штук, ≤15 дней вперёд)
-- push_config(): только для service_role (серверная функция push-send)
-- Таймер: cron.schedule('push-send','*/5 * * * *', net.http_post(.../functions/v1/push-send, заголовок x-cron-key))

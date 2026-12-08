-- Защита базы (применено миграцией hardening_limits)
-- 1) Клиентам оставлены только нужные права: SELECT/INSERT/UPDATE/DELETE на свои строки (RLS), без TRUNCATE/TRIGGER/REFERENCES;
--    у anon (не вошедших) прав на таблицы нет вообще.
revoke truncate, trigger, references on public.user_data, public.push_subs, public.push_queue from anon, authenticated;
revoke all on public.user_data, public.push_subs, public.push_queue from anon;
-- 2) Данные одного человека — только объект и не больше 5 МБ
alter table public.user_data add constraint user_data_size check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 5000000);
-- 3) Подписки на уведомления — только адреса настоящих push-сервисов (Apple, Google, Mozilla, Microsoft), не больше 10 устройств
--    (constraint push_subs_endpoint_ok + триггер private.push_subs_limit)
-- 4) set_my_push_plan чистит отправленные уведомления старше 7 дней

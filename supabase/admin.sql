-- Статистика только для владельца (обезличенно: без почт, имён и id).
-- Кто админ — хранится в private.admins (добавляется вручную, по id аккаунта):
--   insert into private.admins(user_id) values ('<id твоего аккаунта>');
create table if not exists private.admins (user_id uuid primary key references auth.users(id) on delete cascade);

-- public.is_admin()   — true, если вошёл админ (чтобы показать кнопку в профиле)
-- public.admin_stats() — security definer; для не-админа бросает 'not allowed'. Отдаёт:
--   total/new7/new1 — аккаунты всего, за 7 дней, за сутки; push — сколько людей с уведомлениями;
--   rows — по человеку в случайном порядке: c (когда пришёл), p (ответы анкеты), s (время тренировок),
--          pr (поднял ли вес хоть в одном упражнении за последние 2 недели).
-- Огонёк, «вернулись», «кто они» считает приложение из rows (тем же кодом, что и у пользователя).
-- Полный текст функций — в миграции admin_stats в Supabase.

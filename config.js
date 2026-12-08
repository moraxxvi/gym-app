// Подключение к Supabase (бэкенд: аккаунты и облачное сохранение).
// Этот ключ публичный — его можно хранить в коде. Защиту данных даёт база (каждый видит только своё).
const SUPABASE_URL = "https://pktfiegpxhymtlaspsze.supabase.co";
const SUPABASE_KEY = "sb_publishable_ZULgJU9H-dzsmYy5tFr2ww_TBRCcRpw";
// «Забыл пароль» включим, когда подключим нормальную почтовую рассылку
const RESET_ENABLED = false;
// Публичный ключ для уведомлений (секретная половина хранится только на сервере)
const VAPID_PUBLIC = "BDOlQFa2FQRwboX7vGI7JKqUdpEijeqTB2-dQ55C9RFrh8FB3gf1jh_2bs5gMALzWFm69kie6ZrV7shS60QJxDo";

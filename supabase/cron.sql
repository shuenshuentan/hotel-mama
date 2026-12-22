-- Run this after the "ring" function is deployed. Change YOUR-PROJECT to your project's address first.
-- It looks for due reminders once a minute.
create extension if not exists pg_cron;
create extension if not exists pg_net;
insert into public.app_secrets (key, value)
  values ('cron', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
  on conflict (key) do nothing;
select cron.unschedule('hotel-ring') where exists (select 1 from cron.job where jobname = 'hotel-ring');
select cron.schedule('hotel-ring', '* * * * *', $$
  select net.http_post(
    url := 'https://YOUR-PROJECT.supabase.co/functions/v1/ring',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron', (select value from public.app_secrets where key = 'cron')),
    body := '{"kind":"due"}'::jsonb
  );
$$);

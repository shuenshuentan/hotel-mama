# Hotel Mamá

A phone app for a busy mum. She's the guest, and the app is the staff.

Everything she has to remember becomes a **door sign**: one big thing at a time, in Spanish and English.

- **Hoy:** today's signs. *Listo*, *Luego*, or *Let go*.
- **Ring:** say or type everything in one messy go. It's sorted into reminders, shopping, money, places and more.
- **Her child:** the week, swimming bag, medicine times, funny things said, useful numbers.
- **Clase:** marking piles, where each class stopped, and a closing time for work.
- **Casa:** shopping, dinner, a list to send the helper, money, where things are, what's coming up.
- **Tú:** water, lunch, ten minutes alone, and *Hoy no puedo* for the bad days.

Plain HTML, CSS and JavaScript with no build step, hosted on GitHub Pages. It works offline.

## Privacy

This repo is public, so no names or personal details belong in it. They stay on her phone, and in a private
database if one is connected. The key in `config.js` is meant to be public: the rules in `supabase/schema.sql` protect the data.

## Notifications and backup (Supabase, free plan)

1. Create a new project at supabase.com.
2. **SQL editor:** paste and run `supabase/schema.sql`.
3. **Edge Functions:** create a function called `ring`, paste `supabase/functions/ring/index.ts`, and turn off **Verify JWT**.
4. **SQL editor:** paste `supabase/cron.sql`, check the project address in it, and run it.
5. **Authentication:** turn off new sign-ups, then add one user with an email and a strong password.
6. Put the project URL and publishable key in `config.js`.
7. On the iPhone, open the site in Safari, **Share → Add to Home Screen**, open it from there, then **Tú → Ajustes**.

## Changing it

- Bump `VERSION` in `sw.js` on every change.
- `rings.js` decides when notifications go out and must follow the same rules as `fire()` in `app.js`.
- Test with `node tools/test.mjs` and `python3 tools/smoke.py`.

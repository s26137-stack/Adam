# SkillSwap

SkillSwap is a responsive neighborhood skill-trading prototype built with HTML, CSS, and vanilla JavaScript. Profiles, swap proposals, swap feedback, and user reports can use Supabase. Nine sample neighbors remain available for local demos.

## Run locally

1. Copy `supabase-config.example.js` to `supabase-config.local.js`.
2. Set `url` and `publishableKey` in the local config file. The real local config is ignored by Git.
3. Serve this folder over HTTP, for example with `python -m http.server 8000`, then open `http://localhost:8000`.

The app uses Supabase anonymous sessions, so it does not ask users to sign in with email. Each browser gets its own Supabase identity. A browser's profile and swap history are stored remotely and are not portable to another device unless a sign-in method is added.

If Supabase is not configured or unavailable, the prototype falls back to localStorage for profiles and demo swaps. Real profiles and swap requests require the migration below.

## Set up Supabase

1. In Supabase, enable **Anonymous Sign-Ins** under Authentication settings.
2. Open the SQL Editor and run [`supabase/migrations/202612030001_init_skillswap.sql`](./supabase/migrations/202612030001_init_skillswap.sql).
3. Copy the Project URL and the **publishable** (or legacy `anon`) key from Project Settings → API into `supabase-config.local.js`.
4. Never use a `service_role` or secret key in this browser app. The migration enables Row Level Security and scopes profile, swap, feedback, and report access to anonymous authenticated users.

## GitHub deployment

`supabase-config.local.js` is intentionally excluded from Git, so credentials are not committed. For a hosted deployment, configure your hosting pipeline to provide the Project URL and publishable key at build/deploy time, or add an equivalent untracked runtime config. The publishable key is designed for browser use; RLS is still required.

## Next steps

- Add email or magic-link accounts so people can access their profile from multiple devices.
- Replace static demo neighbors with a richer location search and opt-in radius.
- Add email notifications for swap proposals and responses.
- Add a moderation workflow for user reports.

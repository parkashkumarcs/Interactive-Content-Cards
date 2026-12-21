# Interactive Content Cards

Interactive Content Cards (ICC): tables, charts, comparisons, stat tiles and calculators that are shared as one link instead of a static image, video or PDF.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server at http://localhost:3000 |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Node's built-in test runner, no extra packages) |

## How it is organised

- `src/lib/cards/types.ts` — the card format (JSON). Cards are data, never user HTML.
- `src/lib/cards/validate.ts` — checks untrusted cards (editor, AI output, API) and drops unknown fields.
- `src/lib/cards/formula.ts` — safe arithmetic for calculator cards; never uses `eval`.
- `src/lib/cards/format.ts`, `scale.ts` — number formatting and chart axis ticks.
- `src/lib/cards/samples.ts` — demo cards shown on the home page.
- `src/components/cards/` — one renderer per card type, plus `CardView` (the card frame).
- `src/app/demo/[id]` — sample card pages.
- `src/lib/cards/grid.ts` — converts text pasted from Excel / Google Sheets into card data and back.
- `src/lib/data/` — all database access (owner reads and writes, cached public reads).
- `src/app/actions/` — Server Actions; each one re-checks the signed-in user.
- `src/proxy.ts` — refreshes the session and guards `/dashboard` and `/edit`.
- `src/lib/og/` — the link-preview image (1200 × 630 PNG): `layout.ts` decides what fits, `CardImage.tsx` draws it with `next/og`.
- `src/lib/ai/` — makes a card from pasted text with OpenAI: `schema.ts` is the answer format the model must follow, `generate.ts` the prompt and the API call.
- `supabase/migrations/` — database setup SQL.

Library files under `src/lib/cards`, `src/lib/og` and `src/lib/ai` import each other with `.ts` extensions so the unit tests run directly in Node.

## Pages

| Path | What it is |
|---|---|
| `/` | Home and sample gallery |
| `/login` | Email sign-in link |
| `/dashboard` | My cards: make one from text with AI, or from a template; edit, view, delete |
| `/edit/[id]` | Editor with live preview, save, publish, share |
| `/c/[code]` | Public card page (what a LinkedIn post links to) |
| `/c/[code]/og` | Preview image for a published card; the page links it with `?v=<publish time>` so a re-publish gets a fresh image |
| `/demo/[id]` | Sample cards (images at `/demo/[id]/og`) |

## Settings (`.env.local`)

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from Supabase → Project Settings → API. (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` also works.)
- `NEXT_PUBLIC_SITE_URL` — the public origin used in sign-in emails and link previews (defaults to `http://localhost:3000`).
- `OPENAI_API_KEY` — turns on "Make a card from text". Server only: never give it a `NEXT_PUBLIC_` name. Without it the feature is hidden.
- `OPENAI_MODEL` — optional; defaults to `gpt-6-luna`, OpenAI's cheapest current model.
- `AI_DAILY_LIMIT` — optional; AI cards per user per 24 hours, default 20.

The dashboard decides at build time whether to show the AI form, so restart `npm run dev` or redeploy after adding the key.

## Supabase setup

1. Check the table does not exist yet: in the SQL editor run `select to_regclass('public.cards');` — it should return `null`.
2. Run `supabase/migrations/20261221120000_create_cards.sql` in the SQL editor. It only creates new objects; it changes or deletes nothing.
3. For AI generation: check `select to_regclass('public.ai_generations');` returns `null`, then run `supabase/migrations/20261221130000_create_ai_generations.sql`. It also only creates new objects.
4. Authentication → URL Configuration: Site URL `http://localhost:3000`; add `http://localhost:3000/**` to Redirect URLs (and the production domain later).

## How publishing works

A card has a working copy (`content`) and a published copy (`published_content`). Editing never changes the public link until you publish again. Visitors read the published copy only through the `get_published_card` database function; they cannot read the table. The public page validates the stored card again before rendering it.

## How AI generation works

The creator pastes text (up to 12,000 characters) and picks a card type or lets the AI choose. The server:

1. Records the attempt with the `claim_ai_generation` database function, which refuses once the user has reached the daily limit.
2. Sends the text to OpenAI's Responses API with a strict JSON schema, so the reply always has the card's shape. `store: false` asks OpenAI not to keep it. The prompt tells the model to use only facts and figures from the text, and to return no card, with a reason, when there is nothing to build one from.
3. Converts the reply to the card format and runs `validateCard` on it, the same check as the editor's.
4. Saves it as a draft and opens it in the editor. Nothing is published until the creator publishes it.

The server log records why a generation failed, never the creator's text.

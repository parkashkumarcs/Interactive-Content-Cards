-- Interactive Content Cards: the cards table.
--
-- This migration only CREATES new objects (one table, one index, two functions,
-- one trigger and row-level-security policies). It does not alter or delete any
-- existing table or row. It fails, changing nothing, if public.cards already exists.

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('table', 'chart', 'comparison', 'stats', 'calculator')),
  title text not null check (char_length(title) between 1 and 120),
  -- The working copy the owner edits (card JSON, see src/lib/cards/types.ts).
  content jsonb not null check (octet_length(content::text) <= 262144),
  status text not null default 'draft' check (status in ('draft', 'published')),
  -- Short public code, set on first publish and kept afterwards.
  slug text unique check (slug ~ '^[A-Za-z0-9]{8,32}$'),
  -- The copy the public link shows. Changes only when the owner publishes again.
  published_content jsonb check (published_content is null or octet_length(published_content::text) <= 262144),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cards_published_has_content
    check (status = 'draft' or (slug is not null and published_content is not null))
);

create index cards_owner_updated_idx on public.cards (owner_id, updated_at desc);

create function public.cards_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger cards_set_updated_at
  before update on public.cards
  for each row execute function public.cards_set_updated_at();

-- Owners see and change only their own cards. Nobody else can read the table directly.
-- Signed-out visitors (anon) get no table access at all; signed-in users get
-- row access only through the policies below.
revoke all on public.cards from anon;
grant select, insert, update, delete on public.cards to authenticated;
alter table public.cards enable row level security;

create policy "Owners can read their cards" on public.cards
  for select to authenticated using ((select auth.uid()) = owner_id);

create policy "Owners can create cards" on public.cards
  for insert to authenticated with check ((select auth.uid()) = owner_id);

create policy "Owners can update their cards" on public.cards
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Owners can delete their cards" on public.cards
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Public links read through this function only. It returns the published copy,
-- never the owner's working copy, and nothing for unpublished cards.
create function public.get_published_card(p_slug text)
returns table (slug text, content jsonb, published_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.slug, c.published_content, c.published_at
  from public.cards c
  where c.slug = p_slug and c.status = 'published';
$$;

revoke all on function public.get_published_card(text) from public;
grant execute on function public.get_published_card(text) to anon, authenticated;

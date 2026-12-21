-- Interactive Content Cards: a log of AI card generations, used to cap each user's daily use.
--
-- This migration only CREATES new objects (one table, one index, one function).
-- It does not alter or delete any existing table or row, and it does not touch
-- public.cards. It fails, changing nothing, if public.ai_generations already exists.

create table public.ai_generations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index ai_generations_user_created_idx on public.ai_generations (user_id, created_at desc);

-- Nobody reads or writes this table directly; only the function below does.
-- Row-level security with no policies blocks every direct query.
revoke all on public.ai_generations from anon, authenticated;
alter table public.ai_generations enable row level security;

-- Records one generation for the signed-in user if they are under the limit for
-- the last 24 hours, and returns whether they were. The per-user lock makes two
-- requests at the same moment count one after the other.
--
-- The limit comes from the app server. A user who calls this function directly
-- with a bigger limit only adds rows to their own log: it does not call OpenAI,
-- and the app always passes its own limit.
create function public.claim_ai_generation(p_daily_limit integer)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  used integer;
begin
  if uid is null or p_daily_limit is null or p_daily_limit < 1 then
    return false;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_generations:' || uid::text, 0));
  select count(*) into used
  from public.ai_generations g
  where g.user_id = uid and g.created_at > now() - interval '24 hours';
  if used >= p_daily_limit then
    return false;
  end if;
  insert into public.ai_generations (user_id) values (uid);
  return true;
end;
$$;

revoke all on function public.claim_ai_generation(integer) from public;
grant execute on function public.claim_ai_generation(integer) to authenticated;

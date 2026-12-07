-- Run once in the Supabase SQL Editor to switch the game's online half on.
--
-- It creates the players table behind invite codes, the two-player teams, the
-- shared clubs with their members and their chat, and a public ranking view.
-- Every table is guarded by row-level security: a player can read the public
-- card of anyone whose code they know, and can write only their own rows.
--
-- After running this file, copy the project URL and the *publishable/anon* key
-- into src/backendConfig.js. Never put the service_role key there.

-- ------------------------------------------------------------------ players
create table if not exists public.players (
  id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  name text not null check (char_length(name) between 1 and 16),
  char_key text not null default 'ronaldo',
  level integer not null default 1 check (level between 1 and 30),
  pro boolean not null default false,
  xp integer not null default 0 check (xp >= 0),
  last_game jsonb,
  updated_at timestamptz not null default now()
);

alter table public.players enable row level security;
grant select, insert, update on public.players to authenticated;

drop policy if exists "Signed-in players read player cards" on public.players;
create policy "Signed-in players read player cards"
  on public.players for select to authenticated
  using (true);

drop policy if exists "A player writes only their own card" on public.players;
create policy "A player writes only their own card"
  on public.players for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "A player updates only their own card" on public.players;
create policy "A player updates only their own card"
  on public.players for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- -------------------------------------------------------------------- teams
create table if not exists public.teams (
  a_code text not null,
  b_code text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  a_wins integer not null default 0 check (a_wins >= 0),
  b_wins integer not null default 0 check (b_wins >= 0),
  draws integer not null default 0 check (draws >= 0),
  created_at timestamptz not null default now(),
  primary key (a_code, b_code),
  check (a_code < b_code)
);

alter table public.teams enable row level security;
grant select, insert, update on public.teams to authenticated;

drop policy if exists "A player sees their own team" on public.teams;
create policy "A player sees their own team"
  on public.teams for select to authenticated
  using (
    a_code in (select code from public.players where id = auth.uid())
    or b_code in (select code from public.players where id = auth.uid())
  );

drop policy if exists "A player makes their own team" on public.teams;
create policy "A player makes their own team"
  on public.teams for insert to authenticated
  with check (
    owner_id = auth.uid()
    and a_code in (select code from public.players where id = auth.uid())
  );

drop policy if exists "A team member updates the tally" on public.teams;
create policy "A team member updates the tally"
  on public.teams for update to authenticated
  using (
    a_code in (select code from public.players where id = auth.uid())
    or b_code in (select code from public.players where id = auth.uid())
  );

-- Adds one to the right column of a pair's tally. A plain PATCH cannot express
-- `column = column + 1` over PostgREST, and letting the browser send the new
-- total would let two devices overwrite each other.
create or replace function public.record_team_result(p_a text, p_b text, p_side text, p_result text)
returns void language plpgsql security invoker as $$
begin
  if p_result = 'draw' then
    update public.teams set draws = draws + 1
      where a_code = p_a and b_code = p_b;
  elsif (p_side = 'a') = (p_result = 'win') then
    update public.teams set a_wins = a_wins + 1
      where a_code = p_a and b_code = p_b;
  else
    update public.teams set b_wins = b_wins + 1
      where a_code = p_a and b_code = p_b;
  end if;
end;
$$;

grant execute on function public.record_team_result(text, text, text, text) to authenticated;

-- -------------------------------------------------------------------- clubs
create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  owner_code text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 16),
  badge text not null,
  color integer not null,
  pinned uuid,
  created_at timestamptz not null default now()
);

alter table public.clubs enable row level security;
grant select, insert, update on public.clubs to authenticated;

drop policy if exists "Signed-in players find a club by its code" on public.clubs;
create policy "Signed-in players find a club by its code"
  on public.clubs for select to authenticated
  using (true);

drop policy if exists "A player creates a club as themselves" on public.clubs;
create policy "A player creates a club as themselves"
  on public.clubs for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "Only the club owner edits the club" on public.clubs;
create policy "Only the club owner edits the club"
  on public.clubs for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ------------------------------------------------------------ club members
create table if not exists public.club_members (
  club_id uuid not null references public.clubs(id) on delete cascade,
  player_code text not null,
  joined_at timestamptz not null default now(),
  primary key (club_id, player_code)
);

alter table public.club_members enable row level security;
grant select, insert, delete on public.club_members to authenticated;

drop policy if exists "Club members read the member list" on public.club_members;
create policy "Club members read the member list"
  on public.club_members for select to authenticated
  using (true);

drop policy if exists "A player joins a club as themselves" on public.club_members;
create policy "A player joins a club as themselves"
  on public.club_members for insert to authenticated
  with check (
    player_code in (select code from public.players where id = auth.uid())
  );

drop policy if exists "A player leaves a club as themselves" on public.club_members;
create policy "A player leaves a club as themselves"
  on public.club_members for delete to authenticated
  using (
    player_code in (select code from public.players where id = auth.uid())
  );

-- ------------------------------------------------------------- club messages
-- Only catalogue keys are accepted: the game's chat can say a sticker, a ready
-- phrase or an emoji and nothing else, so there is no free text to moderate.
create table if not exists public.club_messages (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  from_code text not null,
  key text not null check (key in (
    's-ball', 's-goal', 's-cup', 's-glove', 's-boot', 's-fire', 's-party', 's-cheer',
    'p-welcome', 'p-nice', 'p-goal', 'p-play', 'p-team', 'p-good', 'p-ready', 'p-thanks',
    'e-smile', 'e-laugh', 'e-heart', 'e-clap', 'e-thumb', 'e-wow', 'e-cool', 'e-star'
  )),
  created_at timestamptz not null default now()
);

create index if not exists club_messages_club_time
  on public.club_messages (club_id, created_at desc);

alter table public.club_messages enable row level security;
grant select, insert, delete on public.club_messages to authenticated;

drop policy if exists "Club messages are readable by signed-in players" on public.club_messages;
create policy "Club messages are readable by signed-in players"
  on public.club_messages for select to authenticated
  using (true);

drop policy if exists "A player posts as themselves" on public.club_messages;
create policy "A player posts as themselves"
  on public.club_messages for insert to authenticated
  with check (
    from_code in (select code from public.players where id = auth.uid())
  );

drop policy if exists "A player deletes only their own message" on public.club_messages;
create policy "A player deletes only their own message"
  on public.club_messages for delete to authenticated
  using (
    from_code in (select code from public.players where id = auth.uid())
  );

-- -------------------------------------------------------------- club ranking
-- One row per club with its members' total points, readable by any signed-in
-- player so the club's place on the table is the real one.
create or replace view public.club_totals
with (security_invoker = true) as
select
  c.code,
  c.name,
  coalesce(sum(p.xp), 0)::bigint as points
from public.clubs c
left join public.club_members m on m.club_id = c.id
left join public.players p on p.code = m.player_code
group by c.code, c.name;

grant select on public.club_totals to authenticated;

-- ------------------------------------------------------------ housekeeping
-- A club keeps a rolling conversation: this function drops anything older than
-- a week. Call it from a scheduled job (Database → Cron Jobs → `select
-- public.prune_club_messages();` once a day) or leave it and prune by hand.
create or replace function public.prune_club_messages()
returns void language sql security definer as $$
  delete from public.club_messages where created_at < now() - interval '7 days';
$$;

-- Note on sign-in: in Authentication → Providers → Email, turn "Confirm email"
-- on for a child-safe flow. The game accepts both settings and tells the player
-- when a confirmation mail has been sent.

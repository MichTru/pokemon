create table if not exists public.club_profiles (
 id uuid primary key, nick text unique not null, avatar int not null
);
create table if not exists public.club_edges (
 pair text primary key, sender uuid references public.club_profiles, recipient uuid references public.club_profiles, accepted boolean default false
);
create table if not exists public.club_rooms (
 code text primary key, rev int not null, members uuid[] not null, invites uuid[] not null, state jsonb not null
);
create index if not exists club_members on public.club_rooms using gin(members);
create index if not exists club_invites on public.club_rooms using gin(invites);
alter table public.club_profiles enable row level security;
alter table public.club_edges enable row level security;
alter table public.club_rooms enable row level security;

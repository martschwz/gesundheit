-- Gesundheit: Dranbleiben leichter machen. Kann gefahrlos mehrfach ausgeführt werden.

-- Tagesampel: den Tag mit einem Tipp bewerten (gut / okay / viel)
create table if not exists public.day_ratings (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  rating text not null check (rating in ('gut', 'okay', 'viel')),
  updated_at timestamptz not null default now(),
  primary key (owner, day)
);
alter table public.day_ratings enable row level security;
drop policy if exists "nur eigene Daten" on public.day_ratings;
create policy "nur eigene Daten" on public.day_ratings for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- Persönliche Einstellungen der App (z. B. leichter oder genauer Modus)
create table if not exists public.prefs (
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  mode text not null default 'genau' check (mode in ('genau', 'leicht')),
  updated_at timestamptz not null default now()
);
alter table public.prefs enable row level security;
drop policy if exists "nur eigene Daten" on public.prefs;
create policy "nur eigene Daten" on public.prefs for all to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

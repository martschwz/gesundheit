-- Videos: Tabellen für Abos und Videos. Kann gefahrlos mehrfach ausgeführt werden.
-- Liegt im selben Supabase-Projekt wie Lernapp und Gesundheit, daher der Vorsatz "yt_".
-- Jede Zeile gehört genau einem Login (owner); Row-Level-Security zeigt nur die eigenen Daten.

-- Abonnierte Kanäle
create table if not exists public.yt_channels (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  channel_id text not null,            -- YouTube-Kanal-ID (beginnt mit UC…)
  title text not null default '',
  thumb text,                          -- Kanalbild
  category text not null default '',   -- eigene Kategorie, z. B. „Kochen“
  added_at timestamptz not null default now(),
  checked_at timestamptz,              -- zuletzt nach neuen Videos geschaut
  updated_at timestamptz not null default now(),
  primary key (owner, channel_id)
);

-- Videos mit Status: neu (aus den Abos), merken (will ich sehen), gesehen, weg (ausgeblendet)
create table if not exists public.yt_videos (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  video_id text not null,
  title text not null default '',
  channel_id text,
  channel_title text not null default '',
  published_at timestamptz,
  is_short boolean not null default false,
  status text not null default 'neu' check (status in ('neu', 'merken', 'gesehen', 'weg')),
  source text not null default 'abo' check (source in ('abo', 'link')),
  note text not null default '',
  added_at timestamptz not null default now(),
  status_at timestamptz not null default now(),  -- wann der Status zuletzt geändert wurde
  updated_at timestamptz not null default now(),
  primary key (owner, video_id)
);
create index if not exists yt_videos_status on public.yt_videos (owner, status);

do $$
declare t text;
begin
  foreach t in array array['yt_channels', 'yt_videos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "nur eigene Daten" on public.%I', t);
    execute format('create policy "nur eigene Daten" on public.%I for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid())', t);
  end loop;
end $$;

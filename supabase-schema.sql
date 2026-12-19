-- =====================================================
-- Love Proposal Website: Supabase schema
-- Supabase Dashboard > SQL Editor > New query > paste > Run
-- =====================================================

-- 1. Site settings (oru row mattum)
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  her_name text not null default 'Chellam',
  your_name text not null default '',
  start_date date,
  hero_text text default 'Naan unkitta oru mukkiyamaana vishayam sollanum...',
  letter text default '',
  proposal_question text default 'Will you be mine?',
  proposal_subtext text default '',
  yes_title text default 'Yaaaay! Nee Yes sonnadhu!',
  yes_message text default '',
  music_path text,
  passcode_hint text,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- 2. Memories (timeline)
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  story text default '',
  memory_date date,
  place text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Photos (oru memory-ku pala photos)
create table if not exists public.memory_photos (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  photo_path text not null,           -- storage bucket "memories" ulla path
  caption text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists memory_photos_memory_idx on public.memory_photos(memory_id);

-- 4. Reasons I love you
create table if not exists public.reasons (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 5. Avanga answer (neenga paakka)
create table if not exists public.proposal_responses (
  id uuid primary key default gen_random_uuid(),
  answer text not null check (answer in ('yes')),
  no_clicks int not null default 0,
  created_at timestamptz not null default now()
);

-- =====================================================
-- Row Level Security
-- Public: padikka mattum (avanga login illama paarkka)
-- Admin (neenga, login pannina user): ellam edit
-- =====================================================
alter table public.site_settings       enable row level security;
alter table public.memories            enable row level security;
alter table public.memory_photos       enable row level security;
alter table public.reasons             enable row level security;
alter table public.proposal_responses  enable row level security;

-- Explicit grants (required on newer Supabase projects)
grant usage on schema public to anon, authenticated;
grant select on public.site_settings, public.memories, public.memory_photos, public.reasons to anon, authenticated;
grant insert on public.proposal_responses to anon, authenticated;
grant all on public.site_settings, public.memories, public.memory_photos, public.reasons to authenticated;
grant select on public.proposal_responses to authenticated;

-- Public read
create policy "public read settings" on public.site_settings for select using (true);
create policy "public read memories" on public.memories      for select using (true);
create policy "public read photos"   on public.memory_photos for select using (true);
create policy "public read reasons"  on public.reasons       for select using (true);

-- Admin write
create policy "admin write settings" on public.site_settings
  for all to authenticated using (true) with check (true);
create policy "admin write memories" on public.memories
  for all to authenticated using (true) with check (true);
create policy "admin write photos" on public.memory_photos
  for all to authenticated using (true) with check (true);
create policy "admin write reasons" on public.reasons
  for all to authenticated using (true) with check (true);

-- Proposal answer: yaarum insert pannalaam, neenga mattum paarkalaam
create policy "anyone can answer" on public.proposal_responses
  for insert to anon, authenticated with check (true);
create policy "admin reads answers" on public.proposal_responses
  for select to authenticated using (true);

-- =====================================================
-- Storage bucket (photos + music)
-- =====================================================
insert into storage.buckets (id, name, public)
values ('memories', 'memories', true)
on conflict (id) do nothing;

create policy "public view memory files" on storage.objects
  for select using (bucket_id = 'memories');
create policy "admin upload memory files" on storage.objects
  for insert to authenticated with check (bucket_id = 'memories');
create policy "admin update memory files" on storage.objects
  for update to authenticated using (bucket_id = 'memories');
create policy "admin delete memory files" on storage.objects
  for delete to authenticated using (bucket_id = 'memories');

-- =====================================================
-- MUKKIYAM: Admin account create pannina piragu
-- Supabase > Authentication > Providers > Email > "Allow new users to sign up" = OFF
-- Appo neenga mattum thaan admin. Vera yaarum login pannamudiyaadhu.
-- =====================================================

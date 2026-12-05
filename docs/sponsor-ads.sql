-- Run once in the Supabase SQL Editor for sponsor uploads and safe ad rotation.
-- Public visitors can submit pending campaigns and read approved campaigns only.

create table if not exists public.sponsor_ads (
  id uuid primary key default gen_random_uuid(),
  sponsor_name text not null check (char_length(sponsor_name) between 2 and 60),
  title text not null check (char_length(title) between 3 and 90),
  message text not null default '' check (char_length(message) <= 180),
  media_path text not null unique,
  media_type text not null check (media_type in (
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm', 'video/quicktime'
  )),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.sponsor_ads enable row level security;
grant select, insert on public.sponsor_ads to anon;

drop policy if exists "Anyone reads approved sponsor ads" on public.sponsor_ads;
create policy "Anyone reads approved sponsor ads"
  on public.sponsor_ads for select to anon
  using (status = 'approved');

drop policy if exists "Anyone submits pending sponsor ads" on public.sponsor_ads;
create policy "Anyone submits pending sponsor ads"
  on public.sponsor_ads for insert to anon
  with check (status = 'pending');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sponsor-media',
  'sponsor-media',
  false,
  6291456,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 6291456,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Visitors upload sponsor submissions" on storage.objects;
create policy "Visitors upload sponsor submissions"
  on storage.objects for insert to anon
  with check (
    bucket_id = 'sponsor-media'
    and name like 'submissions/%'
  );

drop policy if exists "Visitors read approved sponsor media" on storage.objects;
create policy "Visitors read approved sponsor media"
  on storage.objects for select to anon
  using (
    bucket_id = 'sponsor-media'
    and exists (
      select 1
      from public.sponsor_ads
      where sponsor_ads.media_path = storage.objects.name
        and sponsor_ads.status = 'approved'
    )
  );

-- No public update/delete policy is intentional. Review a submission in the
-- Supabase dashboard, then approve it with the dashboard's SQL editor, e.g.:
-- update public.sponsor_ads set status = 'approved' where id = '<campaign-uuid>';

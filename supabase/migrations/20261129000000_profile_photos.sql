-- Φωτογραφίες προφίλ (έως 4). Πρώτα η κουβέντα: οι φωτογραφίες ΔΕΝ είναι το πρώτο που κρίνεται,
-- και ο χρήστης μπορεί να τις δείχνει μόνο μετά το match. Κάθε φωτογραφία έχει περιγραφή που ενέκρινε
-- ο κάτοχος (για screen readers) και σημαία «εικόνα AI» (για να το λέμε τίμια, π.χ. στα demo προφίλ).

alter table public.profiles add column photos_after_match boolean not null default false;
grant update (photos_after_match) on public.profiles to authenticated;

create table public.profile_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  position smallint not null check (position between 1 and 4),
  path text not null,
  alt text not null default '' check (length(alt) <= 300),
  ai_generated boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, position),
  check (path like user_id::text || '/%')
);

-- Βλέπω τις φωτογραφίες κάποιου: τις δικές μου πάντα· των άλλων αν βλέπω το προφίλ τους ΚΑΙ
-- (δεν τις κρύβει μέχρι το match Ή έχουμε ήδη συνομιλία = match).
create function public.can_see_photos(owner uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select owner = auth.uid()
    or (
      public.can_see_profile(owner)
      and (
        not coalesce((select photos_after_match from public.profiles where id = owner), false)
        or public.shares_conversation_with(owner)
      )
    );
$$;

create function public.can_see_photos_text(owner text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when owner ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then public.can_see_photos(owner::uuid)
    else false
  end;
$$;

revoke execute on function public.can_see_photos(uuid), public.can_see_photos_text(text) from public, anon;
grant execute on function public.can_see_photos(uuid), public.can_see_photos_text(text) to authenticated;

alter table public.profile_photos enable row level security;
create policy "photos: read if allowed" on public.profile_photos for select to authenticated
using (public.can_see_photos(user_id));
create policy "photos: insert own" on public.profile_photos for insert to authenticated
with check (user_id = auth.uid());
create policy "photos: update own" on public.profile_photos for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "photos: delete own" on public.profile_photos for delete to authenticated
using (user_id = auth.uid());
revoke all on public.profile_photos from anon;

-- Storage: private, `<userId>/<uuid>.<ext>`, έως 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "profile-photos: own upload" on storage.objects for insert to authenticated
with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "profile-photos: read if allowed" on storage.objects for select to authenticated
using (bucket_id = 'profile-photos' and public.can_see_photos_text((storage.foldername(name))[1]));
create policy "profile-photos: own delete" on storage.objects for delete to authenticated
using (bucket_id = 'profile-photos' and owner_id = auth.uid()::text);

-- Η διαγραφή λογαριασμού σβήνει και τις φωτογραφίες.
create or replace function public.my_storage_objects()
returns table (bucket_id text, name text)
language sql stable security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where o.owner_id = auth.uid()::text
    and o.bucket_id in ('voice-messages', 'avatars', 'prompt-audio', 'profile-photos');
$$;

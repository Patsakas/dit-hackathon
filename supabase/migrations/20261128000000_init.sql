-- UNIFY: αρχικό schema. Ιδιοκτησία: branch `backend`.
-- Αντιστοιχεί στους τύπους του src/lib/types.ts. Τρέχει μία φορά στο Supabase (SQL Editor ή `supabase db push`).
--
-- Αρχές (docs/communication-contract.md §4, docs/tasks/backend.md):
--  - RLS σε ΚΑΘΕ πίνακα. Το accessibility profile το βλέπει ΜΟΝΟ ο κάτοχός του (Ι3).
--  - Τα μηνύματα αποθηκεύονται ΑΥΤΟΥΣΙΑ. Το sender_id / created_at τα γράφει η βάση, όχι ο client.
--  - Καμία διάγνωση, κανένα ποσοστό αναπηρίας, καμία τοποθεσία πέρα από όνομα περιοχής.

-- ─────────────────────────────────────────────────────────────
-- Δημόσιο προφίλ (PublicProfile)
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 60),
  age integer not null check (age between 18 and 120),
  gender text,
  area text check (area is null or length(area) <= 80), -- ΜΟΝΟ όνομα περιοχής, ποτέ συντεταγμένες
  bio text check (bio is null or length(bio) <= 500),
  interests text[] not null default '{}',
  avatar_url text,
  avatar_alt text,
  communication_summary text not null default '',
  disability_note text check (disability_note is null or length(disability_note) <= 300),
  voice_id text,
  visible_in_discover boolean not null default false, -- συναίνεση: εκτός Ανακάλυψης μέχρι να το επιλέξει
  verified boolean not null default false,            -- το αλλάζει μόνο ο server (gov.gr mock / seed)
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Accessibility profile: ΙΔΙΩΤΙΚΟ (δεδομένα υγείας, άρθρο 9 GDPR)
-- ─────────────────────────────────────────────────────────────
create table public.accessibility_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  needs jsonb not null,
  prefs jsonb not null,
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(needs) = 'object' and jsonb_typeof(prefs) = 'object')
);

-- ─────────────────────────────────────────────────────────────
-- Demo λογαριασμοί (φανταστικά πρόσωπα): για το login με ένα πάτημα
-- ─────────────────────────────────────────────────────────────
create table public.demo_accounts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  slug text not null unique, -- π.χ. "demo-maria" (το id του src/lib/demo-data.ts)
  email text not null unique,
  sort_order integer not null default 0
);

-- ─────────────────────────────────────────────────────────────
-- Συνομιλίες & μηνύματα
-- ─────────────────────────────────────────────────────────────
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  pair_key text not null unique, -- "<μικρότερο uuid>:<μεγαλύτερο uuid>": ΕΝΑ conversation ανά ζεύγος
  created_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('text', 'voice')),
  text text not null check (length(trim(text)) > 0), -- Ι1: ΠΑΝΤΑ μη κενό, και στα φωνητικά
  audio_path text,  -- path στο private bucket `voice-messages`. Υπογράφεται κατά την ανάγνωση (§3.3)
  image_url text,
  image_alt text
);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at, id);

-- Η ταυτότητα του αποστολέα και η ώρα βγαίνουν από το session, ΠΟΤΕ από τον client (§3.1).
create function public.messages_set_server_fields() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id := gen_random_uuid();
  new.sender_id := auth.uid();
  new.created_at := now();
  -- Η ηχογράφηση πρέπει να ανήκει στον φάκελο ΑΥΤΗΣ της συνομιλίας.
  if new.audio_path is not null and new.audio_path not like new.conversation_id::text || '/%' then
    raise exception 'audio_path εκτός συνομιλίας';
  end if;
  return new;
end;
$$;

create trigger messages_set_server_fields
before insert on public.messages
for each row execute function public.messages_set_server_fields();

-- Τελευταίο μήνυμα ανά συνομιλία. security_invoker: σέβεται το RLS του χρήστη που ρωτάει.
create view public.conversation_last_messages
with (security_invoker = true) as
select distinct on (conversation_id) *
from public.messages
order by conversation_id, created_at desc, id desc;

-- ─────────────────────────────────────────────────────────────
-- Ασφάλεια: αποκλεισμοί & αναφορές
-- ─────────────────────────────────────────────────────────────
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (length(trim(reason)) between 1 and 1000),
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Προσβάσιμοι χώροι (P2). Φανταστικοί χώροι στο seed.
-- Μόνο συγκεκριμένα features, ΠΟΤΕ γενικό πεδίο «προσβάσιμο».
-- ─────────────────────────────────────────────────────────────
create table public.places (
  id text primary key,
  name text not null,
  category text not null check (category in ('cafe', 'restaurant', 'bar', 'cinema', 'culture', 'other')),
  area text not null,
  address text not null,
  features jsonb not null,
  verified boolean not null default false, -- μόνο από άνθρωπο ή φορέα, ποτέ από εικασία AI
  notes text
);

-- ─────────────────────────────────────────────────────────────
-- Βοηθητικές συναρτήσεις (security definer: διαβάζουν παρακάμπτοντας το RLS,
-- αλλά επιστρέφουν ΜΟΝΟ boolean για τον τρέχοντα χρήστη, για να μη γίνεται αναδρομή στα policies)
-- ─────────────────────────────────────────────────────────────
create function public.is_conversation_member(conv_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = conv_id and user_id = auth.uid()
  );
$$;

-- Ίδιο, αλλά από κείμενο (για storage paths και realtime topics). Χωρίς cast, για να μην πετάει σφάλμα.
create function public.is_conversation_member_text(conv_id text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id::text = conv_id and user_id = auth.uid()
  );
$$;

create function public.shares_conversation_with(other_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.conversation_members mine
    join public.conversation_members theirs on theirs.conversation_id = mine.conversation_id
    where mine.user_id = auth.uid() and theirs.user_id = other_id
  );
$$;

-- Με έχει μπλοκάρει ο `other_id`; (ο ίδιος ο πίνακας blocks δεν φαίνεται στον μπλοκαρισμένο)
create function public.is_blocked_by(other_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks where blocker_id = other_id and blocked_id = auth.uid()
  );
$$;

-- Μπορώ να στείλω σε αυτή τη συνομιλία; Μέλος ΚΑΙ κανένα άλλο μέλος δεν με έχει μπλοκάρει.
create function public.can_send_to(conv_id uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.is_conversation_member(conv_id)
    and not exists (
      select 1
      from public.conversation_members m
      join public.blocks b on b.blocker_id = m.user_id and b.blocked_id = auth.uid()
      where m.conversation_id = conv_id
    );
$$;

-- ─────────────────────────────────────────────────────────────
-- RPCs
-- ─────────────────────────────────────────────────────────────

-- Demo login: λίστα demo λογαριασμών ΠΡΙΝ τη σύνδεση (anon). Μόνο δημόσια προφίλ φανταστικών προσώπων.
create function public.list_demo_accounts()
returns table (profile public.profiles, email text)
language sql stable security definer
set search_path = ''
as $$
  select p, d.email
  from public.demo_accounts d
  join public.profiles p on p.id = d.user_id
  order by d.sort_order;
$$;

-- Ένα μοναδικό conversation ανά ζεύγος. Ατομικό (ON CONFLICT), χωρίς race ανάμεσα σε 2 συσκευές.
create function public.get_or_create_conversation(other_user_id uuid) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  key text;
  conv_id uuid;
begin
  if me is null then raise exception 'not authenticated'; end if;
  if other_user_id = me then raise exception 'cannot start a conversation with yourself'; end if;

  key := least(me::text, other_user_id::text) || ':' || greatest(me::text, other_user_id::text);
  select id into conv_id from public.conversations where pair_key = key;
  if conv_id is not null then return conv_id; end if;

  -- Νέα συνομιλία μόνο με κάποιον που ΔΕΧΕΤΑΙ να φαίνεται στην Ανακάλυψη και δεν με έχει μπλοκάρει.
  -- (αλλιώς θα μπορούσε κανείς να «ξεκλειδώσει» ένα κρυφό προφίλ με ένα τυχαίο uuid)
  if not exists (select 1 from public.profiles where id = other_user_id and visible_in_discover) then
    raise exception 'user not available';
  end if;
  if exists (select 1 from public.blocks where blocker_id = other_user_id and blocked_id = me) then
    raise exception 'user not available';
  end if;

  insert into public.conversations (pair_key) values (key)
  on conflict (pair_key) do nothing
  returning id into conv_id;

  if conv_id is null then
    -- Η άλλη συσκευή το δημιούργησε ταυτόχρονα.
    select id into conv_id from public.conversations where pair_key = key;
  else
    insert into public.conversation_members (conversation_id, user_id)
    values (conv_id, me), (conv_id, other_user_id);
  end if;

  return conv_id;
end;
$$;

-- Δικαίωμα διαγραφής (GDPR, P1): σβήνει (μέσω cascade) profile, accessibility profile, μηνύματα, blocks, reports.
-- TODO: τα αρχεία στο Storage (ηχογραφήσεις, avatar) δεν σβήνονται από cascade, θέλουν καθάρισμα από server route.
create function public.delete_my_account() returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.list_demo_accounts() to anon, authenticated;
grant execute on function
  public.is_conversation_member(uuid),
  public.is_conversation_member_text(text),
  public.shares_conversation_with(uuid),
  public.is_blocked_by(uuid),
  public.can_send_to(uuid),
  public.get_or_create_conversation(uuid),
  public.delete_my_account()
to authenticated;

-- ─────────────────────────────────────────────────────────────
-- RLS: σε ΚΑΘΕ πίνακα
-- ─────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.accessibility_profiles enable row level security;
alter table public.demo_accounts enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.places enable row level security;

-- profiles: ο εαυτός μου · αλλιώς, αν δεν με έχει μπλοκάρει: όσοι έχουμε κοινή συνομιλία ή είναι στην Ανακάλυψη
create policy "profiles: read" on public.profiles for select to authenticated
using (
  id = auth.uid()
  or (
    not public.is_blocked_by(id)
    and (visible_in_discover or public.shares_conversation_with(id))
  )
);
create policy "profiles: update own" on public.profiles for update to authenticated
using (id = auth.uid()) with check (id = auth.uid());
-- Ο χρήστης ΔΕΝ αλλάζει id/verified: δικαίωμα UPDATE μόνο στις υπόλοιπες στήλες.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (
  display_name, age, gender, area, bio, interests, avatar_url, avatar_alt,
  communication_summary, disability_note, voice_id, visible_in_discover
) on public.profiles to authenticated;

-- accessibility_profiles: ΜΟΝΟ ο κάτοχος. Κανείς άλλος, ποτέ (Ι3).
create policy "a11y: read own" on public.accessibility_profiles for select to authenticated
using (user_id = auth.uid());
create policy "a11y: insert own" on public.accessibility_profiles for insert to authenticated
with check (user_id = auth.uid());
create policy "a11y: update own" on public.accessibility_profiles for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "a11y: delete own" on public.accessibility_profiles for delete to authenticated
using (user_id = auth.uid());
revoke all on public.accessibility_profiles from anon;

-- demo_accounts: μόνο μέσω της list_demo_accounts() (κανένα policy = κανένα direct access)
revoke all on public.demo_accounts from anon, authenticated;

-- conversations / members: μόνο τα μέλη. Δημιουργία ΜΟΝΟ μέσω get_or_create_conversation().
create policy "conversations: members read" on public.conversations for select to authenticated
using (public.is_conversation_member(id));
create policy "members: members read" on public.conversation_members for select to authenticated
using (public.is_conversation_member(conversation_id));
revoke insert, update, delete on public.conversations, public.conversation_members from anon, authenticated;

-- messages: μόνο τα μέλη διαβάζουν. INSERT μόνο μέλος που δεν έχει μπλοκαριστεί. Αμετάβλητα μετά την αποστολή.
create policy "messages: members read" on public.messages for select to authenticated
using (public.is_conversation_member(conversation_id));
create policy "messages: members send" on public.messages for insert to authenticated
with check (sender_id = auth.uid() and public.can_send_to(conversation_id));
revoke update, delete on public.messages from anon, authenticated;
revoke all on public.messages from anon;

-- blocks: βλέπω/φτιάχνω/αναιρώ μόνο τους δικούς μου αποκλεισμούς
create policy "blocks: own read" on public.blocks for select to authenticated
using (blocker_id = auth.uid());
create policy "blocks: own insert" on public.blocks for insert to authenticated
with check (blocker_id = auth.uid());
create policy "blocks: own delete" on public.blocks for delete to authenticated
using (blocker_id = auth.uid());

-- reports: μόνο καταχώριση. Τις διαβάζει μόνο η ομάδα (service role / dashboard).
create policy "reports: insert own" on public.reports for insert to authenticated
with check (reporter_id = auth.uid());

-- places: δημόσια πληροφορία, μόνο ανάγνωση
create policy "places: read" on public.places for select to anon, authenticated using (true);
revoke insert, update, delete on public.places from anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Realtime
-- ─────────────────────────────────────────────────────────────
-- Νέα μηνύματα μέσω postgres_changes (το Realtime εφαρμόζει το RLS του κάθε συνδρομητή).
alter publication supabase_realtime add table public.messages;

-- Live rooms: private Broadcast/Presence κανάλια `live:<conversationId>`, μόνο για τα μέλη.
create policy "live: members receive" on realtime.messages for select to authenticated
using (
  realtime.messages.extension in ('broadcast', 'presence')
  and (select realtime.topic()) like 'live:%'
  and public.is_conversation_member_text(substring((select realtime.topic()) from 6))
);
create policy "live: members send" on realtime.messages for insert to authenticated
with check (
  realtime.messages.extension in ('broadcast', 'presence')
  and (select realtime.topic()) like 'live:%'
  and public.is_conversation_member_text(substring((select realtime.topic()) from 6))
);

-- ─────────────────────────────────────────────────────────────
-- Storage
-- ─────────────────────────────────────────────────────────────
-- Ηχογραφήσεις: PRIVATE bucket, path `<conversationId>/<uuid>.<ext>`, μόνο τα μέλη (§3.3).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice-messages', 'voice-messages', false, 10485760,
        array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'])
on conflict (id) do nothing;

create policy "voice: members upload" on storage.objects for insert to authenticated
with check (
  bucket_id = 'voice-messages'
  and public.is_conversation_member_text((storage.foldername(name))[1])
);
create policy "voice: members listen" on storage.objects for select to authenticated
using (
  bucket_id = 'voice-messages'
  and public.is_conversation_member_text((storage.foldername(name))[1])
);

-- Avatars (P1): δημόσια ανάγνωσης, ο καθένας γράφει μόνο στον φάκελό του `<userId>/...`, έως 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "avatars: own upload" on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: own update" on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: own delete" on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

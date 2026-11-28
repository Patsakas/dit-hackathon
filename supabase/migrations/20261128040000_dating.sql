-- Γνωριμίες «πρώτα η κουβέντα»: απαντήσεις σε ερωτήσεις προφίλ, πρόθεση, like σε απάντηση με σχόλιο,
-- και ΑΜΟΙΒΑΙΟ match πριν από κάθε συνομιλία (μηχανισμός ασφάλειας: κανείς δεν σου γράφει αν δεν το θέλεις).
-- Το σχόλιο του like γίνεται το πρώτο μήνυμα και περνάει από τη Γέφυρα όπως κάθε μήνυμα.

-- ─────────────────────────────────────────────────────────────
-- Απαντήσεις στις ερωτήσεις του προφίλ (έως 3). Κείμενο ΠΑΝΤΑ (για φωνή: η επιβεβαιωμένη μεταγραφή).
-- ─────────────────────────────────────────────────────────────
create table public.prompt_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  prompt_id text not null check (prompt_id in ('saturday', 'together', 'laugh', 'learn', 'place')),
  kind text not null check (kind in ('text', 'voice')),
  text text not null check (length(trim(text)) between 1 and 300),
  audio_path text, -- private bucket `prompt-audio`, `<userId>/<uuid>.<ext>`· υπογράφεται κατά την ανάγνωση
  updated_at timestamptz not null default now(),
  unique (user_id, position),
  unique (user_id, prompt_id),
  check (audio_path is null or audio_path like user_id::text || '/%')
);

-- ─────────────────────────────────────────────────────────────
-- Πρόθεση: ΙΔΙΩΤΙΚΟΣ πίνακας. Οι άλλοι βλέπουν μόνο μέσω intents_of():
-- «Φιλία» και «Σχέση» όπως είναι, «Οικειότητα» ΜΟΝΟ αν την έχουν επιλέξει και οι δύο.
-- ─────────────────────────────────────────────────────────────
create table public.user_intents (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  friendship boolean not null default false,
  relationship boolean not null default false,
  intimacy boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Likes: ΜΟΝΟ μέσω send_like() (κανένα άμεσο δικαίωμα). Ένα ανά ζεύγος και κατεύθυνση.
-- ─────────────────────────────────────────────────────────────
create table public.likes (
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  answer_id uuid references public.prompt_answers (id) on delete set null,
  comment text check (comment is null or length(comment) between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index likes_to_idx on public.likes (to_id);

-- ─────────────────────────────────────────────────────────────
-- Ένας κανόνας ορατότητας προφίλ για όλα (προφίλ, απαντήσεις, ηχογραφήσεις απαντήσεων):
-- ο εαυτός μου · αλλιώς, αν δεν με έχει μπλοκάρει: στην Ανακάλυψη, ή κοινή συνομιλία, ή μου έκανε like.
-- ─────────────────────────────────────────────────────────────
create function public.can_see_profile(other uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select other = auth.uid()
    or (
      not public.is_blocked_by(other)
      and (
        exists (select 1 from public.profiles where id = other and visible_in_discover)
        or public.shares_conversation_with(other)
        or exists (select 1 from public.likes where from_id = other and to_id = auth.uid())
      )
    );
$$;

-- Ίδιο, από κείμενο (storage paths). Το cast γίνεται μόνο αν μοιάζει με uuid.
create function public.can_see_profile_text(other text) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when other ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then public.can_see_profile(other::uuid)
    else false
  end;
$$;

drop policy "profiles: read" on public.profiles;
create policy "profiles: read" on public.profiles for select to authenticated
using (public.can_see_profile(id));

-- Ο αποστολέας ενός μηνύματος βγαίνει από το session. ΜΟΝΟ η send_like() (security definer) γράφει
-- τα σχόλια των δύο πλευρών ως πρώτα μηνύματα, με σημαία που ισχύει μόνο μέσα στη δική της συναλλαγή.
-- clock_timestamp(): διαφορετική ώρα ανά γραμμή, ώστε τα σχόλια να μένουν με τη σειρά που γράφτηκαν.
create or replace function public.messages_set_server_fields() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id := gen_random_uuid();
  if coalesce(current_setting('unify.trusted_sender', true), '') <> 'on' then
    new.sender_id := auth.uid();
  end if;
  new.created_at := clock_timestamp();
  if new.audio_path is not null and new.audio_path not like new.conversation_id::text || '/%' then
    raise exception 'audio_path εκτός συνομιλίας';
  end if;
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- RPCs
-- ─────────────────────────────────────────────────────────────
create function public.intents_of(other uuid) returns text[]
language plpgsql stable security definer
set search_path = ''
as $$
declare
  theirs public.user_intents;
  mine_intimacy boolean;
  result text[] := '{}';
begin
  if auth.uid() is null or not public.can_see_profile(other) then return result; end if;
  select * into theirs from public.user_intents where user_id = other;
  if not found then return result; end if;
  if theirs.friendship then result := array_append(result, 'friendship'); end if;
  if theirs.relationship then result := array_append(result, 'relationship'); end if;
  if theirs.intimacy then
    if other = auth.uid() then
      result := array_append(result, 'intimacy');
    else
      select intimacy into mine_intimacy from public.user_intents where user_id = auth.uid();
      if coalesce(mine_intimacy, false) then result := array_append(result, 'intimacy'); end if;
    end if;
  end if;
  return result;
end;
$$;

create function public.pair_key(a uuid, b uuid) returns text
language sql immutable
set search_path = ''
as $$ select least(a::text, b::text) || ':' || greatest(a::text, b::text); $$;

-- Like (σε απάντηση ή στο προφίλ), με προαιρετικό σχόλιο. Αν είναι αμοιβαίο: match → νέα συνομιλία,
-- με τα σχόλια των δύο ως πρώτα μηνύματα (με τη σειρά των likes).
create function public.send_like(to_user uuid, answer uuid default null, comment text default null) returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  note text := nullif(trim(coalesce(comment, '')), '');
  key text;
  conv uuid;
begin
  if me is null then raise exception 'not authenticated'; end if;
  if to_user = me then raise exception 'cannot like yourself'; end if;
  if not public.can_see_profile(to_user)
     or exists (select 1 from public.blocks where blocker_id = me and blocked_id = to_user) then
    raise exception 'user not available';
  end if;
  if note is not null and length(note) > 500 then raise exception 'comment too long'; end if;
  if answer is not null and not exists (select 1 from public.prompt_answers where id = answer and user_id = to_user) then
    raise exception 'answer not found';
  end if;

  key := public.pair_key(me, to_user);
  select id into conv from public.conversations where pair_key = key;
  if conv is not null then return json_build_object('matched', true, 'conversation_id', conv); end if;

  insert into public.likes (from_id, to_id, answer_id, comment) values (me, to_user, answer, note)
  on conflict (from_id, to_id) do update
    set answer_id = coalesce(excluded.answer_id, public.likes.answer_id),
        comment = coalesce(excluded.comment, public.likes.comment);

  if not exists (select 1 from public.likes where from_id = to_user and to_id = me) then
    return json_build_object('matched', false);
  end if;

  insert into public.conversations (pair_key) values (key)
  on conflict (pair_key) do nothing
  returning id into conv;
  if conv is null then
    select id into conv from public.conversations where pair_key = key;
    return json_build_object('matched', true, 'conversation_id', conv);
  end if;

  insert into public.conversation_members (conversation_id, user_id) values (conv, me), (conv, to_user);

  perform set_config('unify.trusted_sender', 'on', true);
  insert into public.messages (conversation_id, sender_id, kind, text)
  select conv, l.from_id, 'text', l.comment
  from public.likes l
  where ((l.from_id = me and l.to_id = to_user) or (l.from_id = to_user and l.to_id = me))
    and l.comment is not null
  order by l.created_at;
  perform set_config('unify.trusted_sender', 'off', true);

  return json_build_object('matched', true, 'conversation_id', conv);
end;
$$;

-- Η κατάσταση ανάμεσα σε μένα και τον `other`: έχω κάνει like; μου έχει κάνει; υπάρχει ήδη συνομιλία;
create function public.like_state(other uuid) returns json
language sql stable security definer
set search_path = ''
as $$
  select json_build_object(
    'i_liked', exists (select 1 from public.likes where from_id = auth.uid() and to_id = other),
    'liked_me', (
      select json_build_object('answer_id', l.answer_id, 'prompt_id', a.prompt_id, 'answer_text', a.text,
                               'comment', l.comment, 'created_at', l.created_at)
      from public.likes l left join public.prompt_answers a on a.id = l.answer_id
      where l.from_id = other and l.to_id = auth.uid()
    ),
    'conversation_id', (
      select c.id from public.conversations c
      where c.pair_key = public.pair_key(auth.uid(), other) and public.is_conversation_member(c.id)
    )
  )
  where auth.uid() is not null and public.can_see_profile(other);
$$;

-- «Σου έκαναν like»: μόνο όσα δεν έγιναν ακόμα match και χωρίς αποκλεισμό από καμία πλευρά.
create function public.list_likes_for_me()
returns table (from_id uuid, answer_id uuid, prompt_id text, answer_text text, comment text, created_at timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select l.from_id, l.answer_id, a.prompt_id, a.text, l.comment, l.created_at
  from public.likes l
  left join public.prompt_answers a on a.id = l.answer_id
  where l.to_id = auth.uid()
    and not exists (select 1 from public.conversations c where c.pair_key = public.pair_key(l.from_id, l.to_id))
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = l.from_id)
         or (b.blocker_id = l.from_id and b.blocked_id = auth.uid())
    )
  order by l.created_at desc;
$$;

-- Συνομιλία ΜΟΝΟ μετά από match (ή αν υπάρχει ήδη). Τη νέα συνομιλία τη φτιάχνει κανονικά η send_like().
create or replace function public.get_or_create_conversation(other_user_id uuid) returns uuid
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

  key := public.pair_key(me, other_user_id);
  select id into conv_id from public.conversations where pair_key = key;
  if conv_id is not null then
    if not public.is_conversation_member(conv_id) then raise exception 'user not available'; end if;
    return conv_id;
  end if;

  if not (exists (select 1 from public.likes where from_id = me and to_id = other_user_id)
          and exists (select 1 from public.likes where from_id = other_user_id and to_id = me)) then
    raise exception 'no match yet';
  end if;
  if exists (select 1 from public.blocks
             where (blocker_id = other_user_id and blocked_id = me) or (blocker_id = me and blocked_id = other_user_id)) then
    raise exception 'user not available';
  end if;

  insert into public.conversations (pair_key) values (key)
  on conflict (pair_key) do nothing
  returning id into conv_id;
  if conv_id is null then
    select id into conv_id from public.conversations where pair_key = key;
  else
    insert into public.conversation_members (conversation_id, user_id) values (conv_id, me), (conv_id, other_user_id);
  end if;
  return conv_id;
end;
$$;

-- Η διαγραφή λογαριασμού σβήνει και τις ηχογραφημένες απαντήσεις.
create or replace function public.my_storage_objects()
returns table (bucket_id text, name text)
language sql stable security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where o.owner_id = auth.uid()::text
    and o.bucket_id in ('voice-messages', 'avatars', 'prompt-audio');
$$;

revoke execute on function
  public.can_see_profile(uuid), public.can_see_profile_text(text), public.intents_of(uuid),
  public.pair_key(uuid, uuid), public.send_like(uuid, uuid, text), public.like_state(uuid),
  public.list_likes_for_me()
from public, anon;
grant execute on function
  public.can_see_profile(uuid), public.can_see_profile_text(text), public.intents_of(uuid),
  public.pair_key(uuid, uuid), public.send_like(uuid, uuid, text), public.like_state(uuid),
  public.list_likes_for_me()
to authenticated;

-- ─────────────────────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────────────────────
alter table public.prompt_answers enable row level security;
alter table public.user_intents enable row level security;
alter table public.likes enable row level security;

create policy "answers: read if profile visible" on public.prompt_answers for select to authenticated
using (public.can_see_profile(user_id));
create policy "answers: insert own" on public.prompt_answers for insert to authenticated
with check (user_id = auth.uid());
create policy "answers: update own" on public.prompt_answers for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "answers: delete own" on public.prompt_answers for delete to authenticated
using (user_id = auth.uid());
revoke all on public.prompt_answers from anon;

create policy "intents: own read" on public.user_intents for select to authenticated using (user_id = auth.uid());
create policy "intents: own insert" on public.user_intents for insert to authenticated with check (user_id = auth.uid());
create policy "intents: own update" on public.user_intents for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.user_intents from anon;

-- likes: κανένα policy και κανένα δικαίωμα = μόνο μέσω των RPCs.
revoke all on public.likes from anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Storage: ηχογραφημένες απαντήσεις (private), τις ακούει όποιος βλέπει το προφίλ
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prompt-audio', 'prompt-audio', false, 5242880,
        array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'])
on conflict (id) do nothing;

create policy "prompt-audio: own upload" on storage.objects for insert to authenticated
with check (bucket_id = 'prompt-audio' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "prompt-audio: listen if profile visible" on storage.objects for select to authenticated
using (bucket_id = 'prompt-audio' and public.can_see_profile_text((storage.foldername(name))[1]));
create policy "prompt-audio: own delete" on storage.objects for delete to authenticated
using (bucket_id = 'prompt-audio' and owner_id = auth.uid()::text);

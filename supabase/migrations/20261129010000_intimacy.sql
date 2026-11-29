-- «Έρωτας · 18+»: αμοιβαία κοινοποίηση ορίων και sex chat, ΜΟΝΟ με ρητή αμοιβαία συναίνεση.
-- Δεδομένα υγείας και σεξουαλικής ζωής (GDPR άρθρο 9): ελάχιστα, ιδιωτικά, ανακλήσιμα με ένα πάτημα.
--
-- Κανόνες (επιβάλλονται εδώ, όχι μόνο στο UI):
--  - Ενεργό ΜΟΝΟ αν: υπάρχει συνομιλία (match), και οι δύο είναι 18+, και κανείς δεν έχει μπλοκάρει τον άλλον,
--    και ΚΑΙ οι δύο έχουν δώσει συναίνεση.
--  - Δεν αποκαλύπτουμε αν ο άλλος έχει ήδη συναινέσει (όχι πίεση): μόνο «ενεργό» ή «όχι ακόμα».
--  - Ανάκληση = η πρόσβαση κόβεται αμέσως ΚΑΙ τα μηνύματα του sex chat σβήνονται για πάντα (και για τους δύο).

-- Τα όριά μου (χάρτης σώματος). Ιδιωτικό: ο κάτοχος μόνο. Οι άλλοι μόνο μέσω boundaries_of() με αμοιβαία συναίνεση.
create table public.boundaries (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  map jsonb not null default '{}' check (jsonb_typeof(map) = 'object'),
  updated_at timestamptz not null default now()
);

-- «Θέλω» προς ένα συγκεκριμένο άτομο.
create table public.intimacy_consents (
  from_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);

create table public.intimate_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'voice')),
  text text not null check (length(trim(text)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index intimate_messages_conv_idx on public.intimate_messages (conversation_id, created_at);

-- Ο αποστολέας και η ώρα από το session (όπως στα κανονικά μηνύματα).
create function public.intimate_messages_server_fields() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id := gen_random_uuid();
  new.sender_id := auth.uid();
  new.created_at := clock_timestamp();
  return new;
end;
$$;
create trigger intimate_messages_server_fields
before insert on public.intimate_messages
for each row execute function public.intimate_messages_server_fields();

-- Το άλλο μέλος μιας συνομιλίας (για τον τρέχοντα χρήστη).
create function public.conversation_partner(conv uuid) returns uuid
language sql stable security definer
set search_path = ''
as $$
  select m.user_id from public.conversation_members m
  where m.conversation_id = conv and m.user_id <> auth.uid() and public.is_conversation_member(conv)
  limit 1;
$$;

-- Είναι ενεργό ανάμεσα σε μένα και τον other; (όλοι οι όροι μαζί)
create function public.intimacy_active(other uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and public.shares_conversation_with(other)
    and (select age from public.profiles where id = auth.uid()) >= 18
    and (select age from public.profiles where id = other) >= 18
    and not exists (
      select 1 from public.blocks
      where (blocker_id = auth.uid() and blocked_id = other) or (blocker_id = other and blocked_id = auth.uid())
    )
    and exists (select 1 from public.intimacy_consents where from_id = auth.uid() and to_id = other)
    and exists (select 1 from public.intimacy_consents where from_id = other and to_id = auth.uid());
$$;

create function public.intimacy_active_in(conv uuid) returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.intimacy_active(public.conversation_partner(conv)), false);
$$;

-- Η κατάσταση για το UI. ΔΕΝ λέει αν ο άλλος έχει ήδη συναινέσει (μόνο «ενεργό»).
create function public.intimacy_state(other uuid) returns json
language sql stable security definer
set search_path = ''
as $$
  select json_build_object(
    'i_consented', exists (select 1 from public.intimacy_consents where from_id = auth.uid() and to_id = other),
    'active', public.intimacy_active(other),
    'eligible', public.shares_conversation_with(other)
      and (select age from public.profiles where id = auth.uid()) >= 18
      and (select age from public.profiles where id = other) >= 18
  );
$$;

-- «Θέλω» / ανάκληση. Η ανάκληση σβήνει ΑΜΕΣΑ τα μηνύματα του sex chat της συνομιλίας (και για τους δύο).
create function public.set_intimacy_consent(other uuid, consent boolean) returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not authenticated'; end if;
  if consent then
    if not public.shares_conversation_with(other) then raise exception 'no match'; end if;
    if (select age from public.profiles where id = me) < 18 or (select age from public.profiles where id = other) < 18 then
      raise exception 'adults only';
    end if;
    insert into public.intimacy_consents (from_id, to_id) values (me, other) on conflict do nothing;
  else
    delete from public.intimacy_consents where from_id = me and to_id = other;
    delete from public.intimate_messages
    where conversation_id in (
      select c.id from public.conversations c where c.pair_key = public.pair_key(me, other)
    );
  end if;
  return public.intimacy_state(other);
end;
$$;

-- Τα όρια του άλλου: ΜΟΝΟ με ενεργή αμοιβαία συναίνεση.
create function public.boundaries_of(other uuid) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select case when public.intimacy_active(other) then (select map from public.boundaries where user_id = other) end;
$$;

revoke execute on function
  public.conversation_partner(uuid), public.intimacy_active(uuid), public.intimacy_active_in(uuid),
  public.intimacy_state(uuid), public.set_intimacy_consent(uuid, boolean), public.boundaries_of(uuid)
from public, anon;
grant execute on function
  public.conversation_partner(uuid), public.intimacy_active(uuid), public.intimacy_active_in(uuid),
  public.intimacy_state(uuid), public.set_intimacy_consent(uuid, boolean), public.boundaries_of(uuid)
to authenticated;

alter table public.boundaries enable row level security;
alter table public.intimacy_consents enable row level security;
alter table public.intimate_messages enable row level security;

create policy "boundaries: own read" on public.boundaries for select to authenticated using (user_id = auth.uid());
create policy "boundaries: own insert" on public.boundaries for insert to authenticated with check (user_id = auth.uid());
create policy "boundaries: own update" on public.boundaries for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "boundaries: own delete" on public.boundaries for delete to authenticated using (user_id = auth.uid());
revoke all on public.boundaries from anon;

-- Συναινέσεις: μόνο μέσω set_intimacy_consent() (καμία άμεση πρόσβαση: κανείς δεν «βλέπει» τη συναίνεση του άλλου).
revoke all on public.intimacy_consents from anon, authenticated;

-- Sex chat: μόνο τα μέλη, και μόνο όσο είναι ενεργή η αμοιβαία συναίνεση.
create policy "intimate: read when active" on public.intimate_messages for select to authenticated
using (public.is_conversation_member(conversation_id) and public.intimacy_active_in(conversation_id));
create policy "intimate: send when active" on public.intimate_messages for insert to authenticated
with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id) and public.intimacy_active_in(conversation_id));
revoke update, delete on public.intimate_messages from authenticated;
revoke all on public.intimate_messages from anon;

alter publication supabase_realtime add table public.intimate_messages;

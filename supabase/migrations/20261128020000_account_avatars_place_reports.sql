-- P1/P2: διαγραφή λογαριασμού χωρίς ορφανά αρχεία, καθάρισμα avatars, αναφορά προβλήματος σε χώρο.

-- ─────────────────────────────────────────────────────────────
-- Storage: ο καθένας σβήνει ΜΟΝΟ ό,τι ανέβασε ο ίδιος
-- (για τη διαγραφή λογαριασμού: οι ηχογραφήσεις του δεν μένουν ορφανές όταν σβηστούν τα μηνύματά του)
-- ─────────────────────────────────────────────────────────────
create policy "voice: own delete" on storage.objects for delete to authenticated
using (bucket_id = 'voice-messages' and owner_id = auth.uid()::text);

-- Τα δικά μου αρχεία (ηχογραφήσεις + avatars), για να τα σβήσει ο client πριν από τη διαγραφή του λογαριασμού.
-- Επιστρέφει μόνο paths του τρέχοντος χρήστη.
create function public.my_storage_objects()
returns table (bucket_id text, name text)
language sql stable security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where o.owner_id = auth.uid()::text
    and o.bucket_id in ('voice-messages', 'avatars');
$$;

revoke execute on function public.my_storage_objects() from public, anon;
grant execute on function public.my_storage_objects() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- «Ανέφερε πρόβλημα στον χώρο» (π.χ. χαλασμένος ανελκυστήρας, έργα στην είσοδο)
-- Τις διαβάζει μόνο η ομάδα (dashboard / service role). Ο χώρος ΔΕΝ αλλάζει αυτόματα σε «μη επαληθευμένο»:
-- το αποφασίζει άνθρωπος αφού ελέγξει.
-- ─────────────────────────────────────────────────────────────
create table public.place_reports (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references public.places (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  description text not null check (length(trim(description)) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.place_reports enable row level security;

create policy "place_reports: insert own" on public.place_reports for insert to authenticated
with check (reporter_id = auth.uid());
revoke all on public.place_reports from anon;
revoke select, update, delete on public.place_reports from authenticated;

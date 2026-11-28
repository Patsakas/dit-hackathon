-- P2 · «Ταιριάζει και στους δύο» (docs/tasks/backend.md, docs/accessibility-rules.md §6).
-- Επιστρέφει ΜΟΝΟ τη λίστα των χώρων που ταιριάζουν και στους δύο χρήστες.
-- Ποτέ ποιο χαρακτηριστικό χρειάζεται ο άλλος, ποτέ τις ανάγκες του.

-- Ίδια αντιστοίχιση με το src/features/data/place-matching.ts (αν αλλάξει το ένα, αλλάζει και το άλλο).
create function public.place_fits_needs(features jsonb, needs jsonb) returns boolean
language sql immutable
set search_path = ''
as $$
  select
    (coalesce(needs->>'mobility', 'none') <> 'wheelchair'
      or (coalesce((features->>'stepFreeEntrance')::boolean, false)
          and coalesce((features->>'wideSpace')::boolean, false)
          and coalesce((features->>'accessibleToilet')::boolean, false)))
    and (coalesce(needs->>'mobility', 'none') <> 'limited'
      or coalesce((features->>'stepFreeEntrance')::boolean, false))
    and (coalesce(needs->>'vision', 'none') <> 'blind'
      or coalesce((features->>'tactileOrBraille')::boolean, false))
    and (coalesce(needs->>'hearing', 'none') <> 'deaf'
      or coalesce((features->>'visualService')::boolean, false))
    and (coalesce(needs->>'hearing', 'none') <> 'hard_of_hearing'
      or coalesce((features->>'quiet')::boolean, false))
    and (coalesce(needs->>'speech', 'none') <> 'non_speaking'
      or coalesce((features->>'visualService')::boolean, false));
$$;

-- Security definer: διαβάζει το accessibility profile του άλλου ΜΕΣΑ στη βάση, χωρίς να το επιστρέφει.
-- Μόνο για άτομα με τα οποία έχω ήδη συνομιλία (όχι για τυχαίους), και όχι αν υπάρχει αποκλεισμός.
create function public.places_for_pair(other_user_id uuid)
returns setof public.places
language plpgsql stable security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_needs jsonb;
  their_needs jsonb;
begin
  if me is null then raise exception 'not authenticated'; end if;
  if not public.shares_conversation_with(other_user_id)
     or exists (
       select 1 from public.blocks
       where (blocker_id = me and blocked_id = other_user_id)
          or (blocker_id = other_user_id and blocked_id = me)
     ) then
    raise exception 'user not available';
  end if;

  select needs into my_needs from public.accessibility_profiles where user_id = me;
  select needs into their_needs from public.accessibility_profiles where user_id = other_user_id;

  return query
    select p.*
    from public.places p
    where public.place_fits_needs(p.features, coalesce(my_needs, '{}'::jsonb))
      and public.place_fits_needs(p.features, coalesce(their_needs, '{}'::jsonb))
    order by p.name;
end;
$$;

revoke execute on function public.place_fits_needs(jsonb, jsonb), public.places_for_pair(uuid) from public, anon;
grant execute on function public.place_fits_needs(jsonb, jsonb), public.places_for_pair(uuid) to authenticated;

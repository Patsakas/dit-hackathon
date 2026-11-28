-- Το Storage χρειάζεται SELECT policy για list() και remove() (το DELETE επιστρέφει τις γραμμές που σβήστηκαν).
-- Χωρίς αυτό, ο χρήστης δεν μπορούσε να σβήσει τις δικές του παλιές φωτογραφίες ούτε στη διαγραφή λογαριασμού.
-- Η δημόσια ανάγνωση των avatars (public URL) δεν εξαρτάται από αυτό: εδώ βλέπω μόνο τον ΔΙΚΟ μου φάκελο.
create policy "avatars: own list" on storage.objects for select to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

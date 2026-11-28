# Πώς γράφτηκε το demo

1. Τοπική ένωση των branches (χωρίς push), σε ξεχωριστό φάκελο:
   `git worktree add --detach <φάκελος> origin/main`, μετά `git merge origin/backend origin/ai-bridge origin/frontend`,
   `npm ci`, `npm run build`, `npx next start -p 3200`.
2. `node demo.mjs rehearse` → πρόβα με screenshots (`out/rehearse/`).
   `node demo.mjs record` → εγγραφή οθόνης με ffmpeg (gdigrab, 1920×1032, χωρίς ποντίκι) + `out/record/timeline.json`.
   Ανοίγει δικό του Chrome (ξεχωριστό προφίλ, CDP στη θύρα 9333), δύο παράθυρα «πάντα από πάνω» όσο κρατά.
3. Η φωνή του Δημήτρη: `tts.ps1` (Microsoft Stefanos) → `audio/dimitris-mic.wav` (1,2″ σιωπή + φράση),
   δίνεται στο Chrome ως μικρόφωνο (`--use-file-for-fake-audio-capture`). Η αναγνώριση φωνής είναι η κανονική του Chrome.
   Φράσεις που δοκιμάστηκαν: το «σκαλοπάτια» ακούγεται «καλό πάτια». Το «Με χαρά! Ξέρεις κάποιο ήσυχο καφέ;» αναγνωρίζεται σωστά.
4. Για αληθινή φωνή: βγάλε το `fakeAudio` από το `demo.mjs` και μίλα στο μικρόφωνο τη στιγμή του «dim-mic».

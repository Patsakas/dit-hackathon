# Branch `backend`: Backend & Data

**Αποστολή:** Πραγματικοί χρήστες, μηνύματα σε πραγματικό χρόνο ανάμεσα σε **2 διαφορετικές συσκευές**, και ασφάλεια/ιδιωτικότητα σωστά από την αρχή (δεδομένα υγείας).

**Ιδιοκτησία:** `src/features/data/**`, `src/app/api/**` (εκτός `api/ai/`), `src/app/places/**`, `supabase/**`, `scripts/**`.
**Υλοποιείς:** το `DataService` από `src/lib/contracts.ts`, ακριβώς όπως είναι (και το νέο `uploadVoiceNote`).
**Συμβόλαιο επικοινωνίας:** [`docs/communication-contract.md`](../communication-contract.md). Αποθηκεύεις και μεταφέρεις τα μηνύματα και τα live events **αυτούσια**. Η μετατροπή γίνεται στον παραλήπτη, όχι σε σένα. Δες τα §3.3 (ηχογραφήσεις, signed URLs) και §7 (επανασύνδεση realtime).
**Κανόνας:** το `src/features/data/index.ts` επιλέγει Supabase αν υπάρχουν env vars, αλλιώς **mock** (fallback για demo χωρίς internet). Το `mock.ts` δεν το σβήνεις.

---

## P0: απαραίτητα

### 1. Supabase project
- Δημιούργησε project (EU region). Βάλε τα keys στο `.env.local` (βλ. `.env.example`) και μοίρασέ τα στην ομάδα **ιδιωτικά** (όχι στο repo).
- `npm install @supabase/supabase-js` (ρώτα την ομάδα, αλλάζει το `package.json`).

### 2. Schema (`supabase/migrations/*.sql`)
Πίνακες που αντιστοιχούν στους τύπους του `src/lib/types.ts`:
- `profiles`: δημόσιο προφίλ (`PublicProfile`), `id` → `auth.users.id`.
- `accessibility_profiles`: **ιδιωτικό** (`needs`, `prefs` ως `jsonb`).
- `conversations`, `conversation_members`, `messages` (`kind`, `text NOT NULL`, `audio_url`, `image_url`, `image_alt`).
- `blocks` (blocker, blocked), `reports` (reporter, reported, reason).
- `places` (P2).

### 3. RLS σε ΚΑΘΕ πίνακα
- `accessibility_profiles`: SELECT/UPDATE **μόνο** `auth.uid() = user_id`. Κανείς άλλος, ποτέ.
- `profiles`: SELECT όσα έχουν `visible_in_discover` ή είναι μέλη κοινής συνομιλίας. UPDATE μόνο ο ίδιος.
- `messages` / `conversations`: μόνο τα μέλη της συνομιλίας. INSERT μόνο αν ο αποστολέας είναι μέλος **και** δεν τον έχει μπλοκάρει ο άλλος.
- Δοκίμασε ότι ο χρήστης Α **δεν** μπορεί να διαβάσει το accessibility profile του Β (γράψε το αποτέλεσμα στο PR).

### 4. Demo λογαριασμοί (`scripts/seed.ts`)
- Δημιουργεί τους χρήστες του `DEMO_USERS` (`src/lib/demo-data.ts`) στο Supabase Auth (email/password, π.χ. `dimitris@demo.unify`) με τα αντίστοιχα profiles και accessibility profiles.
- `listDemoAccounts()` επιστρέφει αυτούς. `signInAsDemo(id)` κάνει sign-in με τον γνωστό demo κωδικό.
- Το secret key χρησιμοποιείται **μόνο** στο script, ποτέ στον browser.

### 5. `src/features/data/supabase.ts`: υλοποίηση `DataService`
- Όλες οι μέθοδοι του interface. Μετατροπή snake_case ↔ camelCase.
- `subscribeToMessages`: Supabase Realtime (`postgres_changes` στο `messages` με filter `conversation_id`).
- `joinLiveRoom`: Supabase Realtime **Broadcast** στο κανάλι `live:<roomId>` (χαμηλό latency, χωρίς αποθήκευση). Μη στέλνεις πίσω στον αποστολέα τα δικά του events (`self: false`).
- `getOrCreateConversation`: ένα μοναδικό conversation ανά ζεύγος χρηστών.
- `index.ts`: `export const data = hasSupabaseEnv ? supabaseData : mockData;`

### 6. Ασφάλεια
- `blockUser`: ο μπλοκαρισμένος εξαφανίζεται από `listDiscover` και δεν μπορεί να στείλει μήνυμα.
- `reportUser`: αποθήκευση αναφοράς.

## P1: σημαντικά
- **Ηχογραφήσεις**: private Storage bucket `voice-messages`, signed URLs για `audioUrl` (μόνο μέλη συνομιλίας).
- **Avatars**: bucket `avatars` (δημόσιο ανάγνωσης), όριο μεγέθους.
- Διαγραφή λογαριασμού (δικαίωμα διαγραφής GDPR): σβήνει profile, accessibility profile, μηνύματα.

## P2: Προσβάσιμοι χώροι (κάθετο κομμάτι, δικό σου από άκρη σε άκρη)
- Πίνακας `places` + seed από `DEMO_PLACES` (**φανταστικοί** χώροι, όχι υπαρκτά μαγαζιά).
- Σελίδα `src/app/places/` (semantic HTML + Tailwind, το polish γίνεται μετά το merge από το frontend):
  - Λίστα χώρων με τα χαρακτηριστικά ως **κείμενο** («Είσοδος χωρίς σκαλοπάτια», «Προσβάσιμη τουαλέτα»…), όχι μόνο εικονίδια.
  - Φίλτρο «Ταιριάζει στις ανάγκες μου» (από το δικό μου accessibility profile).
  - Σήμα «Επαληθευμένο» vs «Δεν έχει επιβεβαιωθεί».
- **Bonus WOW (privacy-preserving):** RPC `places_for_pair(other_user_id)` (security definer) που επιστρέφει χώρους κατάλληλους **και για τους δύο** χρήστες, **χωρίς** να αποκαλύπτει τις ανάγκες του άλλου. Π.χ. «Προτεινόμενα μέρη για καφέ με τη Μαρία».

## Κανόνες από τα workshop (υποχρεωτικοί · `docs/accessibility-rules.md` §6)
- **Όχι «κουλτούρα του αυτοκόλλητου»:** κανένα γενικό πεδίο ή σήμα «προσβάσιμο». Μόνο συγκεκριμένα `features`, που εμφανίζονται ως **κείμενο**.
- **Αδιάσπαστη αλυσίδα:** φτάνω → μπαίνω → κινούμαι → εξυπηρετούμαι → τουαλέτα. Ό,τι δεν ξέρουμε το δείχνουμε ρητά («Η τουαλέτα δεν έχει ελεγχθεί»).
- **«Επαληθευμένο» μόνο από άνθρωπο ή φορέα**, ποτέ από εικασία AI.
- **Ταίριασμα ζευγαριού** (`places_for_pair`): επιστρέφει **μόνο** τη λίστα των χώρων, ποτέ ποιο χαρακτηριστικό χρειάζεται ο άλλος.
- **Δεν αποθηκεύουμε διάγνωση ή ποσοστό αναπηρίας.** Το gov.gr (mock) επαληθεύει μόνο «πραγματικός ενήλικας».
- **Προτάσεις για τη συνέχεια** (θέλουν συμφωνία της ομάδας, γιατί αλλάζουν το `types.ts`): optional πεδία του `AccessiblePlace`:
  - `checkedAt?: string` (πότε ελέγχθηκε)
  - `approachNotes?: string` (πώς φτάνεις: στάση, πεζοδρόμιο)
  - `temporaryIssue?: string` (π.χ. «χαλασμένος ανελκυστήρας»)

  Μαζί με κουμπί «Ανέφερε πρόβλημα στον χώρο».

## Definition of Done
- [ ] 2 διαφορετικές συσκευές/browsers, 2 demo χρήστες: τα μηνύματα φτάνουν σε < 1 δευτ.
- [ ] Το live room περνάει events ανάμεσα σε 2 συσκευές (τεστ με απλό console.log).
- [ ] RLS: αποδεδειγμένα κανείς δεν διαβάζει ξένο accessibility profile.
- [ ] Χωρίς env vars η εφαρμογή δουλεύει με mock (fallback).
- [ ] `npm run lint && npm run build` περνάνε.

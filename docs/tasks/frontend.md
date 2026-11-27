# Branch `frontend`: Frontend & UX

**Αποστολή:** Το UI που προσαρμόζεται σε κάθε άνθρωπο. Ένας τυφλός, ένας Κωφός και κάποιος που δεν μπορεί να χρησιμοποιήσει τα χέρια του πρέπει να μπορούν να ολοκληρώσουν το flow **μόνοι τους**.

**Ιδιοκτησία:** `src/app/**` (εκτός `api/`, `live/`, `voice/`, `places/`), `src/features/accessibility/**`, `src/components/**`, `globals.css`, `layout.tsx`.
**Καταναλώνεις:** `data` από `@/features/data`, `bridge` και `planDelivery` από `@/features/bridge` (βλ. `src/lib/contracts.ts`).
**Συμβόλαιο επικοινωνίας:** [`docs/communication-contract.md`](../communication-contract.md). Εκτελείς **όλα** τα πεδία του `DeliveryPlan`: `announce` → `aria-live`, `isTranscript` → ετικέτα «Μεταγραφή φωνής», `visualAlert`, `audioSource`, `easyRead` (§10 εκεί, με παράδειγμα κώδικα).
Δουλεύεις πάνω στα **mocks**. Στο merge θα δουλέψει αυτόματα με το πραγματικό backend/AI.

> 💡 Για τοπικό τεστ: άνοιξε 2 καρτέλες, μπες ως **Μαρία** στη μία και ως **Δημήτρης** στην άλλη. Τα μηνύματα περνάνε ζωντανά (mock realtime).

---

## P0: απαραίτητα

### 1. AccessibilityProvider (`src/features/accessibility/`)
- React context που φορτώνει `data.getMyAccessibilityProfile()` και το δίνει στην εφαρμογή (`useAccessibility()`).
- Εφαρμόζει τις προτιμήσεις στο `<html>`: `textScale` (CSS var για font-size), `highContrast`, `reduceMotion`, `largeTargets` (data-attributes + Tailwind variants).
- Σέβεται επίσης `prefers-reduced-motion` και `prefers-color-scheme`.
- Hook `useVisualAlert()`: για `visualAlerts`, δείχνει οπτική ειδοποίηση (banner) αντί για ήχο.

### 2. Welcome + demo login (`src/app/page.tsx`)
- Μήνυμα: «Η επικοινωνία δεν πρέπει να έχει εμπόδια».
- Λίστα demo λογαριασμών (`data.listDemoAccounts()`) → `data.signInAsDemo(id)`.
- Κουμπί **«Σύνδεση με gov.gr»** → mock οθόνη συναίνεσης που εξηγεί: «Μοιραζόμαστε μόνο ότι είστε επαληθευμένος ενήλικας. Η αναπηρία σας ΔΕΝ μοιράζεται.» (μόνο οπτικό, χωρίς πραγματική σύνδεση).

### 3. Onboarding (`src/app/onboarding/`)
- **Μία ερώτηση ανά οθόνη**, μεγάλα κουμπιά, πλήρως με πληκτρολόγιο και screen reader:
  1. «Πώς στέλνεις μηνύματα;» (γράφοντας / μιλώντας)
  2. «Πώς θες να λαμβάνεις όσα σου γράφουν;» (κείμενο / ήχο / και τα δύο)
  3. «Πώς θες να λαμβάνεις όσα σου λένε;» (κείμενο / ήχο / και τα δύο)
  4. Προαιρετικό: «Θες να μας πεις κάτι για την όρασή σου, την ακοή, την ομιλία, την κίνηση…;» (χρησιμοποίησε το `defaultPreferencesFor(needs)` ως πρόταση)
  5. Επιβεβαίωση με ζωντανή προεπισκόπηση των ρυθμίσεων (μέγεθος γραμμάτων, contrast κλπ.)
- Αποθήκευση: `data.saveMyAccessibilityProfile()`.
- Η πρώτη οθόνη πρέπει να είναι χρήσιμη **και** σε τυφλό χρήστη (λογική σειρά ανάγνωσης, `h1`, αυτόματο focus στον τίτλο).

### 4. Ανακάλυψη (`src/app/discover/`)
- **Λίστα** (όχι χάρτης) από `data.listDiscover()`.
- Κάρτα: **«Μαρία, 26 · Κολωνός · Γράφει τα μηνύματά της»** (`communicationSummary`), ενδιαφέροντα, σήμα «Επαληθευμένος».
- Κάθε κάρτα διαβάζεται ως **μία** λογική πρόταση από το screen reader.
- Κουμπί «Στείλε μήνυμα» → `data.getOrCreateConversation(id)` → `/chat/[id]`.
- **Ποτέ** απόσταση σε μέτρα.

### 5. Chat (`src/app/chat/` και `src/app/chat/[conversationId]/`)
- Λίστα συνομιλιών: `data.listConversations()`.
- Σελίδα συνομιλίας:
  - `data.listMessages()` + `data.subscribeToMessages()` για realtime.
  - Για κάθε εισερχόμενο: `planDelivery(message, myProfile, sender, isOwn)`:
    - Το κείμενο εμφανίζεται **πάντα** (`aria-live="polite"` για νέα).
    - `plan.speak` → κουμπί ▶ «Άκου» / ■ «Σταμάτα» (`bridge.speak(text, { voiceId: plan.voiceId })`).
    - `plan.autoPlay` → εκφώνηση αυτόματα, μία-μία με σειρά (ουρά, όχι επικάλυψη).
    - `plan.easyRead` → `bridge.simplify(text)` με επιλογή «Δείξε το πρωτότυπο».
  - Αποστολή ανάλογα με `prefs.sendMode`:
    - `text`: πεδίο κειμένου με label + κουμπί «Αποστολή» (Enter στέλνει).
    - `voice`: μεγάλο κουμπί 🎤 «Πάτα και μίλα» → `bridge.listen()`. Δείχνει ζωντανά το partial κείμενο, ο χρήστης **επιβεβαιώνει** πριν σταλεί (`kind: "voice"`).
  - `prefs.smartReplies` → 3 chips από `bridge.suggestReplies(history, myId)`. Το πάτημα **γεμίζει** το πεδίο, δεν στέλνει αυτόματα.
  - Κουμπί **«Ζωντανή συνομιλία»** → link στο `/live/[conversationId]` (τη σελίδα τη φτιάχνει το `ai-bridge`).
  - Μενού: «Αποκλεισμός» (`data.blockUser`) / «Αναφορά» (`data.reportUser`).

### 6. Πλοήγηση
- Μόνιμο κάτω (mobile) / πλάι (desktop) μενού με μεγάλους στόχους: **Άτομα · Μηνύματα · Χώροι · Προφίλ**.
- «Χώροι» → `/places` (τη σελίδα τη φτιάχνει το `backend`).
- Skip link «Μετάβαση στο περιεχόμενο». Τίτλος σελίδας ανά route.

## P1: σημαντικά
- **Προφίλ** (`src/app/profile/`: το δικό μου, επεξεργασία μέσω `data.updateMyProfile`) και (`src/app/people/[userId]/`: άλλων).
  Φωτογραφία προαιρετική με `alt`. «Κάτι για μένα» (disabilityNote) προαιρετικό. Toggle «Εμφάνιση στην Ανακάλυψη».
  Link «Η φωνή μου» → `/voice` (τη σελίδα τη φτιάχνει το `ai-bridge`).
- **Ρυθμίσεις** (`src/app/settings/`): αλλαγή όλων των προτιμήσεων ανά πάσα στιγμή, με άμεση προεπισκόπηση.
- **Design system** στο `src/components/ui/` (Button, Card, Input, Toggle). Μετά το merge θα το χρησιμοποιήσουν και οι σελίδες των άλλων branches.

## Κανόνες από τα workshop (υποχρεωτικοί · `docs/accessibility-rules.md`)
- **Στα components μία φορά** (`src/components/ui`): focus ring, μέγεθος στόχου ≥ 44px/64px, label, κατάσταση λάθους με εικονίδιο + κείμενο. Ό,τι λύνεται στο design κοστίζει 1x. Στην παραγωγή κοστίζει 30x.
- **Button:** ποτέ `disabled` χωρίς εξήγηση. Το «Συνέχεια» στο onboarding μένει ενεργό, και αν δεν έχει επιλεγεί απάντηση, δείχνει «Διάλεξε μία απάντηση για να συνεχίσεις» με focus εκεί.
- **Λάθη:** εικονίδιο + τι πήγε στραβά + πώς διορθώνεται + κουμπί δράσης, και `role="alert"` όταν εμφανίζονται.
- **Μικρόφωνο «Πάτα και μίλα»:** πάτημα για έναρξη, πάτημα για τέλος (toggle: το label αλλάζει σε «Σταμάτα την ηχογράφηση» και ανακοινώνεται). **Όχι** κράτημα.
- **Χωρίς** swipe-to-delete, drag ή «σύρε για επιβεβαίωση». Κάθε ενέργεια είναι ένα κουμπί με κείμενο.
- **Σειρά ανάγνωσης μηνύματος:** αποστολέας → κείμενο → ώρα → ενέργειες («Άκου», «Πρωτότυπο»).
- **Status:** «Στάλθηκε», «Η Μαρία γράφει…» με `role="status"`, χωρίς μετακίνηση του focus.
- **Βοήθεια** στην ίδια θέση σε κάθε οθόνη (WCAG 3.2.6). Ό,τι απαντήθηκε στο onboarding δεν ξαναρωτιέται στις Ρυθμίσεις (3.3.7).
- **Χρώματα:** το κίτρινο μπαίνει **μόνο** ως φόντο με μαύρο κείμενο, ποτέ ως κείμενο σε λευκό. Αντίθεση 4.5:1 και στα placeholders.
- **Avatar:** το alt που προτείνει το AI εμφανίζεται στον κάτοχο για έγκριση ή διόρθωση πριν αποθηκευτεί.
- Μετά από κάθε οθόνη: **τεστ 10 λεπτών** (`docs/accessibility-rules.md` §7) και το PR template.

## P2: αν μείνει χρόνος
- Οπτική ταυτότητα, ίδια με το βίντεο παρουσίασης:
  - κίτρινο απτικής όδευσης `#FFD21F` (μόνο ως φόντο)
  - μελάνι `#111418`
  - μπλε προσβασιμότητας `#0B4DA2` (8:1 σε λευκό)
  - πέτρα `#EEEBE4`
  - γραμματοσειρές: Fira Sans (τίτλοι) και Inter (UI)
  - καθαρά εικονίδια, πάντα με labels
- Polish των σελίδων `live/`, `voice/`, `places/` **μετά** το merge (με συνεννόηση).

## Definition of Done
- [ ] Ολόκληρο το flow (login → onboarding → ανακάλυψη → chat) **μόνο με πληκτρολόγιο**.
- [ ] Ολόκληρο το flow με **screen reader** (NVDA στα Windows ή VoiceOver/TalkBack στο κινητό).
- [ ] Δοκιμή με `textScale: 2`: τίποτα δεν κόβεται, χωρίς οριζόντιο scroll στα 320px.
- [ ] Δοκιμή σε 2 καρτέλες (Μαρία ↔ Δημήτρης) με τα mocks: τα μηνύματα φτάνουν και ο Δημήτρης τα ακούει.
- [ ] `npm run lint && npm run build` περνάνε.

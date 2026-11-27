# Branch `ai-bridge`: AI Engineer (το WOW)

**Αποστολή:** Δύο άνθρωποι με εντελώς διαφορετικούς τρόπους επικοινωνίας κάνουν μια **κανονική, γρήγορη συζήτηση**. Εσύ φτιάχνεις το Universal Communication Engine και το **Live mode**, δηλαδή το demo στη σκηνή.

**Ιδιοκτησία:** `src/features/bridge/**`, `src/app/api/ai/**`, `src/app/live/**`, `src/app/voice/**`.
**Υλοποιείς:** το `BridgeService` από `src/lib/contracts.ts` και τον κανόνα `planDelivery` (`delivery.ts`).
**Κανόνας:** το `src/features/bridge/index.ts` χρησιμοποιεί τις cloud υπηρεσίες, με **fallback** στο `mock.ts` (browser speech) αν αποτύχουν. Το demo δεν πρέπει να «σπάσει» ποτέ.

> ⏱️ **Ώρα 0:** δοκίμασε τις ελληνικές φωνές και την αναγνώριση ελληνικών **πριν** γράψεις οτιδήποτε άλλο. Δεν υποστηρίζουν όλες οι υπηρεσίες καλά τα ελληνικά.

---

## P0: απαραίτητα

### 1. Κείμενο → Ομιλία (TTS)
- `src/app/api/ai/tts/route.ts`: δέχεται `{ text, voiceId }` και επιστρέφει audio (mp3).
- Πάροχος με **φυσικές ελληνικές φωνές**: Azure AI Speech (neural el-GR φωνές) ή ElevenLabs (multilingual). Σύγκρινε και διάλεξε γρήγορα.
- Χαρτογράφηση `voiceId` (`el-female-1`, `el-female-2`, `el-male-1`, `el-neutral-1` στο `demo-data.ts`) → φωνή του παρόχου.
- `bridge.speak()` στον client: fetch → `<audio>` / `Audio()`, ουρά αναπαραγωγής, `stopSpeaking()`.
- Fallback: αν το API αποτύχει → `mockBridge.speak()` (speechSynthesis) → αλλιώς σιωπηλά (το κείμενο είναι ήδη ορατό).
- Στόχος latency: < 1 δευτ. μέχρι να ξεκινήσει ο ήχος (streaming αν το υποστηρίζει ο πάροχος).

### 2. Ομιλία → Κείμενο (STT)
- Για το demo: **Web Speech API του Chrome** (`el-GR`, `interimResults`). Είναι δωρεάν, streaming και ήδη υλοποιημένο στο `mock.ts`. Δοκίμασε την ακρίβεια με ελληνικές φράσεις του demo.
- Προαιρετικά: `src/app/api/ai/stt/route.ts` με cloud μοντέλο για browsers χωρίς Web Speech (Safari/Firefox).

### 3. Έξυπνες απαντήσεις (`src/app/api/ai/suggest/route.ts`)
- LLM: **Claude Haiku 5.5** (`claude-haiku-5-5`) για ταχύτητα.
- Input: τελευταία ~10 μηνύματα (μόνο `senderId` ως «εγώ/άλλος» + `text`). Output: JSON με **3** σύντομες, φυσικές ελληνικές απαντήσεις, διαφορετικές μεταξύ τους (π.χ. θετική / αρνητική / ερώτηση).
- Στόχος < 1.5 δευτ. Timeout → fallback στις έτοιμες του mock.
- Ο χρήστης **πάντα** επιλέγει. Ποτέ αυτόματη αποστολή.

### 4. Live mode (`src/app/live/[conversationId]/page.tsx`): ΤΟ DEMO
- Transport: `data.joinLiveRoom(conversationId, onEvent)` (mock: BroadcastChannel ανάμεσα σε καρτέλες, μετά το merge Supabase Broadcast ανάμεσα σε συσκευές).
- Η οθόνη προσαρμόζεται στο **δικό μου** profile:
  - **Αν στέλνω με κείμενο** (π.χ. Μαρία): μεγάλο πεδίο κειμένου + chips έξυπνων απαντήσεων → `send({ type: "typed" })`. Δείχνει τους ζωντανούς υπότιτλους του άλλου (`caption` events), με μεγάλα γράμματα.
  - **Αν στέλνω με φωνή** (π.χ. Δημήτρης): `bridge.listen({ continuous: true })` → `onPartial` στέλνει `caption` με `final: false`, `onFinal` με `final: true`. Τα `typed` του άλλου **εκφωνούνται αμέσως** με τη φωνή του (`voiceId` από το προφίλ του).
  - Ένδειξη «Η Μαρία γράφει…» (`typing` event) και ηχητικό/απτικό σήμα για τον τυφλό χρήστη.
  - Είσοδος/έξοδος συμμετέχοντα (`presence`).
- Προσβασιμότητα: `aria-live="polite"` **μόνο** για τα final, όχι για κάθε partial. Μεγάλο κουμπί «Τέλος συνομιλίας». Όλα με πληκτρολόγιο.
- Προαιρετικά στο τέλος: «Αποθήκευση ως μηνύματα» (τα final στέλνονται με `data.sendMessage`).

### 5. `planDelivery` (`src/features/bridge/delivery.ts`)
- Ήδη υπάρχει βασική εκδοχή. Έλεγξε όλα τα σενάρια του README (πίνακας «Σενάρια επικοινωνίας») και γράψε για αυτά ένα μικρό αρχείο ελέγχου (π.χ. `delivery.test.ts` ή script).

## P1: σημαντικά
- **«Η φωνή μου»** (`src/app/voice/page.tsx`): λίστα από `bridge.listVoices()`, κουμπί ▶ προεπισκόπησης («Γεια σου, είμαι η Μαρία»), επιλογή → `data.updateMyProfile({ voiceId })`.
- **Εύκολη Ανάγνωση** (`src/app/api/ai/simplify/route.ts`): απλοποίηση σε Εύκολη Ανάγνωση **χωρίς αλλαγή νοήματος**, σύντομες προτάσεις, απλές λέξεις. Cache ανά μήνυμα.
- **Περιγραφή εικόνων** (`src/app/api/ai/describe/route.ts`): **Claude Sonnet 5.5** (`claude-sonnet-5-5`, vision) → σύντομο ελληνικό alt text για avatars και εικόνες chat.

## P2: αν μείνει χρόνος
- Οι έξυπνες απαντήσεις μαθαίνουν το ύφος του χρήστη (μόνο από τα δικά του μηνύματα στη συνομιλία).
- Ειδοποίηση για σημαντικούς ήχους στους Κωφούς (κουδούνι, συναγερμός): μόνο ως ιδέα στο pitch, χωρίς υλοποίηση.

## Κανόνες
- API keys **μόνο** στα API routes (`process.env.ANTHROPIC_API_KEY` κλπ.). Ποτέ στον client.
- Δεν καταγράφεις (log) περιεχόμενο μηνυμάτων.
- Στο LLM στέλνεις **μόνο** το κείμενο. Ποτέ accessibility profile, ονόματα ή άλλα στοιχεία.
- Κάθε AI κλήση έχει timeout + fallback. Το αρχικό μήνυμα δεν χάνεται ποτέ.
- Πρόσθεσε τα SDKs με `npm install` αφού ρωτήσεις την ομάδα (αλλάζει το `package.json`).

## Definition of Done
- [ ] Ελληνικό TTS που ακούγεται φυσικά και ξεχωρίζει ανά `voiceId`.
- [ ] Ελληνικό STT που πιάνει σωστά τις φράσεις του demo σεναρίου.
- [ ] Live mode σε 2 καρτέλες (mock) και μετά το merge σε 2 συσκευές: γραπτό → ακούγεται, φωνή → υπότιτλοι.
- [ ] Έξυπνες απαντήσεις σε < 2 δευτ., με fallback.
- [ ] Χωρίς internet/keys: το demo δουλεύει με browser speech (fallback).
- [ ] `npm run lint && npm run build` περνάνε.

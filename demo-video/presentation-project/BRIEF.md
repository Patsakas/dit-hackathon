---
workflow: hyperframes
type: launch
flow: automation
storyboard: no
mode: autonomous
message: "Δύο άνθρωποι με διαφορετικούς τρόπους επικοινωνίας κάνουν μια κανονική συζήτηση — το UNIFY προσαρμόζει κάθε μήνυμα στον παραλήπτη"
destination: presentation (projector)
aspect: 1920x1080
language: el
audience: κριτές hackathon ψηφιακής προσβασιμότητας
length: ~90s
narration: no
---

# Brief

## Intent
Βίντεο παρουσίασης για το hackathon: «πώς φαίνεται η εφαρμογή και πώς λειτουργεί».
Η εφαρμογή (UNIFY, repo `../dit-hackathon`) δεν έχει ακόμα UI — οι οθόνες σχεδιάζονται ως concept,
πιστές στα contracts του repo (`src/lib/demo-data.ts`, `docs/tasks/*.md`), ώστε να γίνουν και ο οδηγός του frontend.

## Stated (από τον χρήστη)
- Ήχος: οι φωνές της εφαρμογής (το μήνυμα της Μαρίας εκφωνείται, ο Δημήτρης απαντά) + μουσική + ελληνικοί υπότιτλοι· χωρίς αφηγητή.
- Διάρκεια ~90 δευτ.
- Χωρίς storyboard, αυτόματη εκτέλεση.

## Inferred
- Route: launch/feature film με σχεδιασμένες οθόνες (δεν υπάρχει site ή UI για capture).
- 16:9 1920×1080 30fps για προβολέα· κείμενα μεγάλα (≥ 28px, τίτλοι ~8% ύψους).
- Demo σενάριο από το README: Μαρία (μη ομιλούσα) ↔ Δημήτρης (τυφλός), Live mode, έξυπνες απαντήσεις, ραντεβού σε προσβάσιμο χώρο.
- Λεξιλόγιο: ΑμεΑ, «μη ομιλών», «Κωφός» — ποτέ «ειδικές ανάγκες»/«μουγκός».
- Χωρίς προσομοίωση αναπηρίας (όχι «δεμένα μάτια», όχι μαύρη οθόνη «όπως το βλέπει ένας τυφλός»).

## Assets
- Γραμματοσειρές: Fira Sans (τίτλοι), Inter (UI εφαρμογής) — με ελληνικά, στο `assets/fonts/`.
- Φωνές/μουσική: HeyGen (απαιτεί `npx hyperframes auth login`).

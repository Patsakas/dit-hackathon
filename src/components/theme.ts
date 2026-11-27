/**
 * Παραλλαγή εμφάνισης (θέμα) της εφαρμογής: data-theme στο <html>, αποθηκευμένο στον browser.
 * Προσωρινό εργαλείο για να διαλέξει η ομάδα. Χωρίς data-theme = «Απτική όδευση».
 */

export const THEME_KEY = "unify-theme";
export const DEFAULT_THEME = "tactile";

/** Τρέχει πριν το πρώτο paint (layout.tsx), ώστε να μην «αναβοσβήνει» το προεπιλεγμένο θέμα. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t&&t!=="${DEFAULT_THEME}")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export function currentTheme(): string {
  if (typeof document === "undefined") return DEFAULT_THEME;
  return document.documentElement.getAttribute("data-theme") ?? DEFAULT_THEME;
}

export function applyTheme(id: string) {
  const root = document.documentElement;
  // Το προεπιλεγμένο χωρίς attribute: έτσι ακολουθεί και το σκούρο θέμα του συστήματος.
  if (id === DEFAULT_THEME) root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", id);
  try {
    localStorage.setItem(THEME_KEY, id);
  } catch {
    // Ιδιωτική περιήγηση: ισχύει μόνο μέχρι να κλείσει η σελίδα.
  }
  notifyThemeChange();
}

const CHANGE_EVENT = "unify-theme-change";

/** Για useSyncExternalStore: ειδοποίηση όταν αλλάζει το θέμα. */
export function subscribeTheme(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}

export function notifyThemeChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

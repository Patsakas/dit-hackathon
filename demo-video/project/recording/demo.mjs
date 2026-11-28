// Το demo των 60″: Μαρία (αριστερά, γράφει) ↔ Δημήτρης (δεξιά, ακούει και μιλάει).
// node demo.mjs rehearse   → πρόβα με screenshots
// node demo.mjs record     → εγγραφή οθόνης με ffmpeg (gdigrab), χωρίς ποντίκι
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { closeExisting, launchChrome, connect, page, openAppWindow, firstPageTarget, sleep } from "./cdp.mjs";

const MODE = process.argv[2] || "rehearse";
const DIR = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1");
const OUT = path.join(DIR, "out", MODE);
fs.mkdirSync(OUT, { recursive: true });
const APP = "http://localhost:3200";
const W = 960, H = 1032;

// Το «μικρόφωνο» του Δημήτρη: η αναγνώριση φωνής του Chrome είναι η πραγματική (Google, el-GR).
// Μόνο η ΠΗΓΗ του ήχου είναι αρχείο: την 1η φορά το ψεύτικο μικρόφωνο (η φράση του), μετά σιωπή.
// Καταγράφουμε επίσης πότε μιλάει η εφαρμογή (speechSynthesis), για να μπει ο ίδιος ήχος στο βίντεο.
const SHIM = `(() => {
  window.__demoLog = [];
  const log = (ev, extra) => window.__demoLog.push({ t: Date.now(), ev, ...extra });
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (R && !R.prototype.__demo) {
    const orig = R.prototype.start;
    let used = false;
    R.prototype.start = function (track) {
      if (track) return orig.call(this, track);
      const self = this;
      if (!used) {
        used = true;
        navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => { log("mic-open"); orig.call(self, s.getAudioTracks()[0]); }, () => orig.call(self));
      } else {
        const ctx = new AudioContext(); const dst = ctx.createMediaStreamDestination();
        log("mic-silent"); orig.call(self, dst.stream.getAudioTracks()[0]);
      }
    };
    R.prototype.__demo = true;
  }
  const ss = window.speechSynthesis;
  if (ss && !ss.__demo) {
    const o = ss.speak.bind(ss);
    ss.speak = (u) => { log("speak", { text: u.text, pitch: u.pitch, rate: u.rate }); u.addEventListener("end", () => log("speak-end")); return o(u); };
    ss.__demo = true;
  }
})();`;

const marks = [];
let T0 = Date.now();
const mark = (label, extra = {}) => {
  const t = (Date.now() - T0) / 1000;
  marks.push({ t: +t.toFixed(2), label, ...extra });
  console.log(`[${t.toFixed(2)}s] ${label}`);
};
let shotN = 0;
async function shots(label) {
  if (MODE !== "rehearse") return;
  shotN++;
  await maria.shot(path.join(OUT, `${String(shotN).padStart(2, "0")}-${label}-maria.png`));
  await dim.shot(path.join(OUT, `${String(shotN).padStart(2, "0")}-${label}-dimitris.png`));
}

// ── Εκκίνηση: καθαρό προφίλ σε κάθε εκτέλεση ──
await closeExisting();
const profileDir = path.join(DIR, "profiles", `${MODE}-${Date.now()}`);
const B = 7; // αόρατο περιθώριο παραθύρου στα Windows 11
const launchOpts = { profileDir, x: -B, y: 0, w: W + 2 * B, h: H + B, fakeAudio: path.join(DIR, "audio", "dimitris-mic.wav") };
launchChrome({ ...launchOpts, url: APP + "/help" });
const cdp = await connect();
const maria = await page(cdp, await firstPageTarget(cdp));
const dim = await page(cdp, await openAppWindow(cdp, launchOpts, APP + "/help", { x: W - B, y: 0, w: W + 2 * B, h: H + B }));
for (const p of [maria, dim]) await p.send("Page.addScriptToEvaluateOnNewDocument", { source: SHIM });
await maria.goto(APP + "/");
await dim.goto(APP + "/");
await maria.waitFor("document.querySelectorAll('button').length >= 5");
await dim.waitFor("document.querySelectorAll('button').length >= 5");
await maria.send("Page.bringToFront");
await dim.send("Page.bringToFront");
await sleep(800);

// Τα δύο παράθυρα «πάντα από πάνω» όσο κρατά το demo: η εγγραφή δεν πιάνει ποτέ άλλο παράθυρο.
const topmost = (on) => console.log(execFileSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(DIR, "topmost.ps1"), ...(on ? [] : ["-Off"])]).toString().trim());
const realTitles = await Promise.all([maria, dim].map((p) => p.eval("document.title")));
await Promise.all([maria, dim].map((p) => p.eval("document.title = '__UNIFY_DEMO_WINDOW__'")));
await sleep(300);
topmost(true);
await Promise.all([maria, dim].map((p, i) => p.eval(`document.title = ${JSON.stringify(realTitles[i])}`)));

// ── Εγγραφή ──
let ffmpeg = null;
const rawFile = path.join(OUT, "demo-raw.mkv");
if (MODE === "record") {
  ffmpeg = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "gdigrab", "-framerate", "30", "-draw_mouse", "0",
    "-offset_x", "0", "-offset_y", "0", "-video_size", `${W * 2}x${H}`, "-i", "desktop",
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "14", "-pix_fmt", "yuv420p", rawFile], { stdio: ["pipe", "inherit", "inherit"] });
  await sleep(2500);
}

// Λευκό «φλας» στις δύο οθόνες: σημείο συγχρονισμού για το μοντάζ (κόβεται στο τελικό).
const FLASH = `(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:2147483647'; document.documentElement.appendChild(d); setTimeout(() => d.remove(), 300); })()`;
await Promise.all([maria.eval(FLASH), dim.eval(FLASH)]);
T0 = Date.now();
mark("flash");
await sleep(1500);

// ── 1. Σύνδεση: Μαρία και Δημήτρης ──
await shots("welcome");
mark("login");
await maria.click("Μαρία");
await dim.click("Δημήτρης", { move: 350 });
await maria.waitFor("location.pathname === '/discover'");
await dim.waitFor("location.pathname === '/discover'");
await maria.waitFor("document.querySelector('main article')");
await sleep(900);

// ── 2. Άτομα: πώς επικοινωνεί ο Δημήτρης, όχι διάγνωση ──
mark("discover");
const card = await maria.center("main article p.text-body");
await maria.cursorTo(card.x, card.y, 600);
await shots("discover");
await sleep(2200);

// ── 3. Η Μαρία ανοίγει συνομιλία και ζωντανή συζήτηση ──
mark("open-chat");
await maria.click("Στείλε μήνυμα στον Δημήτρη");
await maria.waitFor("location.pathname.startsWith('/chat/')");
await sleep(1200);
await maria.click("Ζωντανή συζήτηση");
await maria.waitFor("location.pathname.startsWith('/live/')");
const liveUrl = await maria.eval("location.pathname");
await sleep(1200);
await maria.click("Μπες στη ζωντανή συζήτηση");
await maria.waitFor("document.getElementById('live-draft')");
mark("maria-live");
// Ο Δημήτρης μπαίνει από τα Μηνύματα
await dim.click("Μηνύματα");
await dim.waitFor("location.pathname === '/chat'");
await sleep(700);
await dim.click("Μαρία");
await dim.waitFor("location.pathname.startsWith('/chat/')");
await sleep(900);
await dim.click("Ζωντανή συζήτηση");
await dim.waitFor("location.pathname.startsWith('/live/')");
await sleep(1000);
await dim.click("Μπες στη ζωντανή συζήτηση", { move: 350 });
await sleep(1500);
const TOP = `(() => { const h = [...document.querySelectorAll('main h2')].find(h => /Υπότιτλοι/.test(h.textContent)) || document.querySelector('main h2'); if (h) window.scrollTo({ top: h.getBoundingClientRect().top + scrollY - 72, behavior: 'smooth' }); })()`;
await Promise.all([maria.eval(TOP), dim.eval(TOP)]);
await sleep(700);
mark("both-live", { liveUrl });
await shots("live-start");

// ── 4. Η Μαρία γράφει, ο Δημήτρης ακούει ──
const MSG = "Γεια σου Δημήτρη! Θες να πάμε για καφέ το Σάββατο;";
await maria.click("#live-draft", { move: 400 });
mark("maria-typing");
await maria.type(MSG, { cps: 20 });
await sleep(400);
await maria.click("Στείλε στη συζήτηση");
mark("maria-sent", { text: MSG });
await dim.waitFor("window.__demoLog.some(e => e.ev === 'speak')", 10000).catch(() => console.log("! δεν ακούστηκε εκφώνηση"));
mark("dim-hears");
await shots("dim-hears");
await dim.waitFor("window.__demoLog.some(e => e.ev === 'speak-end')", 15000).catch(() => console.log("! δεν τελείωσε η εκφώνηση"));
mark("dim-heard");
await sleep(800);

// ── 5. Ο Δημήτρης μιλάει, η Μαρία διαβάζει ζωντανά ──
await Promise.all([maria.eval(TOP), dim.eval(TOP)]);
await sleep(600);
await dim.click("Ξεκίνα να μιλάς");
mark("dim-mic");
await maria.waitFor("document.querySelector('main').innerText.toLowerCase().includes('ήσυχο καφέ')", 20000).catch(() => console.log("! η Μαρία δεν είδε τη φράση"));
mark("maria-reads");
await shots("maria-reads");
await sleep(1500);
await dim.click("Σταμάτα το μικρόφωνο", { move: 300 });
mark("dim-mic-off");
await sleep(1500);

// ── 6. Χώροι που ταιριάζουν και στους δύο ──
mark("places");
await maria.click("Χώροι");
await maria.waitFor("location.pathname === '/places'");
await maria.waitFor("document.querySelector('select')");
await sleep(900);
await sleep(800);
await maria.eval(`(() => { const li = [...document.querySelectorAll('main li')].find(l => l.textContent.includes('Ήσυχος χώρος')); const art = li?.closest('article, section, li.card, div'); const h = [...document.querySelectorAll('main h2, main h3')].find(h => h.textContent.includes('Ράμπα')); if (h) window.scrollTo({ top: h.getBoundingClientRect().top + scrollY - 80, behavior: 'smooth' }); })()`);
await sleep(900);
const q = await maria.eval(`(() => { const li = [...document.querySelectorAll('main li')].find(l => l.textContent.includes('Ήσυχος χώρος')); if (!li) return null; const r = li.getBoundingClientRect(); return { x: r.left + 70, y: r.top + r.height / 2 }; })()`);
if (q) await maria.cursorTo(q.x, q.y, 600);
await sleep(1600);
const nr = await maria.eval(`(() => { const el = [...document.querySelectorAll('main *')].find(e => e.children.length === 0 && e.textContent.trim() === 'Τι δεν έχει καταγραφεί'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + 90, y: r.top + r.height / 2 }; })()`);
if (nr) await maria.cursorTo(nr.x, nr.y, 600);
mark("places-quiet");
await shots("places");
await sleep(3500);
mark("end");

// ── Τέλος ──
if (ffmpeg) {
  ffmpeg.stdin.write("q");
  await new Promise((r) => ffmpeg.on("close", r));
}
await Promise.all([maria, dim].map((p) => p.eval("document.title = '__UNIFY_DEMO_WINDOW__'")));
await sleep(300);
topmost(false);
const speakLog = { maria: await maria.eval("window.__demoLog"), dimitris: await dim.eval("window.__demoLog") };
for (const who of Object.keys(speakLog)) for (const e of speakLog[who]) e.s = +((e.t - T0) / 1000).toFixed(2);
fs.writeFileSync(path.join(OUT, "timeline.json"), JSON.stringify({ marks, log: speakLog, raw: ffmpeg ? rawFile : null }, null, 2));
console.log("timeline:", path.join(OUT, "timeline.json"));
console.log("app log:", JSON.stringify(speakLog));
cdp.close();
await closeExisting(); // κλείνει μόνο το Chrome του demo

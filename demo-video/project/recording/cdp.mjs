// Μικρός οδηγός Chrome DevTools Protocol για το demo (Node 24: έτοιμο WebSocket/fetch, χωρίς πακέτα).
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function launchChrome({ port = 9333, profileDir, fakeAudio, url = "about:blank", x = 0, y = 0, w = 960, h = 1080 }) {
  const args = [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-features=Translate,MediaRouter,OptimizationHints",
    "--disable-session-crashed-bubble",
    "--hide-crash-restore-bubble",
    "--autoplay-policy=no-user-gesture-required",
    "--use-fake-ui-for-media-stream",
    "--test-type",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
    "--lang=el-GR",
    `--window-position=${x},${y}`,
    `--window-size=${w},${h}`,
  ];
  if (fakeAudio) {
    args.push("--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${fakeAudio}%noloop`);
  }
  args.push(`--app=${url}`);
  const proc = spawn(CHROME, args, { detached: true, stdio: "ignore" });
  proc.unref();
  return proc;
}

/** Κλείνει το Chrome του demo, αν τρέχει ήδη (μόνο αυτό: έχει δικό του port/προφίλ). */
export async function closeExisting(port = 9333) {
  try {
    const info = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    const ws = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    ws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
    await sleep(1500);
  } catch {}
}

export async function connect(port = 9333) {
  let info;
  for (let i = 0; i < 50; i++) {
    try {
      info = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      break;
    } catch {
      await sleep(200);
    }
  }
  if (!info) throw new Error("Chrome δεν απάντησε στο CDP");
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      for (const l of listeners) l(msg);
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  return { send, on: (fn) => listeners.push(fn), close: () => ws.close() };
}

/** Μια «σελίδα» (target) με βοηθητικές κινήσεις. */
export async function page(cdp, targetId) {
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => cdp.send(m, p, sessionId);
  await s("Page.enable");
  await s("Page.bringToFront").catch(() => {});
  await s("Runtime.enable");
  const api = {
    targetId,
    sessionId,
    send: s,
    async eval(expr) {
      const r = await s("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async goto(url) {
      await s("Page.navigate", { url });
      await api.waitFor("document.readyState === 'complete'");
      await sleep(500);
    },
    async waitFor(expr, timeout = 15000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        try {
          if (await api.eval(`!!(${expr})`)) return true;
        } catch {}
        await sleep(100);
      }
      throw new Error("timeout: " + expr);
    },
    async shot(file) {
      const { data } = await s("Page.captureScreenshot", { format: "png" });
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(data, "base64"));
      return file;
    },
    /** Κέντρο στοιχείου: CSS selector ή ορατό κείμενο κουμπιού/συνδέσμου. */
    async center(target) {
      const js = `(() => {
        const t = ${JSON.stringify(target)};
        let el = null;
        try { el = document.querySelector(t); } catch {}
        if (!el) el = [...document.querySelectorAll('button, a, label, [role=switch], [role=tab]')].find(e => e.textContent.replace(/\\s+/g,' ').trim() === t)
                 || [...document.querySelectorAll('button, a, label, [role=switch], [role=tab]')].find(e => e.textContent.replace(/\\s+/g,' ').trim().startsWith(t))
                 || [...document.querySelectorAll('button, a, label, [role=switch], [role=tab]')].find(e => e.textContent.replace(/\\s+/g,' ').includes(t));
        if (!el) return null;
        el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`;
      const t0 = Date.now();
      while (Date.now() - t0 < 8000) {
        const c = await api.eval(js);
        if (c) return c;
        await sleep(150);
      }
      throw new Error("δεν βρέθηκε: " + target);
    },
    /** Ορατός «κέρσορας» (κουκκίδα) για το βίντεο: κινείται ομαλά και «πατάει». */
    async cursorTo(x, y, ms = 450) {
      await api.eval(`(() => {
        let c = document.getElementById('__demo_cursor');
        if (!c) {
          c = document.createElement('div'); c.id = '__demo_cursor';
          c.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(0,0,0,.28);border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.35);pointer-events:none;transition:transform ${ms}ms cubic-bezier(.3,.7,.2,1), opacity .2s;transform:translate(' + (innerWidth/2) + 'px,' + (innerHeight*0.6) + 'px)';
          document.documentElement.appendChild(c);
        }
        c.style.transitionDuration = '${ms}ms, .2s';
        c.style.transform = 'translate(${x}px, ${y}px)';
      })()`);
      await sleep(ms);
    },
    async pulse() {
      await api.eval(`(() => { const c = document.getElementById('__demo_cursor'); if (!c) return; c.animate([{ boxShadow: '0 0 0 0 rgba(255,210,31,.9)' }, { boxShadow: '0 0 0 18px rgba(255,210,31,0)' }], { duration: 450 }); })()`);
    },
    async click(target, { move = 450 } = {}) {
      const { x, y } = await api.center(target);
      await api.cursorTo(x, y, move);
      await api.pulse();
      for (const type of ["mousePressed", "mouseReleased"])
        await s("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
      await sleep(150);
    },
    async type(text, { cps = 14 } = {}) {
      for (const ch of text) {
        await s("Input.insertText", { text: ch });
        await sleep(1000 / cps + (Math.random() * 40 - 20));
      }
    },
    async key(key) {
      const map = { Enter: { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }, Tab: { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }, Escape: { key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 } };
      const k = map[key];
      await s("Input.dispatchKeyEvent", { type: "keyDown", ...k });
      await s("Input.dispatchKeyEvent", { type: "keyUp", ...k });
    },
    hideCursor() {
      return api.eval(`document.getElementById('__demo_cursor')?.remove()`);
    },
  };
  return api;
}

export async function newWindow(cdp, url, { x, y, w, h }) {
  const { targetId } = await cdp.send("Target.createTarget", { url, newWindow: true });
  const { windowId } = await cdp.send("Browser.getWindowForTarget", { targetId });
  await cdp.send("Browser.setWindowBounds", { windowId, bounds: { left: x, top: y, width: w, height: h, windowState: "normal" } });
  return targetId;
}

/** Δεύτερο παράθυρο «εφαρμογής» (χωρίς μπάρες του Chrome) στο ίδιο προφίλ, σε συγκεκριμένη θέση. */
export async function openAppWindow(cdp, launchOpts, url, { x, y, w, h }) {
  const before = new Set((await cdp.send("Target.getTargets")).targetInfos.map((t) => t.targetId));
  launchChrome({ ...launchOpts, url });
  for (let i = 0; i < 100; i++) {
    const { targetInfos } = await cdp.send("Target.getTargets");
    const t = targetInfos.find((t) => t.type === "page" && !before.has(t.targetId));
    if (t) {
      const { windowId } = await cdp.send("Browser.getWindowForTarget", { targetId: t.targetId });
      await cdp.send("Browser.setWindowBounds", { windowId, bounds: { left: x, top: y, width: w, height: h, windowState: "normal" } });
      return t.targetId;
    }
    await sleep(100);
  }
  throw new Error("δεν άνοιξε δεύτερο παράθυρο");
}

export async function firstPageTarget(cdp) {
  const { targetInfos } = await cdp.send("Target.getTargets");
  return targetInfos.find((t) => t.type === "page").targetId;
}

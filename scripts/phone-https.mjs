#!/usr/bin/env node
/**
 * Το demo από το ΚΙΝΗΤΟ, στο ίδιο Wi-Fi (ή στο hotspot του κινητού), χωρίς να βγει η εφαρμογή στο internet.
 *
 * Ο browser του κινητού ανοίγει κάμερα/μικρόφωνο ΜΟΝΟ σε https. Αυτό το script:
 *  1. φτιάχνει (μία φορά) ένα δικό μας πιστοποιητικό για τις τοπικές διευθύνσεις του υπολογιστή (.cert/, εκτός git),
 *  2. ανοίγει https στη θύρα 3001 (σε όλο το τοπικό δίκτυο) και προωθεί τα πάντα στο `next dev` (localhost:3000),
 *  3. τυπώνει τη διεύθυνση και ένα QR για να την ανοίξεις από το κινητό.
 *
 * Χρήση (με τον `next dev` να τρέχει ήδη στο 3000):  node scripts/phone-https.mjs
 * Στο κινητό: «Μη ασφαλής σύνδεση» → «Για προχωρημένους» → «Συνέχεια» (το πιστοποιητικό είναι δικό μας, όχι αρχής).
 * Σε WSL (mirrored): το firewall του Hyper-V θέλει μία φορά κανόνα για τη θύρα 3001 (βλ. docs/communication-contract.md §12.6).
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import QRCode from "qrcode";

const PORT = Number(process.env.PHONE_HTTPS_PORT ?? 3001);
const TARGET_PORT = Number(process.env.PORT ?? 3000);
const ROOT = path.resolve(import.meta.dirname, "..");
const CERT_DIR = path.join(ROOT, ".cert");

/** Οι τοπικές IPv4 του υπολογιστή (Wi-Fi, Ethernet, hotspot). Όχι loopback, όχι link-local. */
function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a && a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254."))
    .map((a) => a.address);
}

/** Πιστοποιητικό για localhost + όλες τις τοπικές IP. Ξαναφτιάχνεται μόνο αν άλλαξαν οι IP. */
function certificate(ips) {
  mkdirSync(CERT_DIR, { recursive: true });
  const key = path.join(CERT_DIR, "phone-key.pem");
  const cert = path.join(CERT_DIR, "phone-cert.pem");
  const stamp = path.join(CERT_DIR, "phone-ips.txt");
  const wanted = [...ips].sort().join(",");
  if (!existsSync(key) || !existsSync(cert) || !existsSync(stamp) || readFileSync(stamp, "utf8") !== wanted) {
    const san = ["DNS:localhost", "IP:127.0.0.1", ...ips.map((ip) => `IP:${ip}`)].join(",");
    execFileSync(
      "openssl",
      ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "30"]
        .concat(["-keyout", key, "-out", cert, "-subj", "/CN=UNIFY demo (τοπικό)", "-addext", `subjectAltName=${san}`]),
      { stdio: "ignore" },
    );
    writeFileSync(stamp, wanted);
  }
  return { key: readFileSync(key), cert: readFileSync(cert) };
}

const ips = lanAddresses();
if (ips.length === 0) {
  console.error("Δεν βρέθηκε τοπικό δίκτυο. Σύνδεσε τον υπολογιστή στο Wi-Fi (ή στο hotspot του κινητού) και ξανατρέξε.");
  process.exit(1);
}

// Προώθηση HTTP: ίδια διαδρομή και headers, με ένδειξη ότι ο browser ήρθε από https.
const server = https.createServer(certificate(ips), (req, res) => {
  const upstream = http.request(
    {
      host: "127.0.0.1",
      port: TARGET_PORT,
      method: req.method,
      path: req.url,
      headers: { ...req.headers, "x-forwarded-proto": "https", "x-forwarded-host": req.headers.host ?? "" },
    },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on("error", () => {
    if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    res.end(`Ο server της εφαρμογής δεν απαντά στη θύρα ${TARGET_PORT}. Τρέξε πρώτα «npm run dev».`);
  });
  req.pipe(upstream);
});

// Προώθηση WebSocket (ζωντανή ανανέωση του next dev).
server.on("upgrade", (req, socket, head) => {
  const upstream = net.connect(TARGET_PORT, "127.0.0.1", () => {
    const headers = Object.entries(req.headers).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`);
    upstream.write([`${req.method} ${req.url} HTTP/1.1`, ...headers, "", ""].join("\r\n"));
    if (head?.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});

server.listen(PORT, "0.0.0.0", async () => {
  const urls = ips.map((ip) => `https://${ip}:${PORT}`);
  console.log(`\nUNIFY από το κινητό (https → localhost:${TARGET_PORT})\n`);
  for (const url of urls) console.log(`  ${url}`);
  console.log("\nΣκάναρε με την κάμερα του κινητού:\n");
  console.log(await QRCode.toString(urls[0], { type: "terminal", small: true }));
  console.log("Στο κινητό: «Μη ασφαλής σύνδεση» → «Για προχωρημένους» → «Συνέχεια». Ctrl+C για να σταματήσει.\n");
});
server.on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? `Η θύρα ${PORT} είναι ήδη πιασμένη (τρέχει ήδη;).` : String(e));
  process.exit(1);
});

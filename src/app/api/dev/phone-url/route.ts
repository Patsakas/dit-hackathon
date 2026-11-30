/**
 * ΜΟΝΟ στο development: η https διεύθυνση του υπολογιστή στο τοπικό δίκτυο, για το QR της κλήσης
 * (το κινητό δεν μπορεί να ανοίξει το «localhost» του υπολογιστή). Επιστρέφει κάτι μόνο αν τρέχει το
 * `node scripts/phone-https.mjs` (θύρα 3001). Σε production απαντά πάντα { url: null }.
 */

import net from "node:net";
import os from "node:os";

const PHONE_PORT = Number(process.env.PHONE_HTTPS_PORT ?? 3001);

function listening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "127.0.0.1" });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(400, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

export async function GET() {
  if (process.env.NODE_ENV !== "development") return Response.json({ url: null });
  const ip = Object.values(os.networkInterfaces())
    .flat()
    .find((a) => a && a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254."))?.address;
  if (!ip || !(await listening(PHONE_PORT))) return Response.json({ url: null });
  return Response.json({ url: `https://${ip}:${PHONE_PORT}` });
}

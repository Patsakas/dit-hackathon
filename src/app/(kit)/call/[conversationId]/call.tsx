"use client";

/**
 * Βιντεοκλήση με ζωντανούς υπότιτλους και νοηματική, ΑΚΡΙΒΩΣ όπως το UI kit (VideoCallScreen).
 *
 *  - Βίντεο/ήχος: WebRTC απευθείας από συσκευή σε συσκευή (peer-to-peer). Η «χειραψία» περνά από
 *    private κανάλι μόνο για τα μέλη της συνομιλίας (= μόνο μετά από match). Τίποτα δεν αποθηκεύεται.
 *  - Υπότιτλοι: η ομιλία μου → κείμενο (bridge.listen) → live room → ο άλλος τα βλέπει/ακούει
 *    όπως λέει το ΔΙΚΟ του προφίλ (planLiveDelivery). Ίδιο με το /live.
 *  - Νοηματική: το πάνελ του live (SignPanel) → caption με via:"sign" → ο τυφλός την ακούει.
 *  - QR: σκανάρεις με το κινητό και μπαίνεις ως το άλλο demo πρόσωπο (δεύτερη κάμερα, ίδιος διάλογος).
 */

import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { withPerson } from "@/components/greek";
import { useAnnounce } from "@/components/ui/announcer";
import { NO_NEEDS, useAccessibility } from "@/features/accessibility/provider";
import { bridge, planLiveDelivery } from "@/features/bridge";
import { data, joinCall, type CallChannel, type CallSignal } from "@/features/data";
import { Button } from "@/gefyra/components/Button";
import { VideoCallScreen } from "@/gefyra/screens/VideoCallScreen";
import type { ListenHandle } from "@/lib/contracts";
import type { AccessibilityProfile, LiveEvent, LiveRoom, PublicProfile } from "@/lib/types";
import { SignPanel } from "@/app/(app)/live/[conversationId]/SignPanel";

/**
 * STUN για τη διαδρομή μέσα από router. Προαιρετικά TURN (ρελέ) από το env, για δίκτυα όπου οι συσκευές δεν
 * «βλέπουν» η μία την άλλη (hotspot, Wi-Fi με απομόνωση). Το TURN δεν βλέπει περιεχόμενο: το βίντεο είναι
 * κρυπτογραφημένο από άκρη σε άκρη (DTLS-SRTP).
 */
const TURN_URLS = process.env.NEXT_PUBLIC_TURN_URLS?.split(",").filter(Boolean) ?? [];
const ICE: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    ...(TURN_URLS.length
      ? [{ urls: TURN_URLS, username: process.env.NEXT_PUBLIC_TURN_USERNAME, credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL }]
      : []),
  ],
};
const PARTIAL_THROTTLE_MS = 150;

type Phase = "starting" | "waiting" | "connected" | "ended" | "error";

/**
 * Διάγνωση κλήσης: ΜΟΝΟ καταστάσεις, ποτέ περιεχόμενο. Στο development πάει και στον server
 * (/api/dev/call-log), για να φαίνεται τι κάνει και το κινητό. Αλλού μόνο με localStorage["unify-debug-call"] = "1".
 */
const DEV = process.env.NODE_ENV === "development";
const debugQueue: unknown[] = [];
let debugTimer: number | undefined;
function deviceTag() {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "other";
  return `${os}·${window.location.hostname === "localhost" ? "localhost" : "lan"}`;
}
function debug(...args: unknown[]) {
  try {
    if (localStorage.getItem("unify-debug-call") === "1") console.info("[call]", ...args);
  } catch {
    /* χωρίς storage: χωρίς διάγνωση */
  }
  if (!DEV) return;
  debugQueue.push(args);
  window.clearTimeout(debugTimer);
  debugTimer = window.setTimeout(() => {
    const items = debugQueue.splice(0);
    void fetch("/api/dev/call-log", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ device: deviceTag(), items }),
      keepalive: true,
    }).catch(() => {});
  }, 400);
}

/** Τύπος μιας διαδρομής ICE, χωρίς τίποτα άλλο: host/srflx/relay, udp/tcp, IPv4/IPv6/mDNS. */
function describeCandidate(candidate: string) {
  const parts = candidate.split(" ");
  const address = parts[4] ?? "";
  const kind = address.endsWith(".local") ? "mdns" : address.includes(":") ? "ipv6" : "ipv4";
  return `${parts[7] ?? "?"}/${parts[2]?.toLowerCase() ?? "?"}/${kind}${kind === "ipv4" ? `:${address}` : ""}`;
}

function isLocalHost() {
  return ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
}

export function Call({ params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = use(params);
  const router = useRouter();
  const announce = useAnnounce();
  const { user, profile } = useAccessibility();
  const [other, setOther] = useState<PublicProfile | null>(null);
  const [phase, setPhase] = useState<Phase>("starting");
  const [error, setError] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [captionVia, setCaptionVia] = useState<"sign-to-voice" | "voice-to-text">("voice-to-text");
  const [elapsed, setElapsed] = useState(0);
  const [qr, setQr] = useState<{ url: string; image: string } | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [signOpen, setSignOpen] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);

  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const local = useRef<MediaStream | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const signal = useRef<CallChannel | null>(null);
  const room = useRef<LiveRoom | null>(null);
  const listen = useRef<ListenHandle | null>(null);
  const micOn = useRef(true);
  const makingOffer = useRef(false);
  const connectedAt = useRef<number | null>(null);
  const live = useRef({ other, profile, announce });
  useEffect(() => {
    live.current = { other, profile, announce };
  });

  const myProfile: AccessibilityProfile = profile ?? {
    userId: user?.id ?? "",
    needs: NO_NEEDS,
    prefs: { sendMode: "text", receiveText: "text", receiveVoice: "text", autoPlayAudio: false, easyRead: false, smartReplies: false, textScale: 1, highContrast: false, reduceMotion: false, largeTargets: false, visualAlerts: false },
  };

  // ── Peer connection (perfect negotiation: «ευγενικός» = ο μικρότερος id) ──
  const newPeer = useCallback(() => {
    pc.current?.close();
    const peer = new RTCPeerConnection(ICE);
    pc.current = peer;
    local.current?.getTracks().forEach((t) => peer.addTrack(t, local.current as MediaStream));
    peer.ontrack = ({ track, streams }) => {
      debug("track", track.kind);
      const video = remoteVideo.current;
      if (video && streams[0] && video.srcObject !== streams[0]) {
        video.srcObject = streams[0];
        video.muted = false;
        video.play().then(
          () => debug("play", "ok"),
          (e) => {
            // iPhone/Safari: χωρίς πάτημα δεν παίζει ΜΕ ήχο. Παίζουμε βουβά (να φαίνεται η εικόνα) και
            // ζητάμε ένα πάτημα για τον ήχο.
            debug("play", "blocked", e instanceof DOMException ? e.name : "error");
            video.muted = true;
            void video.play().catch(() => {});
            setNeedsTap(true);
          },
        );
      }
    };
    peer.onicecandidate = ({ candidate }) => {
      if (candidate) {
        debug("local candidate", describeCandidate(candidate.candidate));
        signal.current?.send({ kind: "candidate", candidate: candidate.toJSON() });
      } else debug("local candidates done");
    };
    peer.oniceconnectionstatechange = () => debug("ice", peer.iceConnectionState);
    peer.onicegatheringstatechange = () => debug("gathering", peer.iceGatheringState);
    peer.onconnectionstatechange = () => {
      debug("connection", peer.connectionState);
      if (peer.connectionState === "connected") {
        connectedAt.current ??= Date.now();
        setPhase("connected");
        live.current.announce(`Η κλήση συνδέθηκε${live.current.other ? ` ${withPerson(live.current.other)}` : ""}.`);
      } else if (peer.connectionState === "failed") {
        setError(
          "Η σύνδεση βίντεο δεν έγινε: οι δύο συσκευές δεν βρήκαν δρόμο η μία προς την άλλη. Αν το ένα κινητό κάνει hotspot στο άλλο, η κλήση ανάμεσά τους δεν περνά: συνδέστε και τις δύο συσκευές σε άλλο Wi-Fi ή hotspot, και ξαναμπείτε στην κλήση.",
        );
        setPhase("error");
      }
    };
    peer.onnegotiationneeded = async () => {
      try {
        makingOffer.current = true;
        await peer.setLocalDescription();
        signal.current?.send({ kind: "offer", sdp: peer.localDescription!.toJSON() });
      } finally {
        makingOffer.current = false;
      }
    };
    return peer;
  }, []);

  /** Candidates που έφτασαν πριν από την προσφορά: μπαίνουν μόλις υπάρξει remote description. */
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);

  const flushCandidates = useCallback(async (peer: RTCPeerConnection) => {
    const list = pendingCandidates.current.splice(0);
    for (const c of list) await peer.addIceCandidate(c).catch((e) => debug("candidate error", String(e)));
  }, []);

  const onSignal = useCallback(
    async (s: CallSignal) => {
      const polite = (user?.id ?? "") < s.from;
      debug("signal in", s.kind, "polite", polite, "state", pc.current?.signalingState);
      if (s.kind === "hello") {
        // Ο άλλος μόλις μπήκε (ή ξαναμπήκε): ΕΜΕΙΣ ξεκινάμε καινούργια σύνδεση (η προσφορά φεύγει από το
        // onnegotiationneeded) και απαντάμε «welcome», όχι «hello», για να μη γίνει ατελείωτος κύκλος.
        pendingCandidates.current = [];
        newPeer();
        signal.current?.send({ kind: "welcome" });
        return;
      }
      if (s.kind === "welcome") return; // ο άλλος ήταν ήδη εδώ: περιμένουμε την προσφορά του
      if (s.kind === "bye") {
        pc.current?.close();
        pc.current = null;
        pendingCandidates.current = [];
        if (remoteVideo.current) remoteVideo.current.srcObject = null;
        setPhase("waiting");
        connectedAt.current = null;
        live.current.announce("Ο άλλος βγήκε από την κλήση.");
        return;
      }
      if (s.kind === "candidate") {
        debug("remote candidate", describeCandidate(s.candidate.candidate ?? ""));
        const peer = pc.current;
        if (peer?.remoteDescription) await peer.addIceCandidate(s.candidate).catch((e) => debug("candidate error", String(e)));
        else pendingCandidates.current.push(s.candidate);
        return;
      }
      const peer = pc.current ?? newPeer();
      try {
        const collision = s.kind === "offer" && (makingOffer.current || peer.signalingState !== "stable");
        if (collision && !polite) return; // ο «αγενής» αγνοεί την ταυτόχρονη προσφορά (perfect negotiation)
        await peer.setRemoteDescription(s.sdp);
        await flushCandidates(peer);
        if (s.kind === "offer") {
          await peer.setLocalDescription();
          signal.current?.send({ kind: "answer", sdp: peer.localDescription!.toJSON() });
        }
      } catch (e) {
        // Μία αποτυχημένη χειραψία δεν σταματά την κλήση: η επόμενη προσφορά τη διορθώνει.
        debug("negotiation error", String(e));
      }
    },
    [newPeer, flushCandidates, user?.id],
  );

  // ── Έναρξη: κάμερα + μικρόφωνο, κανάλι χειραψίας, live room για υπότιτλους/νοηματική ──
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    (async () => {
      try {
        const conversations = await data.listConversations();
        const conv = conversations.find((c) => c.id === conversationId);
        const otherId = conv?.memberIds.find((id) => id !== user.id);
        if (!otherId) throw new Error("not-found");
        const person = await data.getProfile(otherId);
        if (stopped) return;
        setOther(person);

        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          setError("Η κάμερα ανοίγει μόνο από ασφαλή σύνδεση (https ή localhost). Άνοιξε την κλήση από το https link.");
          setPhase("error");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        local.current = stream;
        if (localVideo.current) localVideo.current.srcObject = stream;

        debug("start", { turn: TURN_URLS.length > 0, secure: window.isSecureContext });
        // Δεν φτιάχνουμε σύνδεση ακόμα: λέμε «hello», και όποιος ήδη περιμένει ξεκινά την προσφορά.
        signal.current = joinCall(conversationId, (s) => void onSignal(s), () => signal.current?.send({ kind: "hello" }));
        setPhase("waiting");

        room.current = data.joinLiveRoom(conversationId, (event: LiveEvent) => {
          if (event.type !== "caption" || event.senderId === user.id) return;
          const { other: o, profile: p, announce: say } = live.current;
          setCaption(event.text);
          setCaptionVia(event.via === "sign" ? "sign-to-voice" : "voice-to-text");
          const plan = planLiveDelivery(event, p ?? myProfile, o, { colocated: false });
          if (plan.speak && event.final) void bridge.speak(event.text, { voiceId: o?.voiceId });
          if (plan.announce && event.final) say(`${o?.displayName ?? ""}: ${event.text}`);
        });
        startCaptions();
      } catch (e) {
        if (stopped) return;
        const name = e instanceof DOMException ? e.name : "";
        setError(
          e instanceof Error && e.message === "not-found"
            ? "Δεν βρέθηκε αυτή η συνομιλία: η κλήση γίνεται μόνο μετά από match."
            : name === "NotAllowedError"
              ? "Δεν έδωσες άδεια για κάμερα και μικρόφωνο. Επίτρεψέ τα από τη γραμμή διευθύνσεων και ξαναμπές."
              : "Η κάμερα δεν άνοιξε. Κλείσε άλλες εφαρμογές που τη χρησιμοποιούν και ξαναμπές.",
        );
        setPhase("error");
      }
    })();
    return () => {
      stopped = true;
      listen.current?.stop();
      signal.current?.leave();
      room.current?.leave();
      pc.current?.close();
      local.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- μία φορά ανά συνομιλία/χρήστη
  }, [conversationId, user?.id]);

  /** Η ομιλία μου → υπότιτλοι για τον άλλον (μόνο όσο είναι ανοιχτό το μικρόφωνο). */
  function startCaptions() {
    if (!bridge.isListeningSupported() || listen.current) return;
    let last = 0;
    listen.current = bridge.listen(
      {
        onPartial: (text) => {
          const now = Date.now();
          if (now - last < PARTIAL_THROTTLE_MS) return;
          last = now;
          room.current?.send({ type: "caption", senderId: user?.id ?? "", text, final: false, at: now });
        },
        onFinal: (text) => room.current?.send({ type: "caption", senderId: user?.id ?? "", text, final: true, at: Date.now() }),
        onEnd: () => {
          listen.current = null;
          // Η αναγνώριση σταματά μόνη της μετά από σιωπή: ξαναξεκινά όσο το μικρόφωνο είναι ανοιχτό.
          if (micOn.current) window.setTimeout(startCaptions, 300);
        },
      },
      { continuous: true },
    );
  }

  // Διάγνωση (μόνο development): κάθε 3″ για 30″ από τη στιγμή που ξεκινά η σύνδεση, τι φτάνει πραγματικά.
  useEffect(() => {
    if (!DEV || phase === "starting" || phase === "error") return;
    let n = 0;
    const t = window.setInterval(async () => {
      const peer = pc.current;
      if (!peer || ++n > 10) return window.clearInterval(t);
      const stats = await peer.getStats().catch(() => null);
      if (!stats) return;
      let video: { bytes?: number; frames?: number } = {};
      let pair = "none";
      const byId = new Map<string, RTCStats & Record<string, unknown>>();
      stats.forEach((r) => byId.set(r.id, r as RTCStats & Record<string, unknown>));
      stats.forEach((r) => {
        const x = r as RTCStats & Record<string, unknown>;
        if (x.type === "inbound-rtp" && x.kind === "video") video = { bytes: x.bytesReceived as number, frames: x.framesDecoded as number };
        if (x.type === "candidate-pair" && x.nominated) {
          const l = byId.get(x.localCandidateId as string);
          const rem = byId.get(x.remoteCandidateId as string);
          pair = `${x.state} ${l?.candidateType}/${l?.protocol} → ${rem?.candidateType}/${rem?.protocol}`;
        }
      });
      debug("stats", { ice: peer.iceConnectionState, pair, video, muted: remoteVideo.current?.muted, paused: remoteVideo.current?.paused });
    }, 3000);
    return () => window.clearInterval(t);
  }, [phase]);

  // Χρόνος κλήσης
  useEffect(() => {
    if (phase !== "connected") return;
    const t = window.setInterval(() => setElapsed(Math.floor((Date.now() - (connectedAt.current ?? Date.now())) / 1000)), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  // QR για δεύτερη συσκευή: μπαίνει ως το άλλο demo πρόσωπο. Από το «localhost» το κινητό δεν φτάνει τον
  // υπολογιστή: τότε παίρνουμε την https διεύθυνση του τοπικού δικτύου (scripts/phone-https.mjs). Ξαναδοκιμάζει
  // κάθε φορά που ανοίγει το παράθυρο του QR (αν ξεκίνησε το script στο μεταξύ).
  useEffect(() => {
    if (!other || !showQr) return;
    let alive = true;
    (async () => {
      let base = isLocalHost() ? process.env.NEXT_PUBLIC_SITE_URL || "" : window.location.origin;
      if (!base) {
        const res = await fetch("/api/dev/phone-url").catch(() => null);
        base = ((await res?.json().catch(() => null)) as { url?: string | null } | null)?.url ?? "";
      }
      if (!alive) return;
      if (!base) return setQr(null);
      const url = `${base.replace(/\/$/, "")}/call/join?c=${encodeURIComponent(conversationId)}&as=${encodeURIComponent(other.id)}`;
      const image = await QRCode.toDataURL(url, { margin: 1, width: 220 }).catch(() => null);
      if (alive) setQr(image ? { url, image } : null);
    })();
    return () => {
      alive = false;
    };
  }, [other, conversationId, showQr]);

  const duration = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const otherName = other?.displayName ?? "";
  const status =
    phase === "connected"
      ? `Σε κλήση · ${duration}`
      : phase === "waiting"
        ? `Περιμένουμε ${other ? withPerson(other).replace(/^με /, "") : ""}…`
        : phase === "error"
          ? "Η κλήση δεν ξεκίνησε"
          : "Σύνδεση…";

  return (
    <VideoCallScreen
      contactName={otherName}
      statusText={status}
      caption={caption || (phase === "connected" ? "Οι υπότιτλοι θα εμφανιστούν εδώ." : "")}
      captionVia={captionVia}
      remoteVideo={
        <video
          ref={remoteVideo}
          autoPlay
          playsInline
          aria-label={otherName ? `Βίντεο: ${otherName}` : "Βίντεο του άλλου"}
          style={{ width: "100%", height: "100%", objectFit: "cover", background: "#120a24" }}
        />
      }
      selfVideo={
        <video
          ref={localVideo}
          autoPlay
          playsInline
          muted
          aria-label="Η κάμερά σου"
          style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }}
        />
      }
      onEnd={() => router.push(`/chat/${conversationId}`)}
      onToggleMic={(on) => {
        micOn.current = on;
        local.current?.getAudioTracks().forEach((t) => (t.enabled = on));
        if (on) startCaptions();
        else listen.current?.stop();
      }}
      onToggleCamera={(on) => local.current?.getVideoTracks().forEach((t) => (t.enabled = on))}
      extraControls={
        <>
          <Button size="md" icon="hand" aria-pressed={signOpen} onClick={() => setSignOpen((o) => !o)}>
            Νοηματική
          </Button>
          <Button size="md" icon="qr" aria-pressed={showQr} onClick={() => setShowQr((o) => !o)}>
            Κινητό (QR)
          </Button>
        </>
      }
    >
      {error ? (
        <div className="gf-call__sheet" role="alert">
          <p className="gf-alert__text">{error}</p>
        </div>
      ) : null}
      {needsTap ? (
        <div className="gf-call__sheet">
          <Button
            block
            icon="play"
            onClick={() => {
              const video = remoteVideo.current;
              if (video) {
                video.muted = false;
                void video.play().catch(() => {});
              }
              setNeedsTap(false);
            }}
          >
            Πάτα για να ακούς τον ήχο
          </Button>
        </div>
      ) : null}
      {showQr ? (
        <section className="gf-call__sheet" aria-label="Σύνδεση δεύτερης συσκευής">
          {qr ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, textAlign: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- QR που φτιάχνεται στον browser (data URL) */}
              <img src={qr.image} alt={`QR: άνοιξε την κλήση ως ${otherName} από το κινητό`} width={200} height={200} />
              <p className="gf-alert__text" style={{ fontSize: 16 }}>
                Σκάναρε με την κάμερα του κινητού: μπαίνεις ως {otherName} και η κλήση συνδέεται.
              </p>
              <p style={{ fontSize: 14, wordBreak: "break-all" }}>{qr.url}</p>
              <p style={{ fontSize: 14 }}>
                Στο κινητό θα δεις «Μη ασφαλής σύνδεση»: πάτα «Για προχωρημένους» και «Συνέχεια» (το πιστοποιητικό είναι
                δικό μας, για το τοπικό δίκτυο).
              </p>
              <Button size="md" variant="outline" onClick={() => void navigator.clipboard?.writeText(qr.url)}>
                Αντιγραφή συνδέσμου
              </Button>
            </div>
          ) : (
            <p className="gf-alert__text" style={{ fontSize: 16 }}>
              Το κινητό χρειάζεται https για να ανοίξει την κάμερα. Στον υπολογιστή τρέξε «node scripts/phone-https.mjs»,
              με το κινητό στο ίδιο Wi-Fi ή hotspot, και άνοιξε ξανά αυτό το παράθυρο: το QR θα εμφανιστεί εδώ.
            </p>
          )}
        </section>
      ) : null}
      {signOpen ? (
        <section className="gf-call__sheet" aria-label="Νοηματική">
          <SignPanel
            large={false}
            previous={caption || undefined}
            onPartial={(gloss) =>
              room.current?.send({
                type: "caption",
                senderId: user?.id ?? "",
                via: "sign",
                gloss,
                text: gloss.join(" · "),
                final: false,
                at: Date.now(),
              })
            }
            onSend={(text, gloss) => {
              room.current?.send({ type: "caption", senderId: user?.id ?? "", via: "sign", gloss, text, final: true, at: Date.now() });
              setCaption(text);
              setCaptionVia("sign-to-voice");
            }}
          />
        </section>
      ) : null}
    </VideoCallScreen>
  );
}

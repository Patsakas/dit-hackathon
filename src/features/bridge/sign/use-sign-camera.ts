"use client";

/**
 * Κάμερα + αναγνώριση χεριών + τμηματοποίηση, για React. Ιδιοκτησία: `ai-bridge`.
 *   const cam = useSignCamera({ active, onSegment });
 *   <video ref={cam.videoRef} … /> <canvas ref={cam.canvasRef} … />
 * Κάθε φορά που κατεβαίνουν τα χέρια (τέλος νοήματος), καλείται το `onSegment(ακολουθία)`.
 * Το βίντεο μένει στη συσκευή: δεν στέλνεται, δεν αποθηκεύεται (Ι12).
 */

import { useEffect, useRef, useState } from "react";
import { cameraErrorCode, describeCameraError, detectHands, loadHandLandmarker, openCamera, openScreen } from "./camera";
import { Segmenter, type HandFrame } from "./engine";

export type SignCameraStatus = "starting" | "ready" | "error";

/** Τα σημεία των χεριών πάνω στο βίντεο: δείχνει στον χρήστη ότι η Γέφυρα «βλέπει» τα χέρια του. */
function drawHands(canvas: HTMLCanvasElement, video: HTMLVideoElement, frame: HandFrame | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
  if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!frame) return;
  ctx.fillStyle = "#ff7a45";
  for (const hand of frame.hands) {
    for (const p of hand.points) {
      ctx.beginPath();
      ctx.arc(p.x * canvas.width, p.y * canvas.height, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function useSignCamera({
  active,
  onSegment,
  onFrame,
  source = "camera",
}: {
  active: boolean;
  onSegment(sequence: number[]): void;
  /** Κάθε frame (για εγγραφή με χρόνο, π.χ. «Πρόσθεσε στο λεξιλόγιο» 8 δευτερολέπτων). */
  onFrame?(frame: HandFrame | null, now: number): void;
  /** "screen": εικόνα από άλλη καρτέλα/οθόνη (π.χ. βίντεο λεξικού ΕΝΓ), αντί για την κάμερα. */
  source?: "camera" | "screen";
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<SignCameraStatus>("starting");
  const [error, setError] = useState<string | null>(null);
  const [handsVisible, setHandsVisible] = useState(false);
  const onSegmentRef = useRef(onSegment);
  const onFrameRef = useRef(onFrame);
  useEffect(() => {
    onSegmentRef.current = onSegment;
    onFrameRef.current = onFrame;
  });

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let raf = 0;
    let lastHands = false;
    const segmenter = new Segmenter();
    const videoEl = videoRef.current;

    (async () => {
      try {
        stream = source === "screen" ? await openScreen() : await openCamera();
      } catch (e) {
        if (!stopped) {
          setError(
            source === "screen"
              ? "Δεν επιλέχθηκε καρτέλα. Πάτα ξανά «Από καρτέλα» και διάλεξε την καρτέλα με το βίντεο."
              : describeCameraError(cameraErrorCode(e)),
          );
          setStatus("error");
        }
        return;
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      const video = videoEl;
      if (!video) return;
      video.srcObject = stream;
      await video.play().catch(() => {});

      let landmarker;
      try {
        landmarker = await loadHandLandmarker();
      } catch {
        if (!stopped) {
          setError(describeCameraError("model"));
          setStatus("error");
        }
        return;
      }
      if (stopped) return;
      setError(null);
      setStatus("ready");

      let lastTime = -1;
      const loop = () => {
        if (stopped) return;
        if (video.readyState >= 2 && video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          const now = performance.now();
          let frame: HandFrame | null = null;
          try {
            frame = detectHands(landmarker, video, now);
          } catch {
            frame = null;
          }
          if (canvasRef.current) drawHands(canvasRef.current, video, frame);
          if (Boolean(frame) !== lastHands) {
            lastHands = Boolean(frame);
            setHandsVisible(lastHands);
          }
          onFrameRef.current?.(frame, now);
          const sequence = segmenter.push(frame, now);
          if (sequence) onSegmentRef.current(sequence);
        }
        raf = requestAnimationFrame(loop);
      };
      loop();
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      if (videoEl) videoEl.srcObject = null;
      setStatus("starting");
      setHandsVisible(false);
    };
  }, [active, source]);

  return { videoRef, canvasRef, status, error, handsVisible };
}

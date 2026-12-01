/**
 * imageToIslService.js
 * MOUNAM AI-Powered Image-to-ISL Recognition Service (JavaScript)
 *
 * Uses:
 * - MediaPipe JavaScript (@mediapipe/tasks-vision HandLandmarker in IMAGE mode)
 * - Java Backend REST API (/api/v1/isl/*) for image header validation & trained ISL landmark classification
 * - Web Speech API (window.speechSynthesis) for English voice synthesis (Play & Replay)
 */

import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

let imageHandLandmarker = null;
let isInitializingLandmarker = false;

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],     // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],     // Index
  [5, 9], [9, 10], [10, 11], [11, 12],// Middle
  [9, 13], [13, 14], [14, 15], [15, 16], // Ring
  [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
  [0, 17],                            // Palm base
];

/**
 * Initialize MediaPipe HandLandmarker specifically in IMAGE mode for static image uploads.
 */
export async function initializeImageHandLandmarker() {
  if (imageHandLandmarker) return imageHandLandmarker;

  if (isInitializingLandmarker) {
    while (isInitializingLandmarker) {
      await new Promise((r) => setTimeout(r, 60));
    }
    if (imageHandLandmarker) return imageHandLandmarker;
  }

  isInitializingLandmarker = true;
  try {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
    );

    const modelPath =
      'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

    try {
      imageHandLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelPath, delegate: 'GPU' },
        runningMode: 'IMAGE',
        numHands: 2,
        minHandDetectionConfidence: 0.45,
        minHandPresenceConfidence: 0.45,
      });
    } catch {
      // Clean fallback to CPU WASM delegate if GPU delegate is unavailable
      imageHandLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelPath, delegate: 'CPU' },
        runningMode: 'IMAGE',
        numHands: 2,
        minHandDetectionConfidence: 0.45,
        minHandPresenceConfidence: 0.45,
      });
    }

    return imageHandLandmarker;
  } finally {
    isInitializingLandmarker = false;
  }
}

/**
 * Validate uploaded JPG / JPEG / PNG file both locally and with Java backend magic-byte check.
 */
export async function validateUploadedImageFile(file) {
  if (!file) {
    throw new Error('No image file selected.');
  }

  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
  const allowedExt = /\.(jpg|jpeg|png)$/i;
  if (!allowedTypes.includes(file.type) && !allowedExt.test(file.name)) {
    throw new Error('Unsupported file type. Only JPG, JPEG, and PNG images are allowed.');
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image exceeds the 15 MB limit.');
  }

  // Read first 16 bytes for Java backend magic-byte header validation
  const headerSlice = await file.slice(0, 16).arrayBuffer();
  const bytes = new Uint8Array(headerSlice);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const headerBase64 = btoa(binary);

  const resp = await fetch('/api/v1/isl/validate-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      byteSize: file.size,
      headerBase64,
    }),
  });

  if (!resp.ok) {
    const errPayload = await resp.json().catch(() => ({}));
    throw new Error(errPayload.error || 'Java backend rejected the uploaded image format.');
  }

  return resp.json();
}

/**
 * Detect hand landmarks on an HTMLImageElement using MediaPipe JavaScript.
 */
export async function detectHandLandmarksFromImage(imageElement) {
  const landmarker = await initializeImageHandLandmarker();
  const result = landmarker.detect(imageElement);

  const hands = (result.landmarks || []).map((pts) =>
    pts.map((p) => ({ x: p.x, y: p.y, z: p.z }))
  );

  const handedness = (result.handednesses || []).map(
    (h) => (h && h[0] ? h[0].categoryName || h[0].displayName || 'Unknown' : 'Unknown')
  );

  return { hands, handedness };
}

/**
 * Render the uploaded image + MediaPipe 21-point hand skeleton landmarks onto an HTML Canvas.
 */
export function drawImageAndLandmarks(canvas, imageElement, hands, handedness = []) {
  if (!canvas || !imageElement) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const imgW = imageElement.naturalWidth || imageElement.width || 640;
  const imgH = imageElement.naturalHeight || imageElement.height || 480;
  canvas.width = imgW;
  canvas.height = imgH;

  ctx.clearRect(0, 0, imgW, imgH);
  ctx.drawImage(imageElement, 0, 0, imgW, imgH);

  if (!hands || hands.length === 0) return;

  const lineWidth = Math.max(2, Math.round(Math.min(imgW, imgH) * 0.005));
  const dotRadius = Math.max(4, Math.round(Math.min(imgW, imgH) * 0.008));

  hands.forEach((landmarks, handIdx) => {
    // Draw anatomical bone connections
    ctx.strokeStyle = handIdx === 0 ? '#9333ea' : '#06b6d4';
    ctx.lineWidth = lineWidth;
    for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
      const p1 = landmarks[startIdx];
      const p2 = landmarks[endIdx];
      if (p1 && p2) {
        ctx.beginPath();
        ctx.moveTo(p1.x * imgW, p1.y * imgH);
        ctx.lineTo(p2.x * imgW, p2.y * imgH);
        ctx.stroke();
      }
    }

    // Draw 21 landmark keypoints
    landmarks.forEach((pt, i) => {
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.beginPath();
      ctx.arc(pt.x * imgW, pt.y * imgH, isTip ? dotRadius * 1.35 : dotRadius, 0, 2 * Math.PI);
      ctx.fillStyle = isTip ? '#38bdf8' : i === 0 ? '#10b981' : '#f472b6';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, lineWidth * 0.45);
      ctx.stroke();
    });

    // Label wrist with detected handedness
    const wrist = landmarks[0];
    if (wrist) {
      const label = `${handedness[handIdx] || `Hand ${handIdx + 1}`}`;
      ctx.font = `bold ${Math.max(12, Math.round(imgH * 0.032))}px sans-serif`;
      const x = Math.max(8, Math.min(imgW - 100, wrist.x * imgW - 24));
      const y = Math.min(imgH - 12, wrist.y * imgH + 24);
      ctx.fillStyle = 'rgba(17, 24, 39, 0.8)';
      ctx.fillRect(x - 6, y - 16, ctx.measureText(label).width + 12, 22);
      ctx.fillStyle = '#e9d5ff';
      ctx.fillText(label, x, y);
    }
  });
}

/**
 * Send extracted MediaPipe landmarks to the Java ISL Backend classifier.
 */
export async function classifyLandmarksWithJavaBackend(hands, handedness) {
  const resp = await fetch('/api/v1/isl/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hands, handedness }),
  });

  if (!resp.ok) {
    throw new Error(`Java ISL backend error (${resp.status})`);
  }

  return resp.json();
}

/**
 * Fetch supported ISL gestures from Java backend.
 */
export async function fetchSupportedISLGestures() {
  const resp = await fetch('/api/v1/isl/supported-gestures');
  if (!resp.ok) return [];
  const data = await resp.json();
  return data.gestures || [];
}

/**
 * Check Java backend health status.
 */
export async function checkJavaBackendHealth() {
  try {
    const resp = await fetch('/api/v1/isl/health');
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

/**
 * Convert recognized English text into natural English speech using the Web Speech API.
 */
export function speakEnglishWithWebSpeech(text, { rate = 1.0, onStart, onEnd, onError } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onError) onError('Web Speech API is not supported in this browser.');
    return false;
  }

  const trimmed = (text || '').trim();
  if (!trimmed) return false;

  // Cancel queued/active utterances cleanly before speaking
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.lang = 'en-US';
  utterance.rate = Math.max(0.6, Math.min(1.8, rate));
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  const voices = window.speechSynthesis.getVoices() || [];
  const preferredVoice =
    voices.find((v) => v.lang && v.lang.toLowerCase() === 'en-in') ||
    voices.find((v) => v.lang && v.lang.toLowerCase() === 'en-us') ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en'));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
    utterance.lang = preferredVoice.lang;
  }

  utterance.onstart = () => {
    if (onStart) onStart();
  };
  utterance.onend = () => {
    if (onEnd) onEnd();
  };
  utterance.onerror = (evt) => {
    if (onError) onError(evt?.error || 'Speech synthesis error');
    if (onEnd) onEnd();
  };

  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopWebSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

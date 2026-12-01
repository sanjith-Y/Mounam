/**
 * ISL3DViewer.tsx
 * MOUNAM Two-Hand 3D Signing Canvas & Playback Control Center
 * Renders two anatomically accurate human hands with wrists & forearms in Three.js,
 * executing smooth real-time Indian Sign Language (ISL) animations.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  Play,
  Pause,
  RotateCcw,
  Square,
  Maximize2,
  Minimize2,
  Gauge,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  createRealisticHand,
  HandRig,
  DEFAULT_REST_POSE_LEFT,
  DEFAULT_REST_POSE_RIGHT,
} from '../services/threeHandModel';
import {
  islTranslationEngine,
  ISLTranslationResult,
  ISLAnimationToken,
} from '../services/islTranslationEngine';

interface ISL3DViewerProps {
  sentence: string;
  autoPlay?: boolean;
  hideCanvasOverlays?: boolean;
  onVocalizeSentence?: (text: string) => void;
}

export const ISL3DViewer: React.FC<ISL3DViewerProps> = ({
  sentence,
  autoPlay = false,
  hideCanvasOverlays = false,
  onVocalizeSentence,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isSlowMotion, setIsSlowMotion] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Translation result
  const [translationResult, setTranslationResult] = useState<ISLTranslationResult>(() =>
    islTranslationEngine.translateTextToISL(sentence)
  );

  // Current animation token index in sequence
  const [currentTokenIndex, setCurrentTokenIndex] = useState<number>(0);
  const [currentSignLabel, setCurrentSignLabel] = useState<string>('REST POSE');
  const [progressPercent, setProgressPercent] = useState<number>(0);

  // Three.js instances ref
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const leftHandRef = useRef<HandRig | null>(null);
  const rightHandRef = useRef<HandRig | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const translationResultRef = useRef<ISLTranslationResult>(translationResult);

  // Animation timeline tracking refs
  const playbackStateRef = useRef({
    isPlaying: false,
    isPaused: false,
    speed: 1.0,
    startTime: 0,
    pauseOffsetTime: 0,
    tokenIndex: 0,
    tokenStartTime: 0,
  });

  // Re-translate when input sentence changes
  useEffect(() => {
    const res = islTranslationEngine.translateTextToISL(sentence);
    translationResultRef.current = res;
    setTranslationResult(res);
    setCurrentTokenIndex(0);
    setProgressPercent(0);

    if (autoPlay && res.animationSequence.length > 0) {
      playbackStateRef.current.tokenIndex = 0;
      playbackStateRef.current.tokenStartTime = performance.now();
      playbackStateRef.current.isPlaying = true;
      playbackStateRef.current.isPaused = false;
      setIsPlaying(true);
      setIsPaused(false);
      setCurrentSignLabel(res.animationSequence[0]?.islGloss || 'Signing');
    } else {
      playbackStateRef.current.isPlaying = false;
      playbackStateRef.current.isPaused = false;
      playbackStateRef.current.tokenIndex = 0;
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentSignLabel('REST POSE');
      if (leftHandRef.current) leftHandRef.current.resetPose();
      if (rightHandRef.current) rightHandRef.current.resetPose();
    }
  }, [sentence, autoPlay]);

  // Keep playback ref in sync with state
  useEffect(() => {
    playbackStateRef.current.isPlaying = isPlaying;
    playbackStateRef.current.isPaused = isPaused;
    playbackStateRef.current.speed = isSlowMotion ? 0.5 : playbackSpeed;
  }, [isPlaying, isPaused, playbackSpeed, isSlowMotion]);

  // Initialize Three.js Scene and 3D Hands
  useEffect(() => {
    const container = canvasWrapperRef.current || containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera: Positioned for front-facing portrait framing of both hands
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.05, 20);
    camera.position.set(0, 0.025, 0.66);
    camera.lookAt(0, 0.025, 0);
    cameraRef.current = camera;

    // 3. WebGL Renderer with High-DPI and Shadows
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    rendererRef.current = renderer;

    // 4. Lighting: Professional 3-Point Studio Lighting + MOUNAM Purple Rim Glow
    // Ambient soft fill
    const ambientLight = new THREE.AmbientLight(0x4b2a85, 1.35);
    scene.add(ambientLight);

    // Key Light (Warm frontal spotlight for skin definition)
    const keyLight = new THREE.DirectionalLight(0xfff1e6, 2.5);
    keyLight.position.set(1.5, 3.0, 3.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    // Fill Light (Soft neutral light from the left)
    const fillLight = new THREE.DirectionalLight(0xd0e2ff, 1.4);
    fillLight.position.set(-2.0, 1.5, 2.5);
    scene.add(fillLight);

    // Vibrant Purple/Cyan Rim Light (Creates rim glow around hands as in reference)
    const rimLight1 = new THREE.DirectionalLight(0x9333ea, 3.2);
    rimLight1.position.set(-3.0, 0.5, -2.0);
    scene.add(rimLight1);

    const rimLight2 = new THREE.DirectionalLight(0x38bdf8, 2.0);
    rimLight2.position.set(3.0, 0.5, -2.0);
    scene.add(rimLight2);

    // 5. Build Two Realistic Human 3D Hands
    const leftHand = createRealisticHand(true);
    const rightHand = createRealisticHand(false);

    scene.add(leftHand.root);
    scene.add(rightHand.root);

    leftHandRef.current = leftHand;
    rightHandRef.current = rightHand;

    // 6. Animation Loop with Breathing / Idle Motion
    let clock = new THREE.Clock();

    const animate = () => {
      animFrameIdRef.current = requestAnimationFrame(animate);

      clock.getDelta();
      const elapsed = clock.getElapsedTime();

      const { isPlaying, isPaused, speed } = playbackStateRef.current;
      const activeTranslation = translationResultRef.current;

      if (isPlaying && !isPaused && activeTranslation.animationSequence.length > 0) {
        // Calculate sequence playback progress
        const currentToken: ISLAnimationToken =
          activeTranslation.animationSequence[playbackStateRef.current.tokenIndex];

        if (currentToken) {
          const anim = currentToken.animation;
          const now = performance.now();
          const tokenElapsed = (now - playbackStateRef.current.tokenStartTime) * speed;
          const kf = anim.keyframes;

          // Find current keyframe span in this sign
          let prevKf = kf[0];
          let nextKf = kf[kf.length - 1];

          for (let i = 0; i < kf.length - 1; i++) {
            if (tokenElapsed >= kf[i].timeMs && tokenElapsed <= kf[i + 1].timeMs) {
              prevKf = kf[i];
              nextKf = kf[i + 1];
              break;
            }
          }

          const span = Math.max(1, nextKf.timeMs - prevKf.timeMs);
          const t = Math.min(1, Math.max(0, (tokenElapsed - prevKf.timeMs) / span));
          // Smooth cosine easing
          const easeT = 0.5 - 0.5 * Math.cos(t * Math.PI);

          // Apply interpolated poses
          if (leftHandRef.current) {
            leftHandRef.current.setPose(nextKf.left, easeT);
          }
          if (rightHandRef.current) {
            rightHandRef.current.setPose(nextKf.right, easeT);
          }

          // Advance to next sign token
          if (tokenElapsed >= anim.durationMs) {
            const nextIdx = playbackStateRef.current.tokenIndex + 1;
            if (nextIdx < activeTranslation.animationSequence.length) {
              playbackStateRef.current.tokenIndex = nextIdx;
              playbackStateRef.current.tokenStartTime = performance.now();
              setCurrentTokenIndex(nextIdx);
              setCurrentSignLabel(
                activeTranslation.animationSequence[nextIdx].islGloss
              );
            } else {
              // Sequence finished: return to rest
              playbackStateRef.current.isPlaying = false;
              playbackStateRef.current.isPaused = false;
              playbackStateRef.current.tokenIndex = 0;
              setIsPlaying(false);
              setIsPaused(false);
              setCurrentTokenIndex(0);
              setProgressPercent(0);
              setCurrentSignLabel('REST POSE');
              if (leftHandRef.current) leftHandRef.current.resetPose();
              if (rightHandRef.current) rightHandRef.current.resetPose();
            }
          }

          // Update overall progress bar
          const totalDuration = activeTranslation.totalEstimatedDurationMs || 1;
          const overallProgress =
            ((playbackStateRef.current.tokenIndex * 2000 + tokenElapsed) / totalDuration) * 100;
          setProgressPercent(Math.min(100, Math.max(0, overallProgress)));
        }
      } else {
        // Subtle natural breathing / idle posture motion
        const idleBreathing = Math.sin(elapsed * 1.5) * 0.015;
        if (leftHandRef.current) {
          leftHandRef.current.setPose(
            {
              position: [
                DEFAULT_REST_POSE_LEFT.position[0],
                DEFAULT_REST_POSE_LEFT.position[1] + idleBreathing,
                DEFAULT_REST_POSE_LEFT.position[2],
              ],
            },
            0.1
          );
        }
        if (rightHandRef.current) {
          rightHandRef.current.setPose(
            {
              position: [
                DEFAULT_REST_POSE_RIGHT.position[0],
                DEFAULT_REST_POSE_RIGHT.position[1] + idleBreathing,
                DEFAULT_REST_POSE_RIGHT.position[2],
              ],
            },
            0.1
          );
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    // 7. Responsive Resize Observer
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const newWidth = container.clientWidth;
      const newHeight = container.clientHeight;
      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Cleanup on unmount to prevent WebGL memory leak
    return () => {
      resizeObserver.disconnect();
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      if (leftHandRef.current) leftHandRef.current.dispose();
      if (rightHandRef.current) rightHandRef.current.dispose();
      renderer.dispose();
    };
  }, []);

  // ─────────────────────────────────────────────────────────────────────────
  // Playback Control Handlers
  // ─────────────────────────────────────────────────────────────────────────

  const handlePlay = useCallback(() => {
    if (translationResult.animationSequence.length === 0) return;
    playbackStateRef.current.tokenIndex = 0;
    playbackStateRef.current.tokenStartTime = performance.now();
    playbackStateRef.current.isPlaying = true;
    playbackStateRef.current.isPaused = false;
    setCurrentTokenIndex(0);
    setIsPlaying(true);
    setIsPaused(false);
    setCurrentSignLabel(
      translationResult.animationSequence[0]?.islGloss || 'Signing'
    );
  }, [translationResult]);

  const handlePause = useCallback(() => {
    setIsPaused(true);
    playbackStateRef.current.isPaused = true;
  }, []);

  const handleResume = useCallback(() => {
    setIsPaused(false);
    playbackStateRef.current.isPaused = false;
  }, []);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setIsPaused(false);
    playbackStateRef.current.isPlaying = false;
    playbackStateRef.current.isPaused = false;
    playbackStateRef.current.tokenIndex = 0;
    setCurrentTokenIndex(0);
    setProgressPercent(0);
    setCurrentSignLabel('REST POSE');
    if (leftHandRef.current) leftHandRef.current.resetPose();
    if (rightHandRef.current) rightHandRef.current.resetPose();
  }, []);

  const handleReplay = useCallback(() => {
    handleStop();
    setTimeout(() => {
      handlePlay();
    }, 150);
  }, [handleStop, handlePlay]);

  const toggleSlowMotion = () => {
    setIsSlowMotion(!isSlowMotion);
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const activeToken = translationResult.animationSequence[currentTokenIndex];

  const headerSection = (
    <div
      className={`${
        hideCanvasOverlays
          ? 'px-4 py-3 bg-[#150436] border-b border-purple-900/60 space-y-2'
          : 'relative z-10 p-4 sm:p-5 space-y-2.5 pointer-events-none'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-950/80 backdrop-blur-md border border-purple-500/40 text-purple-200 text-xs font-bold shadow-lg">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>3D TWO-HAND ISL ENGINE</span>
          </div>

          <div className="px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md text-white/90 text-xs font-semibold border border-white/15">
            {translationResult.detectedLanguageLabel}
          </div>
        </div>

        {/* Current Active Sign Badge */}
        <div className="pointer-events-auto flex items-center gap-2">
          {onVocalizeSentence && (
            <button
              onClick={() => onVocalizeSentence(sentence)}
              className="p-2 rounded-xl bg-purple-900/60 hover:bg-purple-800/80 text-purple-200 border border-purple-500/40 transition-colors shadow-md"
              title="Vocalize sentence aloud"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          )}

          <div
            className={`px-4 py-1.5 rounded-2xl backdrop-blur-md border text-xs font-bold flex items-center gap-2 shadow-md transition-all ${
              !isPlaying
                ? 'bg-black/60 border-purple-500/30 text-purple-200'
                : isPaused
                ? 'bg-amber-950/70 border-amber-500/50 text-amber-200 ring-2 ring-amber-500/30'
                : 'bg-purple-900/80 border-purple-400 text-white shadow-purple-500/30 ring-2 ring-purple-400/40'
            }`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${!isPlaying ? 'text-purple-400' : isPaused ? 'text-amber-400' : 'text-cyan-300 animate-spin'}`} />
            <span className="text-purple-300 font-medium">Status:</span>
            <span className="font-black tracking-wide uppercase">
              {!isPlaying ? 'REST POSE' : isPaused ? 'PAUSED' : currentSignLabel}
            </span>
          </div>
        </div>
      </div>

      {/* ISL GLOSS SEQUENCE BAR */}
      {translationResult.animationSequence.length > 0 && (
        <div className={`${hideCanvasOverlays ? 'flex flex-wrap items-center gap-2 pt-0.5' : 'mx-auto px-4 py-1.5 rounded-2xl bg-black/45 backdrop-blur-sm border border-white/10 text-center w-fit max-w-lg'}`}>
          <span className="text-[10px] text-purple-300 font-semibold tracking-wider uppercase">
            ISL Gloss Sequence:
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {translationResult.islGlossSequence.map((gloss, idx) => (
              <span
                key={idx}
                className={`text-xs font-black px-2 py-0.5 rounded-lg transition-all ${
                  currentTokenIndex === idx && isPlaying
                    ? 'bg-purple-600 text-white shadow-md ring-2 ring-purple-300 scale-105'
                    : 'text-slate-200 bg-white/10'
                }`}
              >
                {gloss}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const controlsSection = (
    <div
      className={`${
        hideCanvasOverlays
          ? 'p-4 bg-[#0d0224] border-t border-purple-900/60 space-y-3'
          : 'relative z-10 p-4 sm:p-6 bg-gradient-to-t from-black/85 via-black/50 to-transparent pt-8 space-y-3'
      }`}
    >
      {/* Progress Bar */}
      <div className="w-full bg-white/15 h-1.5 rounded-full overflow-hidden">
        <div
          className="bg-gradient-to-r from-purple-500 via-indigo-400 to-cyan-400 h-full transition-all duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Playback Buttons */}
        <div className="flex items-center gap-2">
          {!isPlaying ? (
            <button
              onClick={handlePlay}
              disabled={translationResult.animationSequence.length === 0}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg hover:scale-105 transition-all disabled:opacity-40"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Start Signing</span>
            </button>
          ) : isPaused ? (
            <button
              onClick={handleResume}
              className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              onClick={handlePause}
              className="px-4 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all"
            >
              <Pause className="w-4 h-4 fill-white" />
              <span>Pause</span>
            </button>
          )}

          <button
            onClick={handleReplay}
            disabled={translationResult.animationSequence.length === 0}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all"
            title="Replay from Beginning"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={handleStop}
            disabled={!isPlaying}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-red-900/60 text-white border border-white/15 transition-all disabled:opacity-30"
            title="Stop"
          >
            <Square className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Sign Information Tagline */}
        <div className="hidden md:flex items-center gap-2 text-xs text-purple-200/90 font-medium truncate max-w-sm">
          <span className="truncate">
            {activeToken
              ? activeToken.isFingerspelled
                ? `ISL 2-Hand Fingerspelling: "${activeToken.originalText.toUpperCase()}"`
                : activeToken.animation.description
              : 'Select or upload a sign to generate 3D ISL motions.'}
          </span>
        </div>

        {/* Right: Speed Controls & Fullscreen */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleSlowMotion}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
              isSlowMotion
                ? 'bg-purple-600 text-white border-purple-400 shadow-md ring-2 ring-purple-300'
                : 'bg-white/10 hover:bg-white/20 text-purple-200 border-white/15'
            }`}
            title="Toggle 0.5x Slow Motion"
          >
            <span>Slow Mo (0.5x)</span>
          </button>

          {!isSlowMotion && (
            <div className="flex items-center gap-1 bg-white/10 backdrop-blur-md rounded-xl p-1 border border-white/15 text-xs text-white">
              <Gauge className="w-3.5 h-3.5 ml-1 text-purple-300" />
              {[0.75, 1.0, 1.25, 1.5].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setPlaybackSpeed(spd)}
                  className={`px-2 py-1 rounded-lg font-bold text-[11px] transition-colors ${
                    playbackSpeed === spd
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-purple-200 hover:bg-white/10'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          )}

          <button
            onClick={toggleFullscreen}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all"
            title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );

  if (hideCanvasOverlays) {
    return (
      <div
        ref={containerRef}
        className={`w-full rounded-3xl overflow-hidden flex flex-col select-none shadow-2xl border border-purple-900/50 bg-[#0d0224] ${
          isFullscreen ? 'h-screen' : ''
        }`}
      >
        {headerSection}
        {/* Unobstructed 3D WebGL Canvas Area (zero overlapping text) */}
        <div
          ref={canvasWrapperRef}
          className={`relative w-full ${isFullscreen ? 'flex-1' : 'h-[360px] sm:h-[420px]'}`}
          style={{
            background: 'radial-gradient(ellipse at 50% 42%, #2a085c 0%, #150333 55%, #080018 100%)',
          }}
        >
          <canvas
            ref={canvasRef}
            className="w-full h-full block cursor-grab active:cursor-grabbing"
          />
        </div>
        {controlsSection}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full rounded-3xl overflow-hidden flex flex-col justify-between select-none shadow-2xl border border-purple-900/50 transition-all ${
        isFullscreen ? 'h-screen' : 'h-[520px] sm:h-[560px]'
      }`}
      style={{
        background: 'radial-gradient(ellipse at 50% 38%, #2a085c 0%, #150333 52%, #080018 100%)',
      }}
    >
      {/* 3D WebGL Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block cursor-grab active:cursor-grabbing"
      />
      {headerSection}
      {controlsSection}
    </div>
  );
};

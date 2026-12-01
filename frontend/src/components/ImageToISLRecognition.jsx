/**
 * ImageToISLRecognition.jsx
 * MOUNAM AI-Powered Image-to-ISL Recognition Component (JavaScript + HTML + CSS)
 *
 * Workflow:
 * Upload Image (JPG/JPEG/PNG) -> AI Hand Landmark Detection (MediaPipe JS)
 * -> Java Backend ISL Classification -> English Text & Confidence Score
 * -> Web Speech API English Voice (Play & Replay) -> Unobstructed 3D Two-Hand ISL Reproduction (Three.js)
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Volume2,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Hand,
  ArrowRight,
  Cpu,
  Trash2,
} from 'lucide-react';
import {
  validateUploadedImageFile,
  detectHandLandmarksFromImage,
  drawImageAndLandmarks,
  classifyLandmarksWithJavaBackend,
  fetchSupportedISLGestures,
  checkJavaBackendHealth,
  speakEnglishWithWebSpeech,
  stopWebSpeech,
} from '../services/imageToIslService';
import { ISL3DViewer } from './ISL3DViewer';
import './ImageToISLRecognition.css';

const PIPELINE_STEPS = [
  'Upload Image',
  'AI Hand Detection',
  'ISL Recognition',
  'English Text',
  'English Voice',
  '3D Sign Reproduction',
];

export const ImageToISLRecognition = () => {
  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(-1);
  const [errorMessage, setErrorMessage] = useState(null);

  const [backendStatus, setBackendStatus] = useState(null);
  const [supportedGestures, setSupportedGestures] = useState([]);

  const [recognitionResult, setRecognitionResult] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [reproductionKey, setReproductionKey] = useState('');

  useEffect(() => {
    checkJavaBackendHealth().then((health) => setBackendStatus(health));
    fetchSupportedISLGestures().then((list) => setSupportedGestures(list));

    return () => {
      stopWebSpeech();
    };
  }, []);

  // Clean up object URL on change/unmount
  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const handleSpeakEnglish = (textToSpeak, rateOverride = speechRate) => {
    if (!textToSpeak) return;
    speakEnglishWithWebSpeech(textToSpeak, {
      rate: rateOverride,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const processImageFile = async (file) => {
    if (!file) return;

    setErrorMessage(null);
    setRecognitionResult(null);
    setReproductionKey('');
    stopWebSpeech();
    setIsSpeaking(false);
    setIsProcessing(true);
    setActiveStepIndex(0);

    try {
      // 1. Validate JPG / JPEG / PNG (client + Java backend magic-byte header verification)
      await validateUploadedImageFile(file);
      setSelectedFile(file);

      const objectUrl = URL.createObjectURL(file);
      setImagePreviewUrl(objectUrl);

      // Load into HTMLImageElement for MediaPipe JavaScript detection
      const imgEl = await new Promise((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to decode uploaded image.'));
        img.src = objectUrl;
      });

      // 2. AI Hand Detection (MediaPipe JS in IMAGE mode)
      setActiveStepIndex(1);
      const { hands, handedness } = await detectHandLandmarksFromImage(imgEl);

      // Draw image + 21-point skeleton landmarks onto canvas
      setTimeout(() => {
        drawImageAndLandmarks(canvasRef.current, imgEl, hands, handedness);
      }, 40);

      if (!hands || hands.length === 0) {
        setRecognitionResult({
          recognized: false,
          status: 'NO_HAND_DETECTED',
          confidence: 0,
          englishMeaning: null,
          islGloss: 'NO HAND',
          description:
            'No human hands were detected in the uploaded image. Upload a clear JPG or PNG photo showing the ISL hand gesture.',
          handAnalysis: { handsDetected: 0, handedness: [], orientation: 'None' },
        });
        setActiveStepIndex(1);
        setIsProcessing(false);
        return;
      }

      // 3. ISL Classification via Java Backend
      setActiveStepIndex(2);
      const classification = await classifyLandmarksWithJavaBackend(hands, handedness);
      setRecognitionResult(classification);

      if (classification.recognized && classification.englishMeaning) {
        // 4. English Text ready
        setActiveStepIndex(3);

        // 5. Web Speech API voice output
        setActiveStepIndex(4);
        handleSpeakEnglish(classification.englishMeaning);

        // 6. 3D Two-Hand ISL Reproduction (Three.js)
        setActiveStepIndex(5);
        setReproductionKey(classification.animationKey || classification.englishMeaning);
      } else {
        setActiveStepIndex(3);
      }
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to analyze uploaded image.');
      setActiveStepIndex(-1);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    if (file) processImageFile(file);
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) processImageFile(file);
  };

  const handleClear = () => {
    stopWebSpeech();
    setIsSpeaking(false);
    setSelectedFile(null);
    setImagePreviewUrl(null);
    setRecognitionResult(null);
    setReproductionKey('');
    setErrorMessage(null);
    setActiveStepIndex(-1);
  };

  const fingerEntries = recognitionResult?.handAnalysis?.fingerStates
    ? Object.entries(recognitionResult.handAnalysis.fingerStates)
    : [];

  return (
    <section className="isl-image-module" aria-label="Image to ISL Recognition System">
      {/* Header & Java Backend Status Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-purple-100 shadow-soft-md space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
              <ImageIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Image to ISL Recognition
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Upload an ISL hand gesture photo (JPG, JPEG, PNG) to detect hand landmarks,
                recognize the English meaning, hear natural English voice output, and view 3D two-hand reproduction.
              </p>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border w-fit shrink-0 ${
              backendStatus?.status === 'ok'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>
              {backendStatus?.status === 'ok'
                ? `Java ${backendStatus.javaVersion} Classifier Online (${backendStatus.supportedClasses} ISL Signs)`
                : 'Checking Java Classifier...'}
            </span>
          </div>
        </div>

        {/* Visual 6-Step Workflow Pipeline */}
        <div className="isl-workflow-pipeline" role="list" aria-label="Recognition workflow">
          {PIPELINE_STEPS.map((step, idx) => {
            const isCompleted = activeStepIndex > idx;
            const isCurrent = activeStepIndex === idx;
            return (
              <React.Fragment key={step}>
                <span
                  role="listitem"
                  className={`isl-pipeline-step ${
                    isCurrent ? 'active' : isCompleted ? 'completed' : ''
                  }`}
                >
                  <span>{idx + 1}.</span>
                  <span>{step}</span>
                </span>
                {idx < PIPELINE_STEPS.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium"
          >
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Two-Column Upload + AI Landmark & English Output Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: Upload Dropzone & MediaPipe Landmark Canvas */}
          <div className="lg:col-span-6 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handleFileInputChange}
              className="hidden"
              id="isl-image-upload-input"
            />

            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              className={`isl-dropzone ${isDragOver ? 'drag-over' : ''}`}
            >
              <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                {isProcessing
                  ? 'Analyzing hand landmarks with MediaPipe & Java AI...'
                  : selectedFile
                  ? `Uploaded: ${selectedFile.name}`
                  : 'Click or Drag & Drop an ISL Gesture Image'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Supports JPG, JPEG, and PNG images (up to 15 MB)
              </p>
            </div>

            {/* Canvas Landmark Visualization */}
            {imagePreviewUrl && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    MediaPipe Hand Landmark Detection
                  </span>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Image</span>
                  </button>
                </div>
                <div className="isl-preview-stage">
                  <canvas ref={canvasRef} className="isl-preview-canvas" />
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Recognized Meaning, Confidence, Finger Analysis & Web Speech Voice */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* Recognition Result Card */}
            <div className="rounded-3xl p-5 bg-slate-50 border border-slate-200 space-y-4 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>ISL Recognition Result</span>
                </span>
                {recognitionResult && (
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      recognitionResult.recognized
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {recognitionResult.recognized ? 'Verified ISL Match' : recognitionResult.status}
                  </span>
                )}
              </div>

              {!recognitionResult ? (
                <div className="py-8 text-center text-slate-500 text-sm">
                  Upload a gesture photo on the left to detect hand landmarks and translate into English text, voice, and 3D ISL signing.
                </div>
              ) : (
                <>
                  {/* Recognized Meaning OR Unsupported Handling */}
                  {recognitionResult.recognized ? (
                    <div className="p-4 rounded-2xl bg-white border-2 border-purple-200 shadow-sm space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-500 uppercase">
                          Recognized English Meaning
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg bg-purple-100 text-purple-800 text-xs font-black">
                          ISL GLOSS: {recognitionResult.islGloss}
                        </span>
                      </div>
                      <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                        {recognitionResult.englishMeaning}
                      </p>
                      <p className="text-xs text-slate-600">{recognitionResult.description}</p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
                      <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Unsupported / Unrecognized ISL Gesture</span>
                      </div>
                      <p className="text-xs text-amber-800 leading-relaxed">
                        {recognitionResult.description ||
                          'MOUNAM only displays verified ISL meanings and does not invent outputs for unrecognized poses.'}
                      </p>
                    </div>
                  )}

                  {/* Confidence Score Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-600">Classification Confidence</span>
                      <span
                        className={
                          recognitionResult.recognized ? 'text-purple-700' : 'text-amber-700'
                        }
                      >
                        {recognitionResult.confidence ?? 0}%
                      </span>
                    </div>
                    <div className="isl-confidence-track">
                      <div
                        className={`isl-confidence-fill ${
                          !recognitionResult.recognized ? 'unsupported' : ''
                        }`}
                        style={{ width: `${Math.min(100, recognitionResult.confidence || 0)}%` }}
                      />
                    </div>
                  </div>

                  {/* Hand Shape & Finger Breakdown */}
                  {recognitionResult.handAnalysis && (
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-700 flex items-center gap-1.5">
                          <Hand className="w-3.5 h-3.5 text-purple-600" />
                          <span>
                            Hands Detected: {recognitionResult.handAnalysis.handsDetected} (
                            {(recognitionResult.handAnalysis.handedness || []).join(', ') || 'None'})
                          </span>
                        </span>
                        <span className="text-slate-500 font-medium">
                          Orientation: {recognitionResult.handAnalysis.orientation}
                        </span>
                      </div>

                      {fingerEntries.length > 0 && (
                        <div className="grid grid-cols-5 gap-1.5">
                          {fingerEntries.map(([finger, state]) => (
                            <div
                              key={finger}
                              className="p-1.5 rounded-xl bg-slate-50 border border-slate-100 text-center"
                            >
                              <div className="text-[10px] font-bold uppercase text-slate-500">
                                {finger}
                              </div>
                              <div
                                className={`text-[11px] font-extrabold mt-0.5 ${
                                  state === 'Extended'
                                    ? 'text-emerald-700'
                                    : state === 'Curved'
                                    ? 'text-purple-700'
                                    : 'text-slate-600'
                                }`}
                              >
                                {state}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* English Voice Output Card (Web Speech API) */}
            <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-purple-900 to-indigo-900 text-white shadow-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Volume2 className={`w-5 h-5 text-cyan-300 ${isSpeaking ? 'animate-pulse' : ''}`} />
                  <div>
                    <h3 className="text-sm font-black tracking-tight">English Voice Output</h3>
                    <p className="text-[11px] text-purple-200">
                      Powered by Browser Web Speech API
                    </p>
                  </div>
                </div>

                {/* Speech Rate Control */}
                <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1 text-[11px] font-bold">
                  {[0.85, 1.0, 1.15].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSpeechRate(r)}
                      className={`px-2 py-0.5 rounded-lg transition-colors ${
                        speechRate === r ? 'bg-purple-500 text-white' : 'text-purple-200 hover:bg-white/10'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!recognitionResult?.recognized}
                  onClick={() => handleSpeakEnglish(recognitionResult?.englishMeaning)}
                  className="px-4 py-2 rounded-xl bg-white text-purple-950 font-bold text-xs flex items-center gap-1.5 hover:bg-purple-50 transition-all disabled:opacity-40"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{isSpeaking ? 'Speaking...' : 'Play English Voice'}</span>
                </button>

                <button
                  type="button"
                  disabled={!recognitionResult?.recognized}
                  onClick={() => handleSpeakEnglish(recognitionResult?.englishMeaning)}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 border border-white/20 transition-all disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Replay Voice</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Supported ISL Gestures Reference Bar */}
        {supportedGestures.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
              Trained ISL Gestures Supported by Classifier ({supportedGestures.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {supportedGestures.map((g) => (
                <span
                  key={g.id}
                  title={g.description}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200"
                >
                  <CheckCircle2 className="w-3 h-3 text-purple-600" />
                  <span>{g.englishMeaning}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* UNOBSTRUCTED REALISTIC 3D TWO-HAND ISL REPRODUCTION */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm sm:text-base font-black text-slate-900">
            3D Two-Hand ISL Reproduction (Unobstructed Viewport)
          </h3>
          <span className="text-xs font-semibold text-purple-700">
            {reproductionKey
              ? `Reproducing: "${recognitionResult?.englishMeaning || reproductionKey}"`
              : 'Waiting for recognized ISL gesture'}
          </span>
        </div>

        <ISL3DViewer
          sentence={reproductionKey}
          autoPlay={Boolean(reproductionKey)}
          hideCanvasOverlays={true}
          onVocalizeSentence={(txt) => handleSpeakEnglish(recognitionResult?.englishMeaning || txt)}
        />
      </div>
    </section>
  );
};

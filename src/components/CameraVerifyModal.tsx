import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Square,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { VerificationProof } from '../types';

export interface CameraVerifyTarget {
  type: 'task' | 'workout';
  id: string;
  title: string;
  subtitle?: string;
  existingProof?: VerificationProof;
}

interface CameraVerifyModalProps {
  target: CameraVerifyTarget | null;
  onClose: () => void;
  onConfirmVerification: (target: CameraVerifyTarget, proof: VerificationProof) => void;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function captureFrameSnapshot(videoEl: HTMLVideoElement | null): string | undefined {
  if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) return undefined;
  try {
    const maxW = 320;
    const scale = Math.min(1, maxW / videoEl.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(videoEl.videoWidth * scale);
    canvas.height = Math.round(videoEl.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}

export function CameraVerifyModal({
  target,
  onClose,
  onConfirmVerification,
}: CameraVerifyModalProps) {
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [snapshotUrl, setSnapshotUrl] = useState<string | undefined>(undefined);

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const playbackVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const isViewingProof = Boolean(target?.existingProof);

  const stopStream = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setCameraError(null);
      setIsInitializing(true);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setIsInitializing(false);
        setCameraError(
          'Live camera streaming is not supported in this browser. You can record or upload a verification video below.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode } },
          audio: false,
        });
        streamRef.current = stream;
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          await liveVideoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraError(
          'Camera access was blocked or no camera was detected. Allow camera permission in your browser, or use the video capture button below.'
        );
      } finally {
        setIsInitializing(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!target) return;

    setElapsedSec(0);
    setRecordedDuration(0);
    setSnapshotUrl(undefined);
    setIsRecording(false);

    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }

    if (!target.existingProof) {
      void startCamera(facingMode);
    }

    return () => {
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  useEffect(() => {
    return () => {
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
    };
  }, [recordedUrl]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopStream();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, onClose, stopStream]);

  if (!target) return null;

  const handleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    void startCamera(next);
  };

  const handleStartRecording = () => {
    const stream = streamRef.current;
    if (!stream || isRecording) return;

    chunksRef.current = [];
    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const supportedMime =
      typeof MediaRecorder !== 'undefined'
        ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m))
        : undefined;

    try {
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const duration = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        setRecordedDuration(duration);

        const blob = new Blob(chunksRef.current, {
          type: supportedMime || 'video/webm',
        });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        setIsRecording(false);
        stopStream();
      };

      // Capture snapshot right as verification begins
      const snap = captureFrameSnapshot(liveVideoRef.current);
      if (snap) setSnapshotUrl(snap);

      recorderRef.current = recorder;
      startTimeRef.current = Date.now();
      setElapsedSec(0);
      setIsRecording(true);
      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSec(secs);
        // Also refresh snapshot at 1s for clearest frame
        if (secs === 1) {
          const clearerSnap = captureFrameSnapshot(liveVideoRef.current);
          if (clearerSnap) setSnapshotUrl(clearerSnap);
        }
      }, 250);
    } catch {
      setCameraError(
        'Video recording is unavailable in this browser context. Use the video capture upload option below.'
      );
    }
  };

  const handleStopRecording = () => {
    if (!recorderRef.current || recorderRef.current.state === 'inactive') return;
    const snap = captureFrameSnapshot(liveVideoRef.current);
    if (snap) setSnapshotUrl(snap);
    recorderRef.current.stop();
  };

  const handleRetake = () => {
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    setSnapshotUrl(undefined);
    setElapsedSec(0);
    setRecordedDuration(0);
    void startCamera(facingMode);
  };

  const handleFileVideoCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopStream();
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    const url = URL.createObjectURL(file);
    setRecordedUrl(url);
    setRecordedDuration(3);
    setCameraError(null);
  };

  const handleConfirm = () => {
    const fallbackSnap =
      snapshotUrl || captureFrameSnapshot(playbackVideoRef.current);

    onConfirmVerification(target, {
      verifiedWithCamera: true,
      verifiedAt: new Date().toISOString(),
      verifiedDurationSec: Math.max(1, recordedDuration || elapsedSec || 1),
      verifiedSnapshotUrl: fallbackSnap,
    });
    stopStream();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-verify-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopStream();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#2A303A] bg-[#191C21] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#2A303A] px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#52F29D]">
              {isViewingProof
                ? 'Verified Proof'
                : `Camera Verification · ${target.type === 'workout' ? 'Workout' : 'Task'}`}
            </p>
            <h2
              id="camera-verify-title"
              className="mt-0.5 truncate font-display text-base font-semibold text-[#F4F6F8]"
            >
              {target.title}
            </h2>
            {target.subtitle && (
              <p className="mt-0.5 text-xs text-[#A0AAB8]">{target.subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Close camera verification"
            className="rounded-lg p-1.5 text-[#A0AAB8] hover:bg-[#20242B] hover:text-[#F4F6F8] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Viewport */}
        <div className="p-6 space-y-4">
          {isViewingProof && target.existingProof ? (
            <div className="space-y-4">
              {target.existingProof.verifiedSnapshotUrl ? (
                <div className="overflow-hidden rounded-xl border border-[#2A303A] bg-[#121417]">
                  <img
                    src={target.existingProof.verifiedSnapshotUrl}
                    alt={`Verification snapshot for ${target.title}`}
                    className="w-full max-h-72 object-cover"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#1B5E46] bg-[#0E2C22]/60 py-10 text-center">
                  <CheckCircle2 className="h-8 w-8 text-[#52F29D]" />
                  <p className="mt-2 text-sm font-medium text-[#F4F6F8]">
                    Verified via camera recording
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-[#A0AAB8] tabular-nums">
                <span>
                  Verified{' '}
                  {new Date(target.existingProof.verifiedAt).toLocaleString()}
                </span>
                {target.existingProof.verifiedDurationSec && (
                  <span className="font-mono text-[#52F29D]">
                    {target.existingProof.verifiedDurationSec}s clip
                  </span>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#2A303A] bg-[#121417]">
                {recordedUrl ? (
                  <video
                    ref={playbackVideoRef}
                    src={recordedUrl}
                    controls
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : cameraError ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                    <Camera className="h-8 w-8 text-[#717B8A]" aria-hidden="true" />
                    <p className="mt-3 text-xs text-[#A0AAB8] leading-relaxed max-w-sm">
                      {cameraError}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void startCamera(facingMode)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A303A] bg-[#20242B] px-3 py-1.5 text-xs font-medium text-[#F4F6F8] hover:bg-[#2A303A] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Retry Camera</span>
                      </button>
                      <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Record / Upload Video</span>
                        <input
                          type="file"
                          accept="video/*"
                          capture="environment"
                          onChange={handleFileVideoCapture}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <>
                    <video
                      ref={liveVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="h-full w-full object-cover"
                    />
                    {isInitializing && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#121417]/80 text-xs text-[#A0AAB8]">
                        Starting camera...
                      </div>
                    )}
                    {isRecording && (
                      <div className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-md bg-black/75 px-2.5 py-1 text-xs font-mono font-medium text-[#F4F6F8] tabular-nums">
                        <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                        <span>REC {formatTimer(elapsedSec)}</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Action Controls */}
              {recordedUrl ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A303A] bg-[#20242B] px-3.5 py-2 text-xs font-medium text-[#F4F6F8] hover:bg-[#2A303A] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retake Clip</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirm}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#52F29D] px-4 py-2 text-xs font-semibold text-[#0B221A] hover:bg-[#42DF8C] cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Confirm Verification & Earn XP</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {!cameraError && (
                      <button
                        type="button"
                        onClick={handleSwitchCamera}
                        disabled={isRecording || isInitializing}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A303A] bg-[#20242B] px-3 py-2 text-xs font-medium text-[#A0AAB8] hover:text-[#F4F6F8] disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Flip Camera</span>
                      </button>
                    )}

                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A303A] bg-[#20242B] px-3 py-2 text-xs font-medium text-[#A0AAB8] hover:text-[#F4F6F8] cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload Clip</span>
                      <input
                        type="file"
                        accept="video/*"
                        capture="environment"
                        onChange={handleFileVideoCapture}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {!cameraError && (
                    isRecording ? (
                      <button
                        type="button"
                        onClick={handleStopRecording}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Stop Recording</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isInitializing}
                        onClick={handleStartRecording}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                      >
                        <Video className="h-3.5 w-3.5" />
                        <span>Record Verification</span>
                      </button>
                    )
                  )}
                </div>
              )}

              <p className="text-xs text-[#717B8A]">
                Record a short clip showing your finished {target.type} to unlock XP and log verified proof.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

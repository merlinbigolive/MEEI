import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Ban,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  EyeOff,
  Flag,
  Gamepad2,
  Gem,
  KeyRound,
  Languages,
  Mail,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  Music,
  Paperclip,
  Pause,
  Play,
  Power,
  Radio,
  RotateCw,
  Search,
  Send,
  Share2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Smile,
  Square,
  Swords,
  UserPlus,
  Users,
  UserX,
  Volume2,
  X,
} from 'lucide-react';
import { LiveRoomJoinRequestRecord, LiveRoomRecord, PkInviteRecord } from '../../firebase';
import { LiveRoomAccessGrantRecord, revokePrivateRoomAccess } from '../../services/creatorStudioService';
import {
  CHAT_LANGUAGES,
  getCachedTranslation,
  getSavedPreferredLang,
  prefetchMessageTranslations,
  savePreferredLang,
  translateMessageText,
} from '../../data/meeiChatData';
import { DIAMOND_PACKS, calculateWithGst } from '../../utils/pricing';
import { StudioAvatar } from './StudioAvatar';
import {
  FaceFilterPreset,
  InboxThreadItem,
  OutgoingWaitingPk,
  PkCandidateHost,
  PkDurationOption,
  PkParticipant,
  STREAM_REPORT_REASONS,
  STUDIO_FACE_FILTERS,
  StudioModeLabel,
  StudioMusicTrack,
  StudioPersonProfile,
  VIEWER_QUALITY_PRESETS,
} from './studioTypes';

/* ============================================================================
   1. CREATOR LIVE MENU SHEET (Default Face Filters + Mic, Flip, Msg, Share, Music)
   ============================================================================ */
interface LiveMenuSheetProps {
  open: boolean;
  onClose: () => void;
  selectedFilterId: string;
  onSelectFilter: (preset: FaceFilterPreset) => void;
  micMuted: boolean;
  onToggleMic: () => void;
  onFlipCamera: () => void;
  unreadInboxCount: number;
  onOpenMsg: () => void;
  onOpenShare: () => void;
  onOpenMusic: () => void;
  onOpenCreatorCenter?: () => void;
}

export const StudioLiveMenuSheet: React.FC<LiveMenuSheetProps> = ({
  open,
  onClose,
  selectedFilterId,
  onSelectFilter,
  micMuted,
  onToggleMic,
  onFlipCamera,
  unreadInboxCount,
  onOpenMsg,
  onOpenShare,
  onOpenMusic,
  onOpenCreatorCenter,
}) => {
  if (!open) return null;
  const activeFilter =
    STUDIO_FACE_FILTERS.find((f) => f.id === selectedFilterId) || STUDIO_FACE_FILTERS[0];

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-[30px] sheet-surface p-4 space-y-3.5"
      >
        <div className="w-10 h-1 rounded-full bg-[#E6B84C]/30 mx-auto -mt-1" />
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              Live Menu
            </h3>
            <p className="text-[10px] font-bold text-[#D6C2AA]">
              Face filter presets &amp; creator controls
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Menu"
            className="w-8 h-8 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Default Face Filters (Presets Only, Zero Sliders) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FBF6EF]">
              Default Face Filters
            </span>
            <span className="text-[10px] font-extrabold text-[#D6C2AA]">{activeFilter.label}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {STUDIO_FACE_FILTERS.map((preset) => {
              const active = preset.id === activeFilter.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectFilter(preset)}
                  className={`py-2 px-1.5 rounded-2xl text-center transition cursor-pointer ${
                    active ? 'option-card-active' : 'option-card'
                  }`}
                >
                  <span className="text-[9.5px] font-extrabold block leading-tight truncate">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5 Quick Controls: Mic, Flip, Msg, Share, Music */}
        <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-[#E6B84C]/20">
          <button
            type="button"
            onClick={onToggleMic}
            className="option-card py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer"
          >
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                !micMuted
                  ? 'pill-gradient-active'
                  : 'bg-[#120B07] text-[#D6C2AA] border border-[#E6B84C]/25'
              }`}
            >
              {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </span>
            <span className="text-[9px] font-extrabold text-[#FBF6EF]">
              {micMuted ? 'Mic Off' : 'Mic On'}
            </span>
          </button>

          <button
            type="button"
            onClick={onFlipCamera}
            className="option-card py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl pill-gradient-active flex items-center justify-center">
              <RotateCw className="w-3.5 h-3.5" />
            </span>
            <span className="text-[9px] font-extrabold text-[#FBF6EF]">Flip</span>
          </button>

          <button
            type="button"
            onClick={onOpenMsg}
            className="relative option-card py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl pill-gradient-active flex items-center justify-center">
              <Mail className="w-3.5 h-3.5" />
            </span>
            {unreadInboxCount > 0 && (
              <span className="absolute top-1.5 right-1.5 px-1.5 py-[1px] rounded-full pill-gradient-active text-[8px] font-mono-tabular font-extrabold">
                {unreadInboxCount}
              </span>
            )}
            <span className="text-[9px] font-extrabold text-[#FBF6EF]">Msg</span>
          </button>

          <button
            type="button"
            onClick={onOpenShare}
            className="option-card py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl pill-gradient-active flex items-center justify-center">
              <Share2 className="w-3.5 h-3.5" />
            </span>
            <span className="text-[9px] font-extrabold text-[#FBF6EF]">Share</span>
          </button>

          <button
            type="button"
            onClick={onOpenMusic}
            className="option-card py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl pill-gradient-active flex items-center justify-center">
              <Music className="w-3.5 h-3.5" />
            </span>
            <span className="text-[9px] font-extrabold text-[#FBF6EF]">Music</span>
          </button>
        </div>

        {onOpenCreatorCenter && (
          <button
            type="button"
            onClick={onOpenCreatorCenter}
            className="w-full p-2.5 rounded-2xl option-card flex items-center justify-between gap-2.5 cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl pill-gradient-active flex items-center justify-center shrink-0">
                <Award className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0 text-left">
                <p className="text-[10.5px] font-extrabold text-[#FBF6EF] truncate">
                  Creator Center
                </p>
                <p className="text-[9px] font-bold text-[#D6C2AA] truncate">
                  Beans wallet, live targets &amp; salary report
                </p>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#D6C2AA] shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   2. CREATOR LIVE HALF-SCREEN INBOX & CHAT SHEET
      (Text & Audio Reply, 1X Audio Speed + 1x View Once, Tap-to-Translate)
   ============================================================================ */
type AudioPlaybackSpeed = 1 | 1.5 | 2;

function blobToCompactDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  });
}

interface InboxSheetProps {
  open: boolean;
  onClose: () => void;
  threads: InboxThreadItem[];
  selectedThreadId: string | null;
  onSelectThread: (threadId: string | null) => void;
  onSendThreadMessage: (
    threadId: string,
    payload: {
      text: string;
      fileAttachment: { name: string; url: string; isImage: boolean; file?: File } | null;
      voiceNote: { durationSec: number; url: string; audioDataUrl?: string } | null;
      viewOnce: boolean;
    }
  ) => void;
  onRevealViewOnce: (threadId: string, msgId: string) => void;
  onShowToast: (msg: string) => void;
}

export const StudioInboxSheet: React.FC<InboxSheetProps> = ({
  open,
  onClose,
  threads,
  selectedThreadId,
  onSelectThread,
  onSendThreadMessage,
  onRevealViewOnce,
  onShowToast,
}) => {
  const [msgText, setMsgText] = useState('');
  const [viewOnce, setViewOnce] = useState(false);
  const [pendingFile, setPendingFile] = useState<{
    name: string;
    url: string;
    isImage: boolean;
    file?: File;
  } | null>(null);
  const [pendingVoice, setPendingVoice] = useState<{
    durationSec: number;
    url: string;
    audioDataUrl?: string;
  } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  // Audio Playback + 1X / 1.5X / 2X speed state
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voiceProgressPct, setVoiceProgressPct] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<AudioPlaybackSpeed>(1);

  // Tap-to-translate into User's Own Language
  const [targetLang, setTargetLang] = useState<string>(() => getSavedPreferredLang());
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const [translatingIds, setTranslatingIds] = useState<Record<string, boolean>>({});
  const [translatedMap, setTranslatedMap] = useState<
    Record<string, { lang: string; text: string }>
  >({});

  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<BlobPart[]>([]);
  const recStartRef = React.useRef<number>(0);
  const recIntervalRef = React.useRef<number | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const audioElRef = React.useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const synthTimerRef = React.useRef<number | null>(null);
  const synthIntervalRef = React.useRef<number | null>(null);
  const langPickerRef = React.useRef<HTMLDivElement | null>(null);

  const activeThread = threads.find((t) => t.id === selectedThreadId) || null;
  const currentLangInfo = CHAT_LANGUAGES[targetLang] || CHAT_LANGUAGES.en;

  const filteredLanguages = React.useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    return Object.entries(CHAT_LANGUAGES).filter(([code, info]) => {
      if (!q) return true;
      return (
        info.name.toLowerCase().includes(q) ||
        info.native.toLowerCase().includes(q) ||
        info.region.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q)
      );
    });
  }, [langSearch]);

  const stopAudioPlayback = React.useCallback(() => {
    setPlayingVoiceId(null);
    setVoiceProgressPct(0);
    if (synthTimerRef.current) {
      window.clearTimeout(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (synthIntervalRef.current) {
      window.clearInterval(synthIntervalRef.current);
      synthIntervalRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (scrollRef.current && activeThread) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeThread?.id, activeThread?.messages.length]);

  React.useEffect(() => {
    if (!open) {
      stopAudioPlayback();
      setLangMenuOpen(false);
    }
  }, [open, stopAudioPlayback]);

  React.useEffect(() => {
    return () => {
      stopAudioPlayback();
      if (recIntervalRef.current) window.clearInterval(recIntervalRef.current);
    };
  }, [stopAudioPlayback]);

  React.useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  React.useEffect(() => {
    if (!langMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (langPickerRef.current && !langPickerRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [langMenuOpen]);

  // Background pre-translate visible messages in the active thread so tap-to-translate is 0ms instant
  React.useEffect(() => {
    if (!open || !activeThread) return;
    const textItems = activeThread.messages
      .filter((m) => m.from !== 'system' && Boolean(m.text && m.text.trim()) && (!m.viewOnce || m.opened))
      .slice(-15)
      .map((m) => ({ id: m.id, text: (m.text || '').trim() }));
    if (textItems.length === 0) return;

    const timer = window.setTimeout(() => {
      void prefetchMessageTranslations(textItems, targetLang);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, activeThread?.id, activeThread?.messages.length, targetLang]);

  if (!open) return null;

  const handleCycleSpeed = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next: AudioPlaybackSpeed =
      playbackSpeed === 1 ? 1.5 : playbackSpeed === 1.5 ? 2 : 1;
    setPlaybackSpeed(next);
    onShowToast(`Audio speed: ${next}X`);
  };

  const handleSelectLanguage = (code: string) => {
    setTargetLang(code);
    savePreferredLang(code);
    setLangMenuOpen(false);
    setLangSearch('');
    const info = CHAT_LANGUAGES[code];
    if (info) onShowToast(`Translate language: ${info.flag} ${info.name}`);
  };

  const handleTapMessageTranslate = async (msgId: string, rawText?: string) => {
    const clean = (rawText || '').trim();
    if (!clean) return;
    const existing = translatedMap[msgId];
    if (existing && existing.lang === targetLang) {
      setTranslatedMap((prev) => {
        const next = { ...prev };
        delete next[msgId];
        return next;
      });
      return;
    }

    // 0ms synchronous cache / prefetch / bank lookup (no spinner flicker)
    const instant = getCachedTranslation(clean, targetLang);
    if (instant) {
      setTranslatedMap((prev) => ({
        ...prev,
        [msgId]: { lang: targetLang, text: instant },
      }));
      return;
    }

    if (translatingIds[msgId]) return;

    setTranslatingIds((prev) => ({ ...prev, [msgId]: true }));
    try {
      const result = await translateMessageText(clean, targetLang);
      setTranslatedMap((prev) => ({
        ...prev,
        [msgId]: { lang: targetLang, text: result.text },
      }));
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to translate message right now.';
      onShowToast(message);
    } finally {
      setTranslatingIds((prev) => {
        const next = { ...prev };
        delete next[msgId];
        return next;
      });
    }
  };

  const playVoiceWithSpeed = (
    voiceId: string,
    audioSrc?: string,
    durationSec = 4,
    seed = 1
  ) => {
    if (playingVoiceId === voiceId) {
      stopAudioPlayback();
      return;
    }
    stopAudioPlayback();
    setPlayingVoiceId(voiceId);
    setVoiceProgressPct(6);

    if (audioSrc) {
      try {
        const audio = new Audio(audioSrc);
        audio.playbackRate = playbackSpeed;
        audioElRef.current = audio;

        const progressTimer = window.setInterval(() => {
          if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
            setVoiceProgressPct(
              Math.min(100, Math.round((audio.currentTime / audio.duration) * 100))
            );
          }
        }, 120);
        synthIntervalRef.current = progressTimer;

        audio.onended = () => {
          stopAudioPlayback();
        };
        audio.onerror = () => {
          stopAudioPlayback();
        };
        audio.play().catch(() => {
          stopAudioPlayback();
          onShowToast('Tap again to play audio');
        });
        return;
      } catch {
        // Fallback to synthesized voice preview below
      }
    }

    // Synthesized pleasant tone preview scaled by 1X / 1.5X / 2X
    const effectiveMs = Math.max(800, Math.round((Math.max(2, durationSec) * 1000) / playbackSpeed));
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const notes = [
          [220, 277.18, 246.94, 329.63, 293.66],
          [196, 246.94, 293.66, 261.63, 329.63],
          [261.63, 329.63, 392.0, 349.23, 293.66],
        ][seed % 3];
        const stepSec = 0.42 / playbackSpeed;
        const steps = Math.max(3, Math.ceil(effectiveMs / (stepSec * 1000)));
        for (let i = 0; i < steps; i += 1) {
          const freq = notes[i % notes.length];
          const startAt = ctx.currentTime + i * stepSec;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, startAt);
          gain.gain.setValueAtTime(0.001, startAt);
          gain.gain.linearRampToValueAtTime(0.11, startAt + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, startAt + stepSec * 0.88);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startAt);
          osc.stop(startAt + stepSec);
        }
      }
    } catch {
      // Ignore WebAudio restriction
    }

    const startedAt = Date.now();
    synthIntervalRef.current = window.setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - startedAt) / effectiveMs) * 100));
      setVoiceProgressPct(pct);
    }, 90);
    synthTimerRef.current = window.setTimeout(() => {
      stopAudioPlayback();
    }, effectiveMs + 80);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile({
      name: file.name,
      url: URL.createObjectURL(file),
      isImage: file.type.startsWith('image/'),
      file,
    });
    setPendingVoice(null);
  };

  const stopRecordingTimer = () => {
    if (recIntervalRef.current) {
      window.clearInterval(recIntervalRef.current);
      recIntervalRef.current = null;
    }
  };

  const cancelVoiceRecording = () => {
    stopRecordingTimer();
    setIsRecording(false);
    setRecordingSec(0);
    const mr = recorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.onstop = null;
        mr.stream.getTracks().forEach((t) => t.stop());
        mr.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    chunksRef.current = [];
  };

  const toggleVoiceRecording = async () => {
    if (!isRecording) {
      stopAudioPlayback();
      setIsRecording(true);
      setRecordingSec(1);
      recStartRef.current = Date.now();
      chunksRef.current = [];
      stopRecordingTimer();
      recIntervalRef.current = window.setInterval(() => {
        setRecordingSec((s) => Math.min(60, s + 1));
      }, 1000);

      if (
        typeof navigator !== 'undefined' &&
        navigator.mediaDevices?.getUserMedia &&
        typeof MediaRecorder !== 'undefined'
      ) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const mr = new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
          recorderRef.current = mr;
          mr.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
          };
          mr.onstop = () => {
            stream.getTracks().forEach((t) => {
              try {
                t.stop();
              } catch {
                // ignore
              }
            });
            const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
            const elapsed = Math.max(
              1,
              Math.min(60, Math.round((Date.now() - recStartRef.current) / 1000))
            );
            const objUrl = URL.createObjectURL(blob);
            void blobToCompactDataUrl(blob).then((dataUrl) => {
              setPendingVoice({
                durationSec: elapsed,
                url: objUrl,
                audioDataUrl: dataUrl && dataUrl.length <= 250000 ? dataUrl : undefined,
              });
            });
            setPendingFile(null);
          };
          mr.start();
        } catch {
          recorderRef.current = null;
        }
      }
    } else {
      stopRecordingTimer();
      setIsRecording(false);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      } else {
        const elapsed = Math.max(
          1,
          Math.min(60, Math.round((Date.now() - recStartRef.current) / 1000))
        );
        setPendingVoice({ durationSec: elapsed, url: '' });
        setPendingFile(null);
      }
      setRecordingSec(0);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || isRecording) return;
    if (!msgText.trim() && !pendingFile && !pendingVoice) return;
    onSendThreadMessage(activeThread.id, {
      text: msgText.trim(),
      fileAttachment: pendingFile,
      voiceNote: pendingVoice,
      viewOnce,
    });
    setMsgText('');
    setPendingFile(null);
    setPendingVoice(null);
    setViewOnce(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/45 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full h-[53%] min-h-[370px] max-h-[58%] rounded-t-[28px] sheet-surface px-3.5 pt-2.5 pb-3.5 flex flex-col justify-between"
      >
        <div className="w-10 h-1 rounded-full bg-[#E6B84C]/35 mx-auto mb-1.5 shrink-0" />

        {/* Header with Back / Title + User Language Selector + Close */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E6B84C]/20 shrink-0 relative z-20">
          {!activeThread ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-xl pill-gradient-active flex items-center justify-center shrink-0">
                <Mail className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-white leading-none truncate">
                  Live Messages
                </h3>
                <p className="text-[10.5px] font-bold text-white/80 mt-0.5 truncate">
                  Half-screen inbox · Text, audio &amp; translate
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  stopAudioPlayback();
                  cancelVoiceRecording();
                  onSelectThread(null);
                }}
                aria-label="Back to Inbox"
                className="w-8 h-8 rounded-xl option-card flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <StudioAvatar
                src={activeThread.avatar}
                alt={activeThread.name}
                fallbackLabel={activeThread.name}
                className="w-8 h-8 rounded-full object-cover ring-2 ring-[#F4C96B] shrink-0"
              />
              <div className="min-w-0">
                <h3 className="text-[13px] font-extrabold text-white truncate leading-none">
                  {activeThread.name}
                </h3>
                <span className="text-[10.5px] font-bold text-white/80 truncate block mt-0.5">
                  {activeThread.online ? 'Active now' : activeThread.handle}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {/* User's Own Language Selector */}
            <div ref={langPickerRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setLangMenuOpen((v) => !v);
                  setLangSearch('');
                }}
                aria-label="Select your language for translation"
                className="h-7 px-2 rounded-xl option-card text-[10.5px] font-extrabold text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{currentLangInfo.flag}</span>
                <span className="max-w-[66px] truncate">{currentLangInfo.name}</span>
                <ChevronDown className="w-3 h-3 shrink-0 text-[#F4C96B]" />
              </button>

              {langMenuOpen && (
                <div className="absolute right-0 top-8 w-56 max-h-56 rounded-2xl sheet-surface border border-[#E6B84C]/45 shadow-2xl p-2 z-50 flex flex-col">
                  <div className="relative mb-1.5 shrink-0">
                    <Search className="w-3 h-3 text-[#F4C96B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={langSearch}
                      onChange={(e) => setLangSearch(e.target.value)}
                      placeholder="Your language..."
                      autoFocus
                      className="w-full rounded-xl option-card pl-7 pr-2 py-1 text-[11px] font-extrabold text-white placeholder-white/60 focus:outline-none"
                    />
                  </div>
                  <div className="flex-1 overflow-y-auto no-scrollbar space-y-1">
                    {filteredLanguages.map(([code, info]) => {
                      const active = code === targetLang;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleSelectLanguage(code)}
                          className={`w-full px-2 py-1.5 rounded-xl text-left flex items-center justify-between gap-2 text-[11px] font-extrabold cursor-pointer ${
                            active ? 'option-card-active' : 'hover:bg-[#281910] text-white'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0 truncate">
                            <span>{info.flag}</span>
                            <span className="truncate">{info.name}</span>
                            <span className="opacity-75 text-[9.5px] truncate">{info.native}</span>
                          </span>
                          {active && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Inbox"
              className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Thread List vs Active Half-Screen Conversation */}
        {!activeThread ? (
          <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-2">
            {threads.map((th) => {
              const last = th.messages[th.messages.length - 1];
              const previewText = !last
                ? 'Tap to message'
                : last.type === 'voice'
                  ? `🎤 Audio (${last.durationSec || 3}s)`
                  : last.type === 'file'
                    ? `📎 ${last.fileName}`
                    : last.text || '';
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => onSelectThread(th.id)}
                  className="w-full p-2.5 rounded-2xl option-card flex items-center justify-between gap-2.5 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <StudioAvatar
                        src={th.avatar}
                        alt={th.name}
                        fallbackLabel={th.name}
                        className="w-9 h-9 rounded-full object-cover ring-2 ring-[#F4C96B]"
                      />
                      {th.online && (
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#281910] absolute bottom-0 right-0" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-extrabold text-white truncate">
                          {th.name}
                        </span>
                        <span className="text-[10px] font-bold text-white/75 truncate">
                          {th.handle}
                        </span>
                      </div>
                      <p className="text-[12px] font-bold text-white/95 truncate mt-0.5">
                        {previewText}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[9.5px] font-mono-tabular font-bold text-white/75">
                      {last?.time || th.lastTime || ''}
                    </span>
                    {th.unread > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-full pill-gradient-active text-[9px] font-mono-tabular font-extrabold">
                        {th.unread}
                      </span>
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-white/75" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between min-h-0 pt-1.5">
            {/* Compact Status Bar: Tap-to-translate hint or active audio speed bar */}
            {playingVoiceId ? (
              <div className="px-2.5 py-1 mb-1 rounded-xl bg-[#281910] border border-[#F4C96B]/45 flex items-center justify-between gap-2 shrink-0">
                <span className="flex items-center gap-1.5 text-[10.5px] font-extrabold text-white truncate">
                  <Volume2 className="w-3 h-3 shrink-0 text-[#F4C96B]" />
                  <span>Playing audio</span>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => handleCycleSpeed(e)}
                    aria-label="Audio playback speed"
                    className="px-2 py-0.5 rounded-lg pill-gradient-active text-[9.5px] font-mono-tabular font-extrabold cursor-pointer"
                  >
                    {playbackSpeed}X
                  </button>
                  <button
                    type="button"
                    onClick={stopAudioPlayback}
                    className="text-[10.5px] font-extrabold text-white underline cursor-pointer"
                  >
                    Stop
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 px-1 pb-1 text-[10px] font-bold text-white/85 shrink-0">
                <span className="truncate">
                  Tap any message to translate to {currentLangInfo.name}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleCycleSpeed(e)}
                  className="font-mono-tabular font-extrabold text-[#F6D365] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  title="Audio playback speed"
                >
                  Speed: {playbackSpeed}X
                </button>
              </div>
            )}

            {/* Scrollable Messages */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto no-scrollbar space-y-2 pr-1 flex flex-col"
            >
              {activeThread.messages.map((msg) => {
                if (msg.from === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="self-center w-full px-3 py-1.5 rounded-xl bg-[#281910] border border-[#E6B84C]/45 text-[12px] font-extrabold text-white text-center"
                    >
                      {msg.text}
                    </div>
                  );
                }
                const isMe = msg.from === 'me';
                const tr = translatedMap[msg.id];
                const isTranslated = Boolean(tr && tr.lang === targetLang);
                const isTranslating = Boolean(translatingIds[msg.id]);
                const isVoicePlaying = playingVoiceId === msg.id;
                const bars = msg.bars || [38, 68, 92, 54, 82, 100, 62, 46, 86, 60, 42, 74];
                const bubbleSurface = isMe
                  ? 'bg-gradient-to-br from-[#3D2413] to-[#26150B] border-[1.5px] border-[#F6D365]/80 text-white shadow-[0_4px_14px_rgba(0,0,0,0.4)] rounded-br-sm'
                  : 'bg-[#1B100A] border border-[#E6B84C]/45 text-white shadow-[0_3px_10px_rgba(0,0,0,0.32)] rounded-bl-sm hover:border-[#F4C96B]/75';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col max-w-[88%] ${
                      isMe ? 'self-end items-end' : 'self-start items-start'
                    }`}
                  >
                    {msg.viewOnce && !msg.opened ? (
                      <div className={`px-3 py-2 rounded-2xl ${bubbleSurface}`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (msg.type === 'voice') {
                              playVoiceWithSpeed(
                                msg.id,
                                msg.audioDataUrl || msg.url,
                                msg.durationSec || 3,
                                msg.seed || 1
                              );
                            }
                            onRevealViewOnce(activeThread.id, msg.id);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#120B07] border border-[#F6D365]/65 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                        >
                          <span className="px-1.5 py-0.5 rounded-md pill-gradient-active text-[10px] font-mono-tabular">
                            1x
                          </span>
                          <span>Tap to View Once</span>
                        </button>
                      </div>
                    ) : msg.viewOnce && msg.opened ? (
                      <div className={`px-3 py-2 rounded-2xl ${bubbleSurface}`}>
                        <div className="text-xs font-extrabold italic text-white/90 flex items-center gap-1">
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Opened · 1x View Once</span>
                        </div>
                      </div>
                    ) : msg.type === 'file' ? (
                      <div className={`px-3 py-2 rounded-2xl ${bubbleSurface} space-y-1`}>
                        {msg.isImage && msg.url && (
                          <img
                            src={msg.url}
                            alt={msg.fileName || 'Attachment'}
                            className="w-28 h-20 rounded-xl object-cover"
                          />
                        )}
                        <div className="text-[12.5px] font-extrabold text-white truncate max-w-[180px]">
                          📎 {msg.fileName}
                        </div>
                        {msg.text && (
                          <button
                            type="button"
                            onClick={() => void handleTapMessageTranslate(msg.id, msg.text)}
                            className="text-left block w-full cursor-pointer"
                          >
                            <p className="text-[13px] font-extrabold leading-snug text-white">
                              {isTranslating
                                ? 'Translating...'
                                : isTranslated
                                  ? tr.text
                                  : msg.text}
                            </p>
                          </button>
                        )}
                      </div>
                    ) : msg.type === 'voice' ? (
                      <div className={`relative overflow-hidden px-3 py-2 rounded-2xl w-[228px] ${bubbleSurface}`}>
                        {isVoicePlaying && (
                          <div
                            className="absolute inset-y-0 left-0 pointer-events-none transition-all duration-100 bg-[#F4C96B]/20"
                            style={{ width: `${voiceProgressPct}%` }}
                          />
                        )}
                        <div className="relative z-10 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              playVoiceWithSpeed(
                                msg.id,
                                msg.audioDataUrl || msg.url,
                                msg.durationSec || 3,
                                msg.seed || 1
                              )
                            }
                            aria-label={isVoicePlaying ? 'Pause voice' : 'Play voice'}
                            className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            {isVoicePlaying ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3 ml-0.5" />
                            )}
                          </button>

                          <div className="flex-1 flex items-center justify-between gap-[2px] h-4 min-w-0">
                            {bars.map((h, i) => (
                              <span
                                key={i}
                                className={`w-[2px] rounded-full ${
                                  isMe ? 'bg-white/90' : 'bg-[#F6D365]/85'
                                }`}
                                style={{ height: `${Math.max(25, h)}%` }}
                              />
                            ))}
                          </div>

                          <span className="text-[11px] font-mono-tabular font-extrabold text-white shrink-0">
                            0:{String(msg.durationSec || 3).padStart(2, '0')}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => handleCycleSpeed(e)}
                            aria-label="Toggle 1X audio speed"
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-mono-tabular font-extrabold shrink-0 cursor-pointer bg-[#120B07] text-[#FFF0A8] border border-[#F6D365]/65"
                          >
                            {playbackSpeed}X
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleTapMessageTranslate(msg.id, msg.text)}
                        className={`text-left px-3 py-2 rounded-2xl transition cursor-pointer ${bubbleSurface}`}
                        title="Tap to translate into your language"
                      >
                        <span className="text-[13.5px] font-extrabold leading-snug text-white block tracking-[0.005em] drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]">
                          {isTranslating
                            ? 'Translating...'
                            : isTranslated
                              ? tr.text
                              : msg.text}
                        </span>
                        {isTranslated && (
                          <span className="mt-1 pt-1 border-t border-white/20 text-[11px] font-bold text-white/85 italic block">
                            Original: {msg.text}
                          </span>
                        )}
                        <span className="mt-1 flex items-center gap-1 text-[9.5px] font-extrabold text-[#F6D365]">
                          <Languages className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            {isTranslating
                              ? 'Translating...'
                              : isTranslated
                                ? `Translated (${currentLangInfo.name}) · Tap for original`
                                : `Tap to translate (${currentLangInfo.name})`}
                          </span>
                        </span>
                      </button>
                    )}

                    <span className="text-[9.5px] font-mono-tabular font-bold text-white/75 mt-0.5 px-1">
                      {msg.time}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom Reply Composer (Text + Audio + 1x View Once + Attach) */}
            <div className="pt-2 mt-1 border-t border-[#E6B84C]/20 space-y-1.5 shrink-0">
              {isRecording && (
                <div className="px-3 py-1.5 rounded-xl bg-[#281910] border border-[#F4C96B]/65 flex items-center justify-between gap-2 text-xs font-extrabold text-white">
                  <span className="flex items-center gap-2 truncate">
                    <span className="w-2 h-2 rounded-full bg-rose-500 live-pulse-dot shrink-0" />
                    <span className="font-mono-tabular">
                      Recording Audio 0:{String(recordingSec).padStart(2, '0')}
                    </span>
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={cancelVoiceRecording}
                      className="text-[10px] font-bold text-white/80 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleVoiceRecording()}
                      className="px-2 py-0.5 rounded-lg pill-gradient-active text-[10px] font-extrabold cursor-pointer"
                    >
                      Done ■
                    </button>
                  </div>
                </div>
              )}

              {(pendingFile || pendingVoice) && !isRecording && (
                <div className="px-2.5 py-1.5 rounded-xl bg-[#281910] border border-[#F4C96B]/55 flex items-center justify-between gap-2 text-xs font-extrabold text-white">
                  <div className="flex items-center gap-2 min-w-0">
                    {pendingVoice && (
                      <button
                        type="button"
                        onClick={() =>
                          playVoiceWithSpeed(
                            'pending_preview',
                            pendingVoice.audioDataUrl || pendingVoice.url,
                            pendingVoice.durationSec,
                            1
                          )
                        }
                        aria-label="Preview recorded audio"
                        className="w-6 h-6 rounded-full pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        {playingVoiceId === 'pending_preview' ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3 ml-0.5" />
                        )}
                      </button>
                    )}
                    <span className="truncate text-[11.5px] font-extrabold text-white">
                      {pendingFile
                        ? `📎 ${pendingFile.name}${viewOnce ? ' · 1x' : ''}`
                        : `🎤 Voice Reply (0:${String(pendingVoice?.durationSec || 2).padStart(
                            2,
                            '0'
                          )})${viewOnce ? ' · 1x' : ''}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {pendingVoice && (
                      <button
                        type="button"
                        onClick={(e) => handleCycleSpeed(e)}
                        className="px-1.5 py-0.5 rounded-md bg-[#120B07] border border-[#E6B84C]/45 text-[9.5px] font-mono-tabular font-extrabold text-[#FFF0A8] cursor-pointer"
                      >
                        {playbackSpeed}X
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        stopAudioPlayback();
                        setPendingFile(null);
                        setPendingVoice(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      aria-label="Discard attachment"
                      className="text-white/80 hover:text-white shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,.pdf,.zip,.doc,.docx,.txt,.mp3"
                onChange={handleFileChange}
                className="hidden"
              />

              <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
                <div className="flex-1 min-w-0 flex items-center gap-1.5 pl-2 pr-1.5 py-1.5 rounded-2xl option-card">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Attach File"
                    className="w-7 h-7 rounded-lg hover:bg-[#120B07] text-white/85 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder="Reply text or tap mic..."
                    className="w-full min-w-0 bg-transparent text-[13px] font-extrabold text-white placeholder-white/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setViewOnce((v) => {
                        const next = !v;
                        onShowToast(next ? '1x View Once ON' : '1x View Once OFF');
                        return next;
                      });
                    }}
                    aria-label="Toggle 1x View Once"
                    title="1x View Once"
                    className={`px-2 py-1 rounded-xl text-[10px] font-mono-tabular font-extrabold shrink-0 cursor-pointer ${
                      viewOnce
                        ? 'pill-gradient-active'
                        : 'bg-[#120B07] text-[#D6C2AA] border border-[#E6B84C]/30'
                    }`}
                  >
                    1x
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void toggleVoiceRecording()}
                  aria-label={isRecording ? 'Stop Voice Recording' : 'Record Voice Reply'}
                  title={isRecording ? 'Stop Recording' : 'Record Audio Reply'}
                  className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer ${
                    isRecording
                      ? 'pill-gradient-active recording-ring'
                      : 'option-card text-[#D6C2AA]'
                  }`}
                >
                  {isRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="submit"
                  disabled={isRecording || (!msgText.trim() && !pendingFile && !pendingVoice)}
                  aria-label="Send Message"
                  className="px-3.5 py-2 rounded-2xl pill-gradient-active text-xs font-extrabold shrink-0 cursor-pointer"
                >
                  Send
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   3. SHARE LIVE SHEET (Search, Invite, Copy Passcode Link)
   ============================================================================ */
interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  titleLabel?: string;
  subtitleLabel?: string;
  shareUrl: string;
  roomPasscode?: string;
  onChangeRoomPasscode?: (val: string) => void;
  showPasscodeInput?: boolean;
  people: StudioPersonProfile[];
  invitedUids: string[];
  onToggleInviteUid: (uid: string, name: string) => void;
  onConfirmShare: () => void;
  onShowToast: (msg: string) => void;
}

export const StudioShareSheet: React.FC<ShareSheetProps> = ({
  open,
  onClose,
  titleLabel = 'Share Live',
  subtitleLabel = 'Pick friends & followers to invite',
  shareUrl,
  roomPasscode = '',
  onChangeRoomPasscode,
  showPasscodeInput = false,
  people,
  invitedUids,
  onToggleInviteUid,
  onConfirmShare,
  onShowToast,
}) => {
  const [search, setSearch] = useState('');
  if (!open) return null;

  const filtered = people.filter(
    (p) =>
      p.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      p.userId.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full h-[54%] rounded-t-[30px] sheet-surface p-4 flex flex-col justify-between"
      >
        <div className="space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
                {titleLabel}
              </h3>
              <p className="text-[10px] font-bold text-[#D6C2AA]">{subtitleLabel}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Share"
              className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-xl option-card px-3 py-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#D6C2AA] shrink-0" />
            {showPasscodeInput && onChangeRoomPasscode ? (
              <input
                type="text"
                value={roomPasscode}
                onChange={(e) => onChangeRoomPasscode(e.target.value)}
                placeholder="Room passcode..."
                className="flex-1 bg-transparent text-[11px] font-mono-tabular font-bold text-[#FBF6EF] focus:outline-none min-w-0"
              />
            ) : (
              <span className="flex-1 text-[11px] font-extrabold text-[#FBF6EF] truncate">
                {shareUrl}
              </span>
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard?.writeText(shareUrl);
                } catch {
                  // ignore clipboard restriction
                }
                onShowToast('Stream link copied');
              }}
              className="px-2.5 py-0.5 rounded-full pill-gradient-active text-[9.5px] font-extrabold shrink-0 cursor-pointer"
            >
              Copy Link
            </button>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search friends & followers..."
            className="w-full rounded-xl option-card px-3 py-2 text-[11px] font-bold text-[#FBF6EF] placeholder-[#D6C2AA]/65 focus:outline-none"
          />
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar space-y-1.5 py-2">
          {filtered.length === 0 ? (
            <div className="rounded-xl option-card px-3 py-4 text-center text-[11px] font-bold text-[#D6C2AA]">
              Copy the stream link above to share live with friends.
            </div>
          ) : (
            filtered.map((p) => {
              const checked = invitedUids.includes(p.uid);
              return (
                <button
                  key={p.uid}
                  type="button"
                  onClick={() => onToggleInviteUid(p.uid, p.name)}
                  className={`w-full p-2.5 rounded-2xl flex items-center justify-between gap-2.5 text-left cursor-pointer ${
                    checked ? 'option-card-active' : 'option-card'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <StudioAvatar
                      src={p.avatar}
                      alt={p.name}
                      fallbackLabel={p.name}
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-current shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold truncate">{p.name}</p>
                      <p className="text-[9px] font-bold opacity-80">ID: {p.userId}</p>
                    </div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-[#1A0E07] text-[#F6D365]'
                        : 'border border-[#E6B84C]/40'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={onConfirmShare}
          className="w-full py-2.5 rounded-2xl pill-gradient-active text-xs font-extrabold uppercase tracking-wider shrink-0 cursor-pointer"
        >
          Share ({invitedUids.length})
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
   4. MP3 MUSIC PLAYLIST SHEET
   ============================================================================ */
interface MusicPlaylistSheetProps {
  open: boolean;
  onClose: () => void;
  tracks: StudioMusicTrack[];
  currentTrackIdx: number;
  musicPlaying: boolean;
  onAddMp3Files: (files: FileList) => void;
  onSelectTrack: (idx: number) => void;
  onTogglePlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export const StudioMusicPlaylistSheet: React.FC<MusicPlaylistSheetProps> = ({
  open,
  onClose,
  tracks,
  currentTrackIdx,
  musicPlaying,
  onAddMp3Files,
  onSelectTrack,
  onTogglePlayPause,
  onPrev,
  onNext,
}) => {
  const mp3InputRef = React.useRef<HTMLInputElement | null>(null);
  if (!open) return null;
  const activeTrack = tracks[currentTrackIdx] || tracks[0];

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full h-[54%] rounded-t-[30px] sheet-surface p-4 flex flex-col justify-between"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-[#E6B84C]/20 shrink-0">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              Music Playlist
            </h3>
            <p className="text-[10px] font-bold text-[#D6C2AA]">
              Add MP3 songs &amp; play during live
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={mp3InputRef}
              type="file"
              accept="audio/mp3,audio/*"
              multiple
              onChange={(e) => {
                if (e.target.files?.length) onAddMp3Files(e.target.files);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => mp3InputRef.current?.click()}
              className="px-3 py-1.5 rounded-full pill-gradient-active text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <span>+ Add MP3</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Music"
              className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar space-y-1.5 py-2.5">
          {tracks.map((trk, idx) => {
            const active = idx === currentTrackIdx;
            return (
              <button
                key={trk.id}
                type="button"
                onClick={() => onSelectTrack(idx)}
                className={`w-full p-2.5 rounded-2xl flex items-center justify-between gap-2.5 text-left cursor-pointer ${
                  active ? 'option-card-active' : 'option-card'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'bg-[#1A0E07] text-[#F6D365]' : 'pill-gradient-active'
                    }`}
                  >
                    {active && musicPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold truncate">{trk.title}</p>
                    <p className="text-[9px] font-bold opacity-80">{trk.tag}</p>
                  </div>
                </div>
                <span className="text-[9px] font-mono-tabular font-extrabold">MP3</span>
              </button>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-[#E6B84C]/20 space-y-2 shrink-0">
          <div className="w-full h-1.5 rounded-full bg-[#120B07] border border-[#E6B84C]/25 overflow-hidden">
            <div
              style={{ width: musicPlaying ? '68%' : '35%' }}
              className="h-full bg-gradient-to-r from-[#B97729] via-[#F4C96B] to-[#FFF0A8] transition-all duration-300"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold text-[#FBF6EF] truncate">
                {activeTrack ? activeTrack.title : 'No Track'}
              </p>
              <p className="text-[9.5px] font-mono-tabular font-bold text-[#D6C2AA]">
                {musicPlaying ? 'Playing Live' : 'Paused'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous Track"
                className="w-8 h-8 rounded-full option-card flex items-center justify-center text-[#D6C2AA] cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onTogglePlayPause}
                aria-label="Play Pause"
                className="w-9 h-9 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
              >
                {musicPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next Track"
                className="w-8 h-8 rounded-full option-card flex items-center justify-center text-[#D6C2AA] cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. GUEST LIVE SHEET (Invite Viewers, Approve/Reject Real Requests, Active Guest)
   ============================================================================ */
interface GuestLiveSheetProps {
  open: boolean;
  onClose: () => void;
  activeGuests: (StudioPersonProfile | null)[];
  targetSlotIndex?: number | null;
  pendingJoinRequests: LiveRoomJoinRequestRecord[];
  accessGrants: LiveRoomAccessGrantRecord[];
  currentRoomId: string;
  allViewers: StudioPersonProfile[];
  hostUid?: string;
  onInviteGuest: (person: StudioPersonProfile, slotIndex?: number) => void;
  onEndGuestAtSlot: (slotIndex: number) => void;
  onRespondJoinRequest: (req: LiveRoomJoinRequestRecord, decision: 'approved' | 'rejected') => void;
  onShowToast: (msg: string) => void;
}

export const StudioGuestLiveSheet: React.FC<GuestLiveSheetProps> = ({
  open,
  onClose,
  activeGuests,
  targetSlotIndex = null,
  pendingJoinRequests,
  accessGrants,
  currentRoomId,
  allViewers,
  hostUid,
  onInviteGuest,
  onEndGuestAtSlot,
  onRespondJoinRequest,
  onShowToast,
}) => {
  if (!open) return null;

  const occupiedGuestUids = new Set(
    activeGuests.filter((g): g is StudioPersonProfile => Boolean(g)).map((g) => g.uid)
  );
  const candidateViewers = allViewers.filter(
    (v) => !v.blocked && v.uid !== hostUid && !occupiedGuestUids.has(v.uid)
  );
  const activeCount = occupiedGuestUids.size;

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full h-[54%] rounded-t-[30px] sheet-surface p-4 flex flex-col justify-between"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-[#E6B84C]/20 shrink-0">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              Guest Live ({activeCount}/2)
            </h3>
            <p className="text-[10px] font-bold text-[#D6C2AA]">
              {targetSlotIndex !== null
                ? `Select guest for ${targetSlotIndex === 1 ? 'Lower' : 'Upper'} Window · ${pendingJoinRequests.length} pending`
                : `Invite up to 2 guests (fills Lower Window first) · ${pendingJoinRequests.length} pending`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Guest Live"
            className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-2.5">
          {activeGuests.map((guest, idx) =>
            guest ? (
              <div
                key={`slot_${idx}_${guest.uid}`}
                className="p-2.5 rounded-2xl option-card-active flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <StudioAvatar
                    src={guest.avatar}
                    alt={guest.name}
                    fallbackLabel={guest.name}
                    className="w-9 h-9 rounded-full object-cover ring-2 ring-white shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold truncate">{guest.name}</p>
                    <p className="text-[9.5px] font-bold opacity-85">
                      {idx === 1 ? 'Lower Guest Window' : 'Upper Guest Window'} · Active
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onEndGuestAtSlot(idx)}
                  className="px-3.5 py-1.5 rounded-full bg-[#1A0E07] text-[#F6D365] text-[10px] font-extrabold shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : null
          )}

          {pendingJoinRequests.map((req) => (
            <div
              key={req.id}
              className="p-2.5 rounded-2xl option-card flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-[#FBF6EF] truncate">
                  {req.requesterName}
                </p>
                <p className="text-[9.5px] font-mono-tabular font-bold text-[#D6C2AA]">
                  {req.requestKind.replace('_', ' ')} · ID: {req.requesterPublicId}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onRespondJoinRequest(req, 'rejected')}
                  className="px-2.5 py-1 rounded-full option-card text-[9.5px] font-extrabold text-rose-300 cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => onRespondJoinRequest(req, 'approved')}
                  className="px-3 py-1 rounded-full pill-gradient-active text-[9.5px] font-extrabold cursor-pointer"
                >
                  Approve
                </button>
              </div>
            </div>
          ))}

          {candidateViewers.length === 0 && activeCount === 0 && pendingJoinRequests.length === 0 ? (
            <div className="rounded-2xl option-card p-5 text-center space-y-1">
              <UserPlus className="w-5 h-5 text-[#D6C2AA] mx-auto" />
              <p className="text-xs font-extrabold text-[#FBF6EF]">No Active Viewers Yet</p>
              <p className="text-[10.5px] font-bold text-[#D6C2AA]">
                Viewers who join or tap Guest Live appear here automatically.
              </p>
            </div>
          ) : (
            candidateViewers.map((v) => (
              <div
                key={v.uid}
                className="p-2.5 rounded-2xl option-card flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <StudioAvatar
                    src={v.avatar}
                    alt={v.name}
                    fallbackLabel={v.name}
                    className="w-9 h-9 rounded-full object-cover ring-2 ring-[#F4C96B] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-[#FBF6EF] truncate">{v.name}</p>
                    <p className="text-[9.5px] font-bold text-[#D6C2AA]">
                      Guest Seat · ID: {v.userId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onInviteGuest(v, targetSlotIndex ?? undefined);
                    onClose();
                  }}
                  className="px-3.5 py-1.5 rounded-full pill-gradient-active text-[10px] font-extrabold shrink-0 cursor-pointer"
                >
                  Invite
                </button>
              </div>
            ))
          )}

          {accessGrants.length > 0 && (
            <div className="pt-2 space-y-1.5 border-t border-[#E6B84C]/20">
              <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]">
                Approved Private Room Guests
              </p>
              {accessGrants.map((g) => (
                <div
                  key={g.grantUid}
                  className="p-2 rounded-xl option-card flex items-center justify-between gap-2"
                >
                  <span className="text-[11px] font-extrabold truncate">
                    {g.displayName || g.grantUid}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentRoomId) return;
                      revokePrivateRoomAccess(currentRoomId, g.grantUid)
                        .then(() => onShowToast('Private room access revoked'))
                        .catch(() => {});
                    }}
                    className="px-2.5 py-1 rounded-full option-card text-rose-300 text-[9.5px] font-extrabold cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. PK BATTLE SHEET (1V1 PK + OFFICIAL PK WITH DATE, TIME & OPPONENT ID)
   ============================================================================ */
interface PkBattleSheetProps {
  open: boolean;
  onClose: () => void;
  pkTab: '1v1' | 'official';
  onChangeTab: (tab: '1v1' | 'official') => void;
  pk1v1Mins: PkDurationOption;
  onChange1v1Mins: (m: PkDurationOption) => void;
  pkOfficialMins: 15 | 30;
  onChangeOfficialMins: (m: 15 | 30) => void;
  pkCandidates: PkCandidateHost[];
  pkInvites: PkInviteRecord[];
  userUid?: string;
  outgoingWaitingPk: OutgoingWaitingPk | null;
  sendingPkInvite: boolean;
  currentMode: StudioModeLabel;
  pkRunning: boolean;
  leftScore: number;
  rightScore: number;
  pkParticipants: PkParticipant[];
  onSend1v1ByOpponentId: (opponentId: string) => void;
  onSend1v1ToCandidate: (cand: PkCandidateHost) => void;
  onSendOfficialPk: (payload: {
    opponentId: string;
    pkDate: string;
    pkTime: string;
    selectedHostUid: string;
  }) => void;
  onAcceptInvite: (inv: PkInviteRecord) => void;
  onDeclineInvite: (inv: PkInviteRecord) => void;
  onTogglePkRunning: () => void;
  onRematchPk: () => void;
  onEndPkBattle: () => void;
}

export const StudioPkBattleSheet: React.FC<PkBattleSheetProps> = ({
  open,
  onClose,
  pkTab,
  onChangeTab,
  pk1v1Mins,
  onChange1v1Mins,
  pkOfficialMins,
  onChangeOfficialMins,
  pkCandidates,
  pkInvites,
  userUid,
  outgoingWaitingPk,
  sendingPkInvite,
  currentMode,
  pkRunning,
  leftScore,
  rightScore,
  pkParticipants,
  onSend1v1ByOpponentId,
  onSend1v1ToCandidate,
  onSendOfficialPk,
  onAcceptInvite,
  onDeclineInvite,
  onTogglePkRunning,
  onRematchPk,
  onEndPkBattle,
}) => {
  const [opponentId1v1, setOpponentId1v1] = useState('');
  const [officialOpponentId, setOfficialOpponentId] = useState('');
  const [officialDate, setOfficialDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  );
  const [officialTime, setOfficialTime] = useState('20:00');
  const [selectedOfficialHostUid, setSelectedOfficialHostUid] = useState(
    () => pkCandidates[0]?.uid || ''
  );

  if (!open) return null;

  const isPkActive = currentMode === '1V1 PK' || currentMode === 'Multi PK';
  const pendingInvites = pkInvites.filter((i) => i.status === 'pending');

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full h-[64%] min-h-[465px] rounded-t-[30px] sheet-surface p-4 flex flex-col justify-between"
      >
        <div className="space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-lg pill-gradient-active text-[10px] font-extrabold">
                PK
              </span>
              <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
                PK Battle
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PK"
              className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {isPkActive && (
            <div className="p-2.5 rounded-2xl bg-[#120B07] text-[#FBF6EF] border border-[#E6B84C]/55 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#F6D365]">
                  ACTIVE {currentMode}
                </p>
                <p className="text-xs font-mono-tabular font-extrabold">
                  Left {leftScore.toLocaleString()} vs Right {rightScore.toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onTogglePkRunning}
                  className="px-2.5 py-1 rounded-full pill-gradient-active text-[9.5px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  {pkRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{pkRunning ? 'Pause' : 'Resume'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRematchPk();
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-full btn-crisp-white text-[9.5px] font-extrabold cursor-pointer"
                >
                  Rematch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onEndPkBattle();
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[9.5px] font-extrabold cursor-pointer"
                >
                  End PK
                </button>
              </div>
            </div>
          )}

          {/* 1V1 PK vs Official PK Switch */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeTab('1v1')}
              className={`py-2 px-3 rounded-2xl text-left transition cursor-pointer ${
                pkTab === '1v1' ? 'option-card-active' : 'option-card'
              }`}
            >
              <span className="text-xs font-extrabold block">1V1 PK</span>
              <span className="text-[9px] font-extrabold opacity-90">Opponent ID · 3–15 min</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('official')}
              className={`py-2 px-3 rounded-2xl text-left transition cursor-pointer ${
                pkTab === 'official' ? 'option-card-active' : 'option-card'
              }`}
            >
              <span className="text-xs font-extrabold block">Official PK</span>
              <span className="text-[9px] font-extrabold opacity-90">15 · 30 min + Date &amp; Time</span>
            </button>
          </div>
        </div>

        {/* 1V1 PK TAB */}
        {pkTab === '1v1' ? (
          <div className="flex-1 flex flex-col justify-between pt-2 min-h-0 space-y-2">
            <div className="space-y-1 shrink-0">
              <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]">
                Duration
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {([3, 5, 10, 15] as PkDurationOption[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChange1v1Mins(m)}
                    className={`py-1.5 rounded-xl font-mono-tabular text-[10px] font-extrabold transition cursor-pointer ${
                      pk1v1Mins === m ? 'option-card-active' : 'option-card'
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSend1v1ByOpponentId(opponentId1v1);
              }}
              className="space-y-1 shrink-0"
            >
              <label
                htmlFor="opponentId1v1Input"
                className="block text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]"
              >
                Opponent ID (6 Digits or UID) · 1V1 Request
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="opponentId1v1Input"
                  type="text"
                  value={opponentId1v1}
                  onChange={(e) => setOpponentId1v1(e.target.value)}
                  placeholder="123456"
                  className="w-[140px] shrink-0 rounded-xl option-card px-2.5 py-2 text-xs font-mono-tabular font-extrabold tracking-wider text-center text-[#FBF6EF] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingPkInvite || Boolean(outgoingWaitingPk)}
                  className="flex-1 min-w-0 px-5 py-2 rounded-xl pill-gradient-active text-xs font-extrabold uppercase tracking-wider text-center cursor-pointer disabled:opacity-50"
                >
                  {sendingPkInvite ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>

            {pendingInvites.length > 0 && (
              <div className="space-y-1 shrink-0">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]">
                  Pending PK Requests ({pendingInvites.length})
                </span>
                {pendingInvites.slice(0, 2).map((inv) => {
                  const isIncoming = inv.toUid === userUid;
                  return (
                    <div
                      key={inv.inviteId}
                      className="p-2 rounded-2xl option-card flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold truncate">
                          {isIncoming ? `From ${inv.fromName}` : `To ${inv.toName}`}
                        </p>
                        <p className="text-[9px] font-mono-tabular font-bold text-[#D6C2AA]">
                          {inv.pkMode === 'official_1v1' ? 'Official PK' : '1V1 PK'} ·{' '}
                          {inv.durationMin}m{inv.scheduledLabel ? ` · ${inv.scheduledLabel}` : ''}
                        </p>
                      </div>
                      {isIncoming ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onDeclineInvite(inv)}
                            className="px-2.5 py-1 rounded-full option-card text-[9.5px] font-extrabold cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => onAcceptInvite(inv)}
                            className="px-3 py-1 rounded-full pill-gradient-active text-[9.5px] font-extrabold cursor-pointer"
                          >
                            Accept
                          </button>
                        </div>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full option-card text-[9px] font-extrabold">
                          Waiting...
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between shrink-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D6C2AA]">
                Live Hosts ({pkCandidates.length})
              </span>
              <span className="text-[9px] font-bold text-[#D6C2AA]">Tap Play</span>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-1.5">
              {pkCandidates.length === 0 ? (
                <div className="rounded-2xl option-card p-4 text-center space-y-1">
                  <Radio className="w-4 h-4 text-[#D6C2AA] mx-auto" />
                  <p className="text-[11px] font-extrabold text-[#FBF6EF]">
                    No Other Live Hosts Right Now
                  </p>
                  <p className="text-[10px] font-bold text-[#D6C2AA]">
                    Enter a creator&apos;s 6-digit MEEi ID or UID above to send a PK request.
                  </p>
                </div>
              ) : (
                pkCandidates.map((cand) => {
                  const alreadyInPk =
                    isPkActive && pkParticipants.some((p) => p.uid === cand.uid && p.joined);
                  return (
                    <div
                      key={cand.uid}
                      className="p-2 rounded-2xl option-card flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StudioAvatar
                          src={cand.avatar}
                          alt={cand.name}
                          fallbackLabel={cand.name}
                          className="w-8 h-8 rounded-full object-cover ring-2 ring-[#F4C96B] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-extrabold text-[#FBF6EF] truncate">
                            {cand.name}
                          </p>
                          <p className="text-[9px] font-mono-tabular font-bold text-[#D6C2AA] truncate">
                            ID: {cand.publicId} · {cand.viewerCount || 1} live
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={sendingPkInvite || alreadyInPk}
                        onClick={() => onSend1v1ToCandidate(cand)}
                        className="px-3.5 py-1.5 rounded-full pill-gradient-active text-[10px] font-extrabold shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {alreadyInPk ? 'In PK' : 'Play'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          /* OFFICIAL PK TAB (15 / 30 min + Opponent ID + PK Date + PK Time + Send Request) */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSendOfficialPk({
                opponentId: officialOpponentId,
                pkDate: officialDate,
                pkTime: officialTime,
                selectedHostUid: selectedOfficialHostUid || pkCandidates[0]?.uid || '',
              });
            }}
            className="flex-1 flex flex-col justify-between pt-2 space-y-2.5 overflow-y-auto no-scrollbar"
          >
            <div className="space-y-2.5">
              <div className="space-y-1">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]">
                  Duration (15 or 30 min)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {([15, 30] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeOfficialMins(m)}
                      className={`py-2 rounded-xl font-mono-tabular text-[10.5px] font-extrabold transition cursor-pointer ${
                        pkOfficialMins === m ? 'option-card-active' : 'option-card'
                      }`}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label
                    htmlFor="officialOpponentIdInput"
                    className="block text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]"
                  >
                    Opponent Creator ID
                  </label>
                  <input
                    id="officialOpponentIdInput"
                    type="text"
                    value={officialOpponentId}
                    onChange={(e) => setOfficialOpponentId(e.target.value)}
                    placeholder="123456 or UID"
                    className="w-full rounded-xl option-card px-2.5 py-2 text-xs font-mono-tabular font-extrabold tracking-wider text-[#FBF6EF] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="officialPkHostSelect"
                    className="block text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]"
                  >
                    Live Host (Opt)
                  </label>
                  <select
                    id="officialPkHostSelect"
                    value={selectedOfficialHostUid}
                    onChange={(e) => setSelectedOfficialHostUid(e.target.value)}
                    className="w-full rounded-xl option-card px-2.5 py-2 text-[11px] font-extrabold text-[#FBF6EF] bg-[#281910] focus:outline-none"
                  >
                    <option value="">Use Opponent ID</option>
                    {pkCandidates.map((h) => (
                      <option key={h.uid} value={h.uid}>
                        {h.name} (ID: {h.publicId})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label
                    htmlFor="officialPkDate"
                    className="block text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]"
                  >
                    PK Date
                  </label>
                  <input
                    id="officialPkDate"
                    type="date"
                    value={officialDate}
                    onChange={(e) => setOfficialDate(e.target.value)}
                    required
                    className="w-full rounded-xl option-card px-2.5 py-2 text-[11px] font-mono-tabular font-bold text-[#FBF6EF] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="officialPkTime"
                    className="block text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]"
                  >
                    PK Time
                  </label>
                  <input
                    id="officialPkTime"
                    type="time"
                    value={officialTime}
                    onChange={(e) => setOfficialTime(e.target.value)}
                    required
                    className="w-full rounded-xl option-card px-2.5 py-2 text-[11px] font-mono-tabular font-bold text-[#FBF6EF] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={sendingPkInvite}
              className="w-full py-2.5 rounded-2xl pill-gradient-active text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {sendingPkInvite ? 'Sending Request...' : 'Send Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   7. VIEWER SHEETS (Menu 8-Action, Quality, Games, Report, Block)
   ============================================================================ */
export type ViewerSheetKind =
  | null
  | 'menu'
  | 'quality'
  | 'games'
  | 'report'
  | 'share'
  | 'block'
  | 'gift';

interface ViewerMenuSheetProps {
  open: boolean;
  onClose: () => void;
  onOpenSubSheet: (kind: ViewerSheetKind) => void;
  onOpenEmojis: () => void;
  onNotInterested: () => void;
  onMinimize: () => void;
}

export const StudioViewerMenuSheet: React.FC<ViewerMenuSheetProps> = ({
  open,
  onClose,
  onOpenSubSheet,
  onOpenEmojis,
  onNotInterested,
  onMinimize,
}) => {
  if (!open) return null;

  const actions = [
    { id: 'games', label: 'Games', icon: Gamepad2, onClick: () => onOpenSubSheet('games') },
    { id: 'report', label: 'Report', icon: Flag, onClick: () => onOpenSubSheet('report') },
    { id: 'emojis', label: 'Emojis', icon: Smile, onClick: onOpenEmojis },
    { id: 'share', label: 'Share', icon: Share2, onClick: () => onOpenSubSheet('share') },
    {
      id: 'quality',
      label: 'Live Quality',
      icon: SlidersHorizontal,
      onClick: () => onOpenSubSheet('quality'),
    },
    { id: 'notint', label: 'Not Interested', icon: Ban, onClick: onNotInterested },
    { id: 'block', label: 'Block', icon: UserX, onClick: () => onOpenSubSheet('block') },
    { id: 'min', label: 'Minimize', icon: Minimize2, onClick: onMinimize },
  ];

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-[30px] sheet-surface p-4 space-y-3"
      >
        <div className="w-10 h-1 rounded-full bg-[#E6B84C]/30 mx-auto -mt-1" />
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              Viewer Menu
            </h3>
            <p className="text-[10px] font-bold text-[#D6C2AA]">
              Games, quality, minimize, reactions &amp; actions
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Viewer Menu"
            className="w-8 h-8 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 pt-1">
          {actions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="option-card py-2.5 px-1.5 rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="w-9 h-9 rounded-xl pill-gradient-active flex items-center justify-center">
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-[9.5px] font-extrabold text-[#FBF6EF] leading-tight text-center">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const StudioViewerQualitySheet: React.FC<{
  open: boolean;
  onClose: () => void;
  selectedQualityId: string;
  onSelectQuality: (id: string, label: string) => void;
}> = ({ open, onClose, selectedQualityId, onSelectQuality }) => {
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-[30px] sheet-surface p-4 space-y-3"
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#E6B84C]/20">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              Live Quality
            </h3>
            <p className="text-[10px] font-bold text-[#D6C2AA]">
              Choose stream resolution &amp; clarity
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {VIEWER_QUALITY_PRESETS.map((q) => {
            const active = q.id === selectedQualityId;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => onSelectQuality(q.id, q.label)}
                className={`p-3 rounded-2xl text-left transition cursor-pointer ${
                  active ? 'option-card-active' : 'option-card'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">{q.label}</span>
                  {active && <Check className="w-3 h-3" />}
                </div>
                <p className="text-[9.5px] font-bold opacity-85 mt-0.5">{q.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const StudioViewerGamesSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  onLaunchGame: (game: 'ludo' | 'chess') => void;
}> = ({ open, onClose, onLaunchGame }) => {
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-[30px] sheet-surface p-4 space-y-2.5 max-h-[68%] overflow-y-auto no-scrollbar"
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#E6B84C]/20">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              Live Games
            </h3>
            <p className="text-[10px] font-bold text-[#D6C2AA]">
              Launch LUDO or CHESS during the live stream
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-3 rounded-2xl option-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl pill-gradient-active flex items-center justify-center shrink-0">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="2" y="2" width="9" height="9" rx="2" fill="#FAF7F2" />
                <rect x="13" y="2" width="9" height="9" rx="2" fill="#E6D37E" />
                <rect x="2" y="13" width="9" height="9" rx="2" fill="#E6D37E" />
                <rect x="13" y="13" width="9" height="9" rx="2" fill="#FAF7F2" />
                <circle cx="12" cy="12" r="2.6" fill="#1A0E07" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold tracking-wide text-[#FBF6EF] uppercase truncate">
                LUDO
              </p>
              <p className="text-[10px] font-bold text-[#D6C2AA] truncate">
                Roll dice, race tokens &amp; win rewards
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onLaunchGame('ludo')}
            className="px-4 py-2 rounded-2xl pill-gradient-active text-xs font-extrabold shrink-0 cursor-pointer"
          >
            Play
          </button>
        </div>

        <div className="p-3 rounded-2xl option-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl pill-gradient-active flex items-center justify-center shrink-0">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M8 20H16M10 20L11 14L8.5 11.5C7.5 10.5 8 8.5 9.5 8L10.5 5L13 6.5L15 5L15.5 8.5C17 9.5 16.5 12 15 13L14.5 14L15.5 20"
                  stroke="#FAF7F2"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="11.2" cy="9.2" r="1" fill="#E6D37E" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold tracking-wide text-[#FBF6EF] uppercase truncate">
                CHESS
              </p>
              <p className="text-[10px] font-bold text-[#D6C2AA] truncate">
                Tactical board challenge during live
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onLaunchGame('chess')}
            className="px-4 py-2 rounded-2xl pill-gradient-active text-xs font-extrabold shrink-0 cursor-pointer"
          >
            Play
          </button>
        </div>
      </div>
    </div>
  );
};

export const StudioViewerReportSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  hostName: string;
  onSubmitReport: (reason: string) => void;
}> = ({ open, onClose, hostName, onSubmitReport }) => {
  const [selected, setSelected] = useState<string>(STREAM_REPORT_REASONS[0]);
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-[30px] sheet-surface p-4 space-y-3"
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#E6B84C]/20">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              Report Live Stream
            </h3>
            <p className="text-[10px] font-bold text-[#D6C2AA]">
              Select a reason to report {hostName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {STREAM_REPORT_REASONS.map((reason) => (
            <button
              key={reason}
              type="button"
              onClick={() => setSelected(reason)}
              className={`p-2.5 rounded-2xl text-left text-[11px] font-extrabold transition cursor-pointer ${
                selected === reason ? 'option-card-active' : 'option-card'
              }`}
            >
              {reason}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onSubmitReport(selected)}
          className="w-full py-2.5 rounded-2xl pill-gradient-active text-xs font-extrabold uppercase tracking-wider cursor-pointer"
        >
          Submit Report
        </button>
      </div>
    </div>
  );
};

export const StudioViewerBlockSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  hostName: string;
  onConfirmBlock: () => void;
}> = ({ open, onClose, hostName, onConfirmBlock }) => {
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-[#120B07]/60 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-[30px] sheet-surface p-4 space-y-3"
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#E6B84C]/20">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              Block Creator
            </h3>
            <p className="text-[10px] font-bold text-[#D6C2AA]">
              {hostName} will no longer appear in your live feed
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 rounded-2xl option-card text-xs font-extrabold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirmBlock}
            className="py-2.5 rounded-2xl pill-gradient-active text-xs font-extrabold cursor-pointer"
          >
            Block User
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   8. ALL VIEWERS MODAL
   ============================================================================ */
interface ViewersModalProps {
  open: boolean;
  onClose: () => void;
  viewersTotal: number;
  allViewers: StudioPersonProfile[];
  followedUids: string[];
  onToggleFollowViewer: (v: StudioPersonProfile) => void;
}

export const StudioViewersModal: React.FC<ViewersModalProps> = ({
  open,
  onClose,
  viewersTotal,
  allViewers,
  followedUids,
  onToggleFollowViewer,
}) => {
  if (!open) return null;
  const visible = allViewers.filter((v) => !v.blocked);

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-50 bg-[#120B07]/70 backdrop-blur-sm flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full h-[62%] rounded-t-[30px] sheet-surface p-4 flex flex-col justify-between"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-[#E6B84C]/20 shrink-0">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#D6C2AA]">
              All Viewers
            </h3>
            <p className="text-[10px] font-mono-tabular font-bold text-[#D6C2AA]">
              {viewersTotal.toLocaleString()} watching
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Viewers"
            className="w-8 h-8 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-[#E6B84C]/15 py-1">
          {visible.length === 0 ? (
            <div className="rounded-2xl option-card p-5 mt-3 text-center space-y-1">
              <Users className="w-5 h-5 text-[#D6C2AA] mx-auto" />
              <p className="text-xs font-extrabold text-[#FBF6EF]">Waiting for Viewers</p>
              <p className="text-[10.5px] font-bold text-[#D6C2AA]">
                Share your live link so viewers can join your live stream.
              </p>
            </div>
          ) : (
            visible.map((v) => {
              const isFollowed = followedUids.includes(v.uid);
              return (
                <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <StudioAvatar
                      src={v.avatar}
                      alt={v.name}
                      fallbackLabel={v.name}
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-[#F4C96B] shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-[#FBF6EF] truncate block">
                        {v.name}
                      </span>
                      <span className="text-[9.5px] font-mono-tabular font-bold text-[#D6C2AA]">
                        ID: {v.userId} · {v.idLevel}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFollowViewer(v)}
                    className={`px-3.5 py-1.5 rounded-full text-[10px] font-extrabold shrink-0 cursor-pointer ${
                      isFollowed
                        ? 'option-card border-[#E6B84C]/50 text-[#F4C96B]'
                        : 'pill-gradient-active'
                    }`}
                  >
                    {isFollowed ? 'Following' : 'Follow'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   9. OFFICIAL PK & 1V1 PK REQUEST POP-UP WINDOW
      Displays: "Official PK Request" (or "1V1 PK Request"), Date/Time,
      Accept | Reject | Send Message
   ============================================================================ */
export interface PkPopupData {
  inviteId?: string | null;
  type: '1v1' | 'official';
  badgeLabel: string;
  challengerName: string;
  challengerAvatar: string;
  challengerUid: string;
  challengerPublicId: string;
  opponentName: string;
  opponentUid: string;
  opponentPublicId: string;
  opponentAvatar: string;
  opponentPhoto: string;
  durationMin: number;
  scheduledLabel?: string;
}

interface PkRequestPopupModalProps {
  popup: PkPopupData | null;
  onAccept: (popup: PkPopupData) => void;
  onReject: (popup: PkPopupData) => void;
  onSendMessage: (popup: PkPopupData, text: string) => void;
}

export const StudioPkRequestPopupModal: React.FC<PkRequestPopupModalProps> = ({
  popup,
  onAccept,
  onReject,
  onSendMessage,
}) => {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');

  if (!popup) return null;

  const isOfficial = popup.type === 'official';

  return (
    <div className="absolute inset-0 z-50 bg-[#120B07]/82 backdrop-blur-md flex items-center justify-center p-5">
      <div className="cs-sheet-enter w-full max-w-xs rounded-[28px] sheet-surface border-2 border-[#E6B84C]/45 p-5 space-y-3.5 text-center shadow-2xl">
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full option-card text-[9.5px] font-mono-tabular font-extrabold text-[#D6C2AA]">
          <Swords className="w-3 h-3 text-[#F4C96B]" />
          <span>{popup.badgeLabel}</span>
        </span>

        <div className="w-16 h-16 mx-auto rounded-full avatar-gold-ring overflow-hidden bg-[#120B07]">
          <StudioAvatar
            src={popup.challengerAvatar}
            alt={popup.challengerName}
            fallbackLabel={popup.challengerName}
            className="w-full h-full rounded-full object-cover"
          />
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-extrabold text-[#FBF6EF]">
            {isOfficial ? 'Official PK Request' : '1V1 PK Request'}
          </h3>
          <p className="text-[11.5px] font-bold text-[#D6C2AA]">
            {popup.challengerName} → {popup.opponentName} · {popup.durationMin} min
          </p>
          {popup.scheduledLabel && (
            <p className="inline-block px-2.5 py-1 rounded-full bg-[#281910] border border-[#E6B84C]/45 text-[10px] font-mono-tabular font-extrabold text-[#F6D365]">
              📅 {popup.scheduledLabel}
            </p>
          )}
        </div>

        {replyOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!replyText.trim()) return;
              onSendMessage(popup, replyText.trim());
              setReplyText('');
              setReplyOpen(false);
            }}
            className="flex items-center gap-1.5 pt-1"
          >
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Message ${popup.challengerName}...`}
              autoFocus
              className="flex-1 min-w-0 rounded-xl option-card px-2.5 py-2 text-xs font-bold text-[#FBF6EF] placeholder-[#D6C2AA]/65 focus:outline-none text-left"
            />
            <button
              type="submit"
              className="w-8 h-8 rounded-xl pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Send Quick Reply"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setReplyOpen(false);
              onReject(popup);
            }}
            className="py-2.5 rounded-2xl option-card text-xs font-extrabold text-[#FBF6EF] cursor-pointer"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => {
              setReplyOpen(false);
              onAccept(popup);
            }}
            className="py-2.5 rounded-2xl pill-gradient-active text-xs font-extrabold cursor-pointer"
          >
            Accept
          </button>
        </div>

        <button
          type="button"
          onClick={() => setReplyOpen((v) => !v)}
          className="w-full py-2.5 rounded-2xl option-card text-xs font-extrabold text-[#D6C2AA] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>{replyOpen ? 'Hide Message Box' : 'Send Message'}</span>
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
   10. END LIVE STREAM CONFIRMATION & SUMMARY MODAL
   ============================================================================ */
interface EndLiveModalProps {
  open: boolean;
  ended: boolean;
  viewersTotal: number;
  beansTotal: number;
  onCancel: () => void;
  onConfirmEnd: () => void;
  onBackToPreLive: () => void;
  onExitStudio: () => void;
}

export const StudioEndLiveModal: React.FC<EndLiveModalProps> = ({
  open,
  ended,
  viewersTotal,
  beansTotal,
  onCancel,
  onConfirmEnd,
  onBackToPreLive,
  onExitStudio,
}) => {
  if (!open) return null;

  return (
    <div className="absolute inset-0 z-50 bg-[#120B07]/82 backdrop-blur-md flex items-center justify-center p-5">
      <div className="cs-sheet-enter w-full max-w-xs rounded-[28px] sheet-surface border-2 border-[#E6B84C]/45 p-5 space-y-4 text-center shadow-2xl">
        <div className="w-12 h-12 mx-auto rounded-2xl pill-gradient-active flex items-center justify-center">
          <Power className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-extrabold text-[#FBF6EF]">
            {ended ? 'Live Ended' : 'End Live Stream?'}
          </h3>
          <p className="text-[11px] font-mono-tabular font-bold text-[#D6C2AA]">
            Viewers: {viewersTotal.toLocaleString()} · Beans: {beansTotal.toLocaleString()}
          </p>
        </div>

        {!ended ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="py-2.5 rounded-2xl option-card text-xs font-extrabold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirmEnd}
              className="py-2.5 rounded-2xl pill-gradient-active text-xs font-extrabold cursor-pointer"
            >
              End Live
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBackToPreLive}
              className="w-full py-2.5 rounded-2xl pill-gradient-active text-xs font-extrabold cursor-pointer"
            >
              Back to Pre-Live
            </button>
            <button
              type="button"
              onClick={onExitStudio}
              className="w-full py-2 rounded-2xl option-card text-xs font-extrabold cursor-pointer"
            >
              Close Studio
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   11. DIAMOND WALLET & STARTER TIER POLICY SHEET
   ============================================================================ */
export const StudioDiamondShopModal: React.FC<{
  open: boolean;
  onClose: () => void;
  effectiveDiamonds: number;
}> = ({ open, onClose, effectiveDiamonds }) => {
  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-50 bg-[#120B07]/75 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-[30px] sheet-surface p-4 space-y-3 shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-[#E6B84C]/30 mx-auto" />
        <div className="flex items-center justify-between">
          <div>
            <span className="px-2 py-0.5 rounded-full option-card text-[9px] font-extrabold text-[#D6C2AA] uppercase">
              MEEi WALLET · +18% GST
            </span>
            <h4 className="text-sm font-extrabold text-[#FBF6EF] mt-0.5">
              Balance &amp; Verified Packages
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Wallet"
            className="w-8 h-8 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-2xl pill-gradient-active px-3.5 py-2.5 flex items-center justify-between">
          <span className="text-xs font-extrabold">Verified Diamond Balance</span>
          <span className="font-mono-tabular text-sm font-extrabold flex items-center gap-1.5">
            <Gem className="w-4 h-4" />
            <span>{effectiveDiamonds.toLocaleString()}</span>
          </span>
        </div>

        <div className="rounded-2xl option-card px-3.5 py-2.5 text-[11px] leading-relaxed">
          <p className="font-extrabold text-[#FBF6EF]">Starter Tier Security Policy</p>
          <p className="text-[#D6C2AA] mt-0.5">
            Unverified top-ups are disabled inside Creator Studio until server-verified billing
            webhooks are connected. Existing balances and the one-time 2,500 Starter Diamonds remain
            preserved.
          </p>
        </div>

        <div className="space-y-2 max-h-[34vh] overflow-y-auto no-scrollbar">
          {DIAMOND_PACKS.map((pack) => {
            const gst = calculateWithGst(pack.baseInr);
            const coins = pack.diamonds + pack.bonusDiamonds;
            return (
              <div
                key={pack.id}
                className="rounded-2xl option-card p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#FBF6EF] font-mono-tabular">
                    💎 {coins.toLocaleString()} · {pack.label}
                  </div>
                  <p className="text-[10px] text-[#D6C2AA] font-mono-tabular mt-0.5">
                    Service ₹{gst.baseAmount.toLocaleString('en-IN')} + 18% GST ₹
                    {gst.gstAmount.toLocaleString('en-IN')} (Total ₹
                    {gst.totalAmount.toLocaleString('en-IN')})
                  </p>
                </div>
                <button
                  type="button"
                  disabled
                  title="Server billing webhook required"
                  className="px-2.5 py-1.5 rounded-xl bg-[#120B07] border border-[#E6B84C]/25 text-[#D6C2AA] text-[10px] font-bold shrink-0 cursor-not-allowed"
                >
                  Billing Req
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

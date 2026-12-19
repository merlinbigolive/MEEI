import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteGameAudioSignal,
  GameAudioSignalRecord,
  sendGameAudioSignal,
  subscribeToIncomingGameAudioSignals,
} from '../firebase';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface AudioPeerEntry {
  pc: RTCPeerConnection;
  remoteStream: MediaStream;
  pendingIce: RTCIceCandidateInit[];
  remoteDescSet: boolean;
  audioEl: HTMLAudioElement;
  dataChannel: RTCDataChannel | null;
}

export interface LudoAudioChatState {
  isJoined: boolean;
  isJoining: boolean;
  isMicMuted: boolean;
  isSpeakerMuted: boolean;
  errorMsg: string | null;
  connectedPeerUids: string[];
  speakingUids: Record<string, boolean>;
  mutedPeerUids: Record<string, boolean>;
  peerMicEnabled: Record<string, boolean>;
  joinAudio: () => Promise<boolean>;
  leaveAudio: () => void;
  toggleMic: () => void;
  toggleSpeaker: () => void;
  togglePeerMute: (peerUid: string) => void;
}

interface UseLudoAudioChatParams {
  enabled: boolean;
  matchId: string | null;
  myUid: string | null;
  peerUids: string[];
}

export function useLudoAudioChat({
  enabled,
  matchId,
  myUid,
  peerUids,
}: UseLudoAudioChatParams): LudoAudioChatState {
  const [isJoined, setIsJoined] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connectedPeerUids, setConnectedPeerUids] = useState<string[]>([]);
  const [speakingUids, setSpeakingUids] = useState<Record<string, boolean>>({});
  const [mutedPeerUids, setMutedPeerUids] = useState<Record<string, boolean>>({});
  const [peerMicEnabled, setPeerMicEnabled] = useState<Record<string, boolean>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, AudioPeerEntry>>(new Map());
  const processedSignalIdsRef = useRef<Set<string>>(new Set());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analysersRef = useRef<Map<string, AnalyserNode>>(new Map());
  const isSpeakerMutedRef = useRef(false);
  isSpeakerMutedRef.current = isSpeakerMuted;
  const mutedPeerUidsRef = useRef<Record<string, boolean>>({});
  mutedPeerUidsRef.current = mutedPeerUids;
  const isJoinedRef = useRef(false);
  isJoinedRef.current = isJoined;
  const isMicMutedRef = useRef(false);
  isMicMutedRef.current = isMicMuted;

  const cleanPeerUids = useMemo(
    () =>
      Array.from(
        new Set(peerUids.filter((u) => Boolean(u) && u !== myUid && !u.startsWith('bot_')))
      ).sort(),
    [peerUids, myUid]
  );
  const cleanPeerUidsKey = cleanPeerUids.join('|');

  const syncConnectedPeers = useCallback(() => {
    const active: string[] = [];
    peersRef.current.forEach((entry, uid) => {
      if (
        entry.pc.connectionState === 'connected' ||
        entry.pc.iceConnectionState === 'connected' ||
        entry.pc.iceConnectionState === 'completed'
      ) {
        active.push(uid);
      }
    });
    setConnectedPeerUids(active);
  }, []);

  const closePeerEntry = useCallback((peerUid: string, sendHangup = false) => {
    const entry = peersRef.current.get(peerUid);
    if (!entry) return;
    peersRef.current.delete(peerUid);
    analysersRef.current.delete(peerUid);
    try {
      entry.dataChannel?.close();
    } catch {
      // ignore
    }
    try {
      entry.audioEl.pause();
      entry.audioEl.srcObject = null;
      entry.audioEl.remove();
    } catch {
      // ignore
    }
    try {
      entry.pc.close();
    } catch {
      // ignore
    }
    if (sendHangup && matchId && myUid) {
      void sendGameAudioSignal({
        matchId,
        fromUid: myUid,
        toUid: peerUid,
        kind: 'hangup',
      }).catch(() => {});
    }
  }, [matchId, myUid]);

  const teardownAll = useCallback(
    (notifyPeers: boolean) => {
      Array.from(peersRef.current.keys()).forEach((peerUid) => {
        closePeerEntry(peerUid, notifyPeers);
      });
      processedSignalIdsRef.current.clear();
      analysersRef.current.clear();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        localStreamRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      setConnectedPeerUids((prev) => (prev.length === 0 ? prev : []));
      setSpeakingUids((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      setPeerMicEnabled((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    },
    [closePeerEntry]
  );

  const broadcastMicState = useCallback((micOn: boolean) => {
    const payload = JSON.stringify({ micOn });
    peersRef.current.forEach((entry) => {
      if (entry.dataChannel && entry.dataChannel.readyState === 'open') {
        try {
          entry.dataChannel.send(payload);
        } catch {
          // ignore
        }
      }
    });
  }, []);

  const attachAnalyser = useCallback((key: string, stream: MediaStream) => {
    try {
      if (typeof AudioContext === 'undefined') return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analysersRef.current.set(key, analyser);
    } catch {
      // Non-fatal: speaking ring simply unavailable
    }
  }, []);

  const bindDataChannel = useCallback((peerUid: string, dc: RTCDataChannel) => {
    dc.onopen = () => {
      const micOnNow = isJoinedRef.current && !isMicMutedRef.current;
      try {
        dc.send(JSON.stringify({ micOn: micOnNow }));
      } catch {
        // ignore
      }
    };
    dc.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as { micOn?: boolean };
        if (typeof parsed.micOn === 'boolean') {
          setPeerMicEnabled((prev) => ({ ...prev, [peerUid]: Boolean(parsed.micOn) }));
        }
      } catch {
        // ignore
      }
    };
  }, []);

  const sendOfferToPeer = useCallback(
    async (peerUid: string, entry: AudioPeerEntry) => {
      if (!matchId || !myUid) return;
      try {
        if (entry.pc.signalingState !== 'stable') return;
        const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
        if (peersRef.current.get(peerUid) !== entry) return;
        await entry.pc.setLocalDescription(offer);
        await sendGameAudioSignal({
          matchId,
          fromUid: myUid,
          toUid: peerUid,
          kind: 'offer',
          sdpType: offer.type,
          sdp: offer.sdp,
        });
      } catch {
        // ignore transient negotiation errors
      }
    },
    [matchId, myUid]
  );

  const ensurePeerEntry = useCallback(
    (peerUid: string): AudioPeerEntry | null => {
      if (!matchId || !myUid || typeof RTCPeerConnection === 'undefined') return null;
      const existing = peersRef.current.get(peerUid);
      if (existing && existing.pc.signalingState !== 'closed') {
        return existing;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const remoteStream = new MediaStream();
      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.setAttribute('playsinline', 'true');
      audioEl.muted = isSpeakerMutedRef.current || Boolean(mutedPeerUidsRef.current[peerUid]);
      audioEl.srcObject = remoteStream;
      audioEl.style.display = 'none';
      document.body.appendChild(audioEl);

      const entry: AudioPeerEntry = {
        pc,
        remoteStream,
        pendingIce: [],
        remoteDescSet: false,
        audioEl,
        dataChannel: null,
      };
      peersRef.current.set(peerUid, entry);

      if (myUid < peerUid) {
        try {
          const dc = pc.createDataChannel('mic-state');
          entry.dataChannel = dc;
          bindDataChannel(peerUid, dc);
        } catch {
          // ignore
        }
      }

      pc.ondatachannel = (ev) => {
        if (ev.channel.label === 'mic-state') {
          entry.dataChannel = ev.channel;
          bindDataChannel(peerUid, ev.channel);
        }
      };

      // Attach local mic track if available, otherwise set up receive-ready audio transceiver
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      } else if (myUid < peerUid && typeof pc.addTransceiver === 'function') {
        try {
          pc.addTransceiver('audio', { direction: 'recvonly' });
        } catch {
          // ignore
        }
      }

      pc.ontrack = (ev) => {
        ev.streams?.[0]?.getTracks().forEach((t) => {
          if (!remoteStream.getTracks().some((x) => x.id === t.id)) {
            remoteStream.addTrack(t);
          }
        });
        if (!remoteStream.getTracks().some((x) => x.id === ev.track.id)) {
          remoteStream.addTrack(ev.track);
        }
        audioEl.srcObject = remoteStream;
        audioEl.muted = isSpeakerMutedRef.current || Boolean(mutedPeerUidsRef.current[peerUid]);
        void audioEl.play().catch(() => {});
        attachAnalyser(peerUid, remoteStream);
        syncConnectedPeers();
      };

      pc.onicecandidate = (ev) => {
        if (!ev.candidate) return;
        void sendGameAudioSignal({
          matchId,
          fromUid: myUid,
          toUid: peerUid,
          kind: 'ice',
          candidate: ev.candidate.candidate,
          sdpMid: ev.candidate.sdpMid,
          sdpMLineIndex: ev.candidate.sdpMLineIndex,
        }).catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        syncConnectedPeers();
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeerEntry(peerUid, false);
          syncConnectedPeers();
        }
      };

      pc.oniceconnectionstatechange = () => {
        syncConnectedPeers();
      };

      return entry;
    },
    [matchId, myUid, attachAnalyser, bindDataChannel, closePeerEntry, syncConnectedPeers]
  );

  const joinAudio = useCallback(async (): Promise<boolean> => {
    if (!enabled || !matchId || !myUid) return false;
    if (isJoined && localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
      setIsMicMuted(false);
      broadcastMicState(true);
      return true;
    }
    if (isJoining) return false;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Audio chat is not supported on this browser.');
      return false;
    }
    setErrorMsg(null);
    setIsJoining(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStreamRef.current = stream;
      setIsMicMuted(false);
      attachAnalyser(myUid, stream);
      setIsJoined(true);

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length > 0) {
        const track = audioTracks[0];
        peersRef.current.forEach((entry, peerUid) => {
          const transceivers = entry.pc.getTransceivers?.() || [];
          const audioTransceiver = transceivers.find(
            (t) => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio'
          );
          if (audioTransceiver) {
            if (audioTransceiver.direction === 'recvonly') {
              audioTransceiver.direction = 'sendrecv';
            } else if (audioTransceiver.direction === 'inactive') {
              audioTransceiver.direction = 'sendonly';
            }
            void audioTransceiver.sender.replaceTrack(track).catch(() => {});
          } else {
            entry.pc.addTrack(track, stream);
          }
          void sendOfferToPeer(peerUid, entry);
        });
      }
      broadcastMicState(true);
      return true;
    } catch {
      setErrorMsg('Allow microphone permission to talk in Ludo.');
      return false;
    } finally {
      setIsJoining(false);
    }
  }, [enabled, matchId, myUid, isJoining, isJoined, attachAnalyser, broadcastMicState, sendOfferToPeer]);

  const leaveAudio = useCallback(() => {
    teardownAll(true);
    setIsJoined(false);
    setIsMicMuted(false);
    setErrorMsg(null);
  }, [teardownAll]);

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMicMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMicMuted(nextMuted);
    broadcastMicState(!nextMuted);
  }, [isMicMuted, broadcastMicState]);

  const toggleSpeaker = useCallback(() => {
    const nextMuted = !isSpeakerMuted;
    setIsSpeakerMuted(nextMuted);
    peersRef.current.forEach((entry, pUid) => {
      entry.audioEl.muted = nextMuted || Boolean(mutedPeerUidsRef.current[pUid]);
      if (!nextMuted && !mutedPeerUidsRef.current[pUid]) {
        void entry.audioEl.play().catch(() => {});
      }
    });
  }, [isSpeakerMuted]);

  const togglePeerMute = useCallback((peerUid: string) => {
    setMutedPeerUids((prev) => {
      const nextVal = !prev[peerUid];
      const next = { ...prev, [peerUid]: nextVal };
      const entry = peersRef.current.get(peerUid);
      if (entry) {
        entry.audioEl.muted = isSpeakerMutedRef.current || nextVal;
        if (!nextVal && !isSpeakerMutedRef.current) {
          void entry.audioEl.play().catch(() => {});
        }
      }
      return next;
    });
  }, []);

  // Tear down automatically when disabled or match changes
  useEffect(() => {
    if (enabled && matchId && myUid) return;
    teardownAll(false);
    setIsJoined(false);
    setIsMicMuted(false);
    setErrorMsg(null);
  }, [enabled, matchId, myUid, teardownAll]);

  // Always clean up on unmount
  useEffect(() => {
    return () => {
      teardownAll(false);
    };
  }, [teardownAll]);

  // Establish full-mesh connections with all peers in the Ludo match automatically
  useEffect(() => {
    if (!enabled || !matchId || !myUid) return;

    const desired = new Set(cleanPeerUids);
    Array.from(peersRef.current.keys()).forEach((peerUid) => {
      if (!desired.has(peerUid)) {
        closePeerEntry(peerUid, true);
      }
    });

    cleanPeerUids.forEach((peerUid) => {
      const alreadyExists = peersRef.current.has(peerUid);
      const entry = ensurePeerEntry(peerUid);
      if (!entry || alreadyExists) return;

      // Deterministic offerer rule prevents WebRTC offer glare in 4-player rooms
      if (myUid < peerUid) {
        void sendOfferToPeer(peerUid, entry);
      }
    });
  }, [enabled, matchId, myUid, cleanPeerUidsKey, cleanPeerUids, ensurePeerEntry, closePeerEntry, sendOfferToPeer]);

  // Subscribe to incoming WebRTC signals from Firestore
  useEffect(() => {
    if (!enabled || !matchId || !myUid) return;

    const handleSignal = async (sig: GameAudioSignalRecord) => {
      if (processedSignalIdsRef.current.has(sig.signalId)) return;
      processedSignalIdsRef.current.add(sig.signalId);

      try {
        if (sig.kind === 'hangup') {
          closePeerEntry(sig.fromUid, false);
          syncConnectedPeers();
          return;
        }

        const entry = ensurePeerEntry(sig.fromUid);
        if (!entry) return;

        if (sig.kind === 'offer' && sig.sdp) {
          const polite = myUid > sig.fromUid;
          if (entry.pc.signalingState !== 'stable') {
            if (!polite) {
              return;
            }
            await entry.pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
          }
          await entry.pc.setRemoteDescription(
            new RTCSessionDescription({ type: 'offer', sdp: sig.sdp })
          );
          entry.remoteDescSet = true;
          while (entry.pendingIce.length > 0) {
            const cand = entry.pendingIce.shift();
            if (cand) {
              await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
          }
          if (localStreamRef.current) {
            const existingTracks = new Set(
              entry.pc.getSenders().map((s) => s.track?.id).filter(Boolean)
            );
            localStreamRef.current.getAudioTracks().forEach((track) => {
              if (!existingTracks.has(track.id)) {
                const audioTransceiver = entry.pc
                  .getTransceivers?.()
                  .find((t) => t.receiver?.track?.kind === 'audio');
                if (audioTransceiver) {
                  if (audioTransceiver.direction === 'recvonly') {
                    audioTransceiver.direction = 'sendrecv';
                  }
                  void audioTransceiver.sender.replaceTrack(track).catch(() => {});
                } else {
                  entry.pc.addTrack(track, localStreamRef.current!);
                }
              }
            });
          }
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          await sendGameAudioSignal({
            matchId,
            fromUid: myUid,
            toUid: sig.fromUid,
            kind: 'answer',
            sdpType: answer.type,
            sdp: answer.sdp,
          });
        } else if (sig.kind === 'answer' && sig.sdp) {
          if (entry.pc.signalingState === 'have-local-offer') {
            await entry.pc.setRemoteDescription(
              new RTCSessionDescription({ type: 'answer', sdp: sig.sdp })
            );
            entry.remoteDescSet = true;
            while (entry.pendingIce.length > 0) {
              const cand = entry.pendingIce.shift();
              if (cand) {
                await entry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              }
            }
          }
        } else if (sig.kind === 'ice' && sig.candidate) {
          const iceInit: RTCIceCandidateInit = {
            candidate: sig.candidate,
            sdpMid: sig.sdpMid ?? undefined,
            sdpMLineIndex: sig.sdpMLineIndex ?? undefined,
          };
          if (entry.remoteDescSet) {
            await entry.pc.addIceCandidate(new RTCIceCandidate(iceInit)).catch(() => {});
          } else {
            entry.pendingIce.push(iceInit);
          }
        }
      } catch {
        // ignore transient signaling races
      } finally {
        void deleteGameAudioSignal(matchId, sig.signalId);
      }
    };

    const unsub = subscribeToIncomingGameAudioSignals(matchId, myUid, (signals) => {
      signals.forEach((sig) => {
        void handleSignal(sig);
      });
    });

    return () => unsub();
  }, [enabled, matchId, myUid, ensurePeerEntry, closePeerEntry, syncConnectedPeers]);

  // Lightweight speaking indicator sampling while match audio is active
  useEffect(() => {
    if (!enabled || !matchId || !myUid) return;
    const data = new Uint8Array(64);
    const timer = window.setInterval(() => {
      const next: Record<string, boolean> = {};
      analysersRef.current.forEach((analyser, uid) => {
        if (uid === myUid && (!isJoined || isMicMuted)) {
          next[uid] = false;
          return;
        }
        if (uid !== myUid && mutedPeerUidsRef.current[uid]) {
          next[uid] = false;
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        next[uid] = sum / data.length > 18;
      });
      setSpeakingUids(next);
    }, 220);
    return () => window.clearInterval(timer);
  }, [enabled, matchId, myUid, isJoined, isMicMuted]);

  return {
    isJoined,
    isJoining,
    isMicMuted,
    isSpeakerMuted,
    errorMsg,
    connectedPeerUids,
    speakingUids,
    mutedPeerUids,
    peerMicEnabled,
    joinAudio,
    leaveAudio,
    toggleMic,
    toggleSpeaker,
    togglePeerMute,
  };
}

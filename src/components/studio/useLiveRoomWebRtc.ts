import { useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteLiveRoomRtcSignal,
  LiveRoomRtcSignalRecord,
  sendLiveRoomRtcSignal,
  subscribeToIncomingLiveRoomRtcSignals,
} from '../../services/creatorStudioService';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface OutboundPeerEntry {
  pc: RTCPeerConnection;
  videoSender: RTCRtpSender | null;
  audioSender: RTCRtpSender | null;
  pendingIce: RTCIceCandidateInit[];
  remoteDescSet: boolean;
}

interface InboundPeerEntry {
  pc: RTCPeerConnection;
  stream: MediaStream;
  pendingIce: RTCIceCandidateInit[];
  remoteDescSet: boolean;
}

export interface RemoteAudioMetrics {
  level: number;
  bands: [number, number, number, number, number];
}

interface UseLiveRoomWebRtcParams {
  enabled: boolean;
  roomId: string;
  myUid: string;
  peerUids: string[];
  isHostPublisher: boolean;
  hostStream: MediaStream | null;
  isGuestPublisher: boolean;
  guestVideoStream: MediaStream | null;
  guestMicStream: MediaStream | null;
}

export function useLiveRoomWebRtc({
  enabled,
  roomId,
  myUid,
  peerUids,
  isHostPublisher,
  hostStream,
  isGuestPublisher,
  guestVideoStream,
  guestMicStream,
}: UseLiveRoomWebRtcParams) {
  const outboundRef = useRef<Map<string, OutboundPeerEntry>>(new Map());
  const inboundRef = useRef<Map<string, InboundPeerEntry>>(new Map());
  const processedSignalIdsRef = useRef<Set<string>>(new Set());

  const [remoteHostStream, setRemoteHostStream] = useState<MediaStream | null>(null);
  const [remoteGuestStreams, setRemoteGuestStreams] = useState<Record<string, MediaStream>>({});
  const [remoteGuestAudioMetrics, setRemoteGuestAudioMetrics] = useState<
    Record<string, RemoteAudioMetrics>
  >({});

  const hostVideoTrack =
    hostStream?.getVideoTracks().find((t) => t.readyState === 'live') || null;
  const hostAudioTrack =
    hostStream?.getAudioTracks().find((t) => t.readyState === 'live') || null;

  const guestVideoTrack =
    guestVideoStream?.getVideoTracks().find((t) => t.readyState === 'live') || null;
  const guestAudioTrack =
    guestMicStream?.getAudioTracks().find((t) => t.readyState === 'live') || null;

  const hostTracksRef = useRef<{
    video: MediaStreamTrack | null;
    audio: MediaStreamTrack | null;
  }>({ video: null, audio: null });
  hostTracksRef.current = { video: hostVideoTrack, audio: hostAudioTrack };

  const guestTracksRef = useRef<{
    video: MediaStreamTrack | null;
    audio: MediaStreamTrack | null;
  }>({ video: null, audio: null });
  guestTracksRef.current = { video: guestVideoTrack, audio: guestAudioTrack };

  const cleanPeerUids = useMemo(
    () =>
      Array.from(new Set(peerUids.filter((u) => Boolean(u) && u !== myUid))).sort(),
    [peerUids, myUid]
  );

  // Clean up all PeerConnections on disable or room/uid change
  useEffect(() => {
    if (enabled && roomId && myUid) return;
    outboundRef.current.forEach((entry) => {
      try {
        entry.pc.close();
      } catch {
        // ignore
      }
    });
    outboundRef.current.clear();

    inboundRef.current.forEach((entry) => {
      try {
        entry.pc.close();
      } catch {
        // ignore
      }
    });
    inboundRef.current.clear();
    processedSignalIdsRef.current.clear();
    setRemoteHostStream((prev) => (prev === null ? prev : null));
    setRemoteGuestStreams((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    setRemoteGuestAudioMetrics((prev) => (Object.keys(prev).length === 0 ? prev : {}));
  }, [enabled, roomId, myUid]);

  // Close any active PeerConnections on unmount so media sessions never leak
  useEffect(() => {
    const outbound = outboundRef.current;
    const inbound = inboundRef.current;
    const processed = processedSignalIdsRef.current;
    return () => {
      outbound.forEach((entry) => {
        try {
          entry.pc.close();
        } catch {
          // ignore
        }
      });
      outbound.clear();
      inbound.forEach((entry) => {
        try {
          entry.pc.close();
        } catch {
          // ignore
        }
      });
      inbound.clear();
      processed.clear();
    };
  }, []);

  // Manage Outbound PeerConnections ('host' and/or 'guest' publisher)
  useEffect(() => {
    if (!enabled || !roomId || !myUid || typeof RTCPeerConnection === 'undefined') {
      return;
    }

    const desiredKeys = new Set<string>();
    if (isHostPublisher) {
      cleanPeerUids.forEach((peerUid) => desiredKeys.add(`host:${peerUid}`));
    }
    if (isGuestPublisher) {
      cleanPeerUids.forEach((peerUid) => desiredKeys.add(`guest:${peerUid}`));
    }

    // Close stale outbound PeerConnections
    Array.from(outboundRef.current.entries()).forEach(([key, entry]) => {
      if (!desiredKeys.has(key)) {
        const sepIdx = key.indexOf(':');
        const streamRole = key.slice(0, sepIdx) as 'host' | 'guest';
        const peerUid = key.slice(sepIdx + 1);
        try {
          entry.pc.close();
        } catch {
          // ignore
        }
        outboundRef.current.delete(key);
        void sendLiveRoomRtcSignal({
          roomId,
          fromUid: myUid,
          toUid: peerUid,
          streamRole,
          kind: 'hangup',
        }).catch(() => {});
      }
    });

    // Open new outbound PeerConnections
    desiredKeys.forEach((key) => {
      if (outboundRef.current.has(key)) return;
      const sepIdx = key.indexOf(':');
      const streamRole = key.slice(0, sepIdx) as 'host' | 'guest';
      const peerUid = key.slice(sepIdx + 1);

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const videoTransceiver = pc.addTransceiver('video', { direction: 'sendonly' });
      const audioTransceiver = pc.addTransceiver('audio', { direction: 'sendonly' });

      const entry: OutboundPeerEntry = {
        pc,
        videoSender: videoTransceiver.sender,
        audioSender: audioTransceiver.sender,
        pendingIce: [],
        remoteDescSet: false,
      };
      outboundRef.current.set(key, entry);

      const initialTracks =
        streamRole === 'host' ? hostTracksRef.current : guestTracksRef.current;

      pc.onicecandidate = (ev) => {
        if (!ev.candidate) return;
        void sendLiveRoomRtcSignal({
          roomId,
          fromUid: myUid,
          toUid: peerUid,
          streamRole,
          kind: 'ice',
          candidate: ev.candidate.candidate,
          sdpMid: ev.candidate.sdpMid,
          sdpMLineIndex: ev.candidate.sdpMLineIndex,
        }).catch(() => {});
      };

      void (async () => {
        try {
          await Promise.all([
            videoTransceiver.sender.replaceTrack(initialTracks.video || null).catch(() => {}),
            audioTransceiver.sender.replaceTrack(initialTracks.audio || null).catch(() => {}),
          ]);
          if (outboundRef.current.get(key) !== entry) return;
          const offer = await pc.createOffer();
          if (outboundRef.current.get(key) !== entry) return;
          await pc.setLocalDescription(offer);
          await sendLiveRoomRtcSignal({
            roomId,
            fromUid: myUid,
            toUid: peerUid,
            streamRole,
            kind: 'offer',
            sdpType: offer.type,
            sdp: offer.sdp,
          });
        } catch {
          // ignore transient offer error
        }
      })();
    });
  }, [enabled, roomId, myUid, isHostPublisher, isGuestPublisher, cleanPeerUids]);

  // Seamlessly replace host outbound tracks without dropping connection
  useEffect(() => {
    if (!isHostPublisher) return;
    outboundRef.current.forEach((entry, key) => {
      if (!key.startsWith('host:')) return;
      if (entry.videoSender) {
        void entry.videoSender.replaceTrack(hostVideoTrack || null).catch(() => {});
      }
      if (entry.audioSender) {
        void entry.audioSender.replaceTrack(hostAudioTrack || null).catch(() => {});
      }
    });
  }, [isHostPublisher, hostVideoTrack, hostAudioTrack]);

  // Seamlessly replace guest outbound tracks (camera ON/OFF, front/rear flip, mic) without dropping connection
  useEffect(() => {
    if (!isGuestPublisher) return;
    outboundRef.current.forEach((entry, key) => {
      if (!key.startsWith('guest:')) return;
      if (entry.videoSender) {
        void entry.videoSender.replaceTrack(guestVideoTrack || null).catch(() => {});
      }
      if (entry.audioSender) {
        void entry.audioSender.replaceTrack(guestAudioTrack || null).catch(() => {});
      }
    });
  }, [isGuestPublisher, guestVideoTrack, guestAudioTrack]);

  // Subscribe to incoming WebRTC signals from Firestore
  useEffect(() => {
    if (!enabled || !roomId || !myUid || typeof RTCPeerConnection === 'undefined') {
      return;
    }

    const handleSignal = async (sig: LiveRoomRtcSignalRecord) => {
      if (processedSignalIdsRef.current.has(sig.signalId)) return;
      processedSignalIdsRef.current.add(sig.signalId);

      const key = `${sig.streamRole}:${sig.fromUid}`;

      try {
        if (sig.kind === 'hangup') {
          const existingIn = inboundRef.current.get(key);
          if (existingIn) {
            try {
              existingIn.pc.close();
            } catch {
              // ignore
            }
            inboundRef.current.delete(key);
          }
          if (sig.streamRole === 'host') {
            setRemoteHostStream(null);
          } else {
            setRemoteGuestStreams((prev) => {
              if (!prev[sig.fromUid]) return prev;
              const next = { ...prev };
              delete next[sig.fromUid];
              return next;
            });
          }
          return;
        }

        if (sig.kind === 'offer' && sig.sdp) {
          const existingIn = inboundRef.current.get(key);
          if (existingIn) {
            try {
              existingIn.pc.close();
            } catch {
              // ignore
            }
            inboundRef.current.delete(key);
          }

          const pc = new RTCPeerConnection(RTC_CONFIG);
          const mediaStream = new MediaStream();
          const inEntry: InboundPeerEntry = {
            pc,
            stream: mediaStream,
            pendingIce: [],
            remoteDescSet: false,
          };
          inboundRef.current.set(key, inEntry);

          pc.ontrack = (ev) => {
            const incomingTrack = ev.track;
            const publishStream = () => {
              const existingSameKind = mediaStream
                .getTracks()
                .filter((t) => t.kind === incomingTrack.kind && t.id !== incomingTrack.id);
              existingSameKind.forEach((oldTrack) => mediaStream.removeTrack(oldTrack));
              if (!mediaStream.getTracks().some((t) => t.id === incomingTrack.id)) {
                mediaStream.addTrack(incomingTrack);
              }
              const clonedStream = new MediaStream(mediaStream.getTracks());
              if (sig.streamRole === 'host') {
                setRemoteHostStream(clonedStream);
              } else {
                setRemoteGuestStreams((prev) => ({
                  ...prev,
                  [sig.fromUid]: clonedStream,
                }));
              }
            };
            publishStream();
            incomingTrack.onunmute = publishStream;
          };

          pc.onicecandidate = (ev) => {
            if (!ev.candidate) return;
            void sendLiveRoomRtcSignal({
              roomId,
              fromUid: myUid,
              toUid: sig.fromUid,
              streamRole: sig.streamRole,
              kind: 'ice',
              candidate: ev.candidate.candidate,
              sdpMid: ev.candidate.sdpMid,
              sdpMLineIndex: ev.candidate.sdpMLineIndex,
            }).catch(() => {});
          };

          await pc.setRemoteDescription({
            type: (sig.sdpType as RTCSdpType) || 'offer',
            sdp: sig.sdp,
          });
          inEntry.remoteDescSet = true;

          for (const cand of inEntry.pendingIce) {
            await pc.addIceCandidate(cand).catch(() => {});
          }
          inEntry.pendingIce = [];

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendLiveRoomRtcSignal({
            roomId,
            fromUid: myUid,
            toUid: sig.fromUid,
            streamRole: sig.streamRole,
            kind: 'answer',
            sdpType: answer.type,
            sdp: answer.sdp,
          });
          return;
        }

        if (sig.kind === 'answer' && sig.sdp) {
          const outEntry = outboundRef.current.get(key);
          if (!outEntry || outEntry.pc.signalingState === 'closed') return;
          await outEntry.pc.setRemoteDescription({
            type: (sig.sdpType as RTCSdpType) || 'answer',
            sdp: sig.sdp,
          });
          outEntry.remoteDescSet = true;
          for (const cand of outEntry.pendingIce) {
            await outEntry.pc.addIceCandidate(cand).catch(() => {});
          }
          outEntry.pendingIce = [];
          return;
        }

        if (sig.kind === 'ice' && sig.candidate) {
          const init: RTCIceCandidateInit = {
            candidate: sig.candidate,
            sdpMid: sig.sdpMid ?? undefined,
            sdpMLineIndex: sig.sdpMLineIndex ?? undefined,
          };
          const outEntry = outboundRef.current.get(key);
          const inEntry = inboundRef.current.get(key);
          if (outEntry && outEntry.pc.signalingState !== 'closed') {
            if (outEntry.remoteDescSet) {
              await outEntry.pc.addIceCandidate(init).catch(() => {});
            } else {
              outEntry.pendingIce.push(init);
            }
          }
          if (inEntry && inEntry.pc.signalingState !== 'closed') {
            if (inEntry.remoteDescSet) {
              await inEntry.pc.addIceCandidate(init).catch(() => {});
            } else {
              inEntry.pendingIce.push(init);
            }
          }
        }
      } catch {
        // ignore transient signaling race
      } finally {
        void deleteLiveRoomRtcSignal(roomId, sig.signalId);
      }
    };

    const unsub = subscribeToIncomingLiveRoomRtcSignals(roomId, myUid, (signals) => {
      signals.forEach((s) => {
        void handleSignal(s);
      });
    });

    return () => {
      unsub();
    };
  }, [enabled, roomId, myUid]);

  // Real Web Audio AnalyserNode for remote guests (drives audio-reactive ring on Host & Viewer screens when guest camera is OFF)
  const remoteStreamEntries = useMemo(
    () => Object.entries(remoteGuestStreams),
    [remoteGuestStreams]
  );

  useEffect(() => {
    if (!enabled || remoteStreamEntries.length === 0 || typeof window === 'undefined') {
      setRemoteGuestAudioMetrics((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let closed = false;
    let rafId: number | null = null;
    let ctx: AudioContext | null = null;
    const monitors: Array<{
      uid: string;
      stream: MediaStream;
      source: MediaStreamAudioSourceNode;
      analyser: AnalyserNode;
      timeData: Uint8Array<ArrayBuffer>;
      freqData: Uint8Array<ArrayBuffer>;
    }> = [];

    try {
      ctx = new AudioCtx();
      remoteStreamEntries.forEach(([uid, stream]) => {
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length === 0) return;
        try {
          const source = ctx!.createMediaStreamSource(stream);
          const analyser = ctx!.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.72;
          source.connect(analyser);
          monitors.push({
            uid,
            stream,
            source,
            analyser,
            timeData: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
            freqData: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
          });
        } catch {
          // skip un-analyzable track
        }
      });

      if (monitors.length === 0) {
        ctx.close().catch(() => {});
        return;
      }

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      let lastPush = 0;
      const tick = (now: number) => {
        if (closed) return;
        if (now - lastPush >= 48) {
          lastPush = now;
          const nextMap: Record<string, RemoteAudioMetrics> = {};
          monitors.forEach((m) => {
            const track = m.stream.getAudioTracks()[0];
            if (!track || track.readyState !== 'live' || !track.enabled) {
              nextMap[m.uid] = { level: 0, bands: [0, 0, 0, 0, 0] };
              return;
            }
            m.analyser.getByteTimeDomainData(m.timeData);
            let sumSq = 0;
            for (let i = 0; i < m.timeData.length; i += 1) {
              const norm = (m.timeData[i] - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / m.timeData.length);
            const level = rms > 0.004 ? Math.min(1, Math.max(0, (rms - 0.003) * 18)) : 0;
            const bands: [number, number, number, number, number] = [0, 0, 0, 0, 0];
            if (level > 0.01) {
              m.analyser.getByteFrequencyData(m.freqData);
              const binStarts = [1, 3, 6, 10, 16];
              for (let b = 0; b < 5; b += 1) {
                const sIdx = binStarts[b];
                const eIdx = Math.min(m.freqData.length - 1, sIdx + 2);
                let total = 0;
                let count = 0;
                for (let j = sIdx; j <= eIdx; j += 1) {
                  total += m.freqData[j];
                  count += 1;
                }
                bands[b] = Math.min(1, (total / Math.max(1, count) / 255) * 1.45);
              }
            }
            nextMap[m.uid] = { level, bands };
          });
          setRemoteGuestAudioMetrics(nextMap);
        }
        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    } catch {
      // ignore WebAudio init error
    }

    return () => {
      closed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      monitors.forEach((m) => {
        try {
          m.source.disconnect();
        } catch {
          // ignore
        }
        try {
          m.analyser.disconnect();
        } catch {
          // ignore
        }
      });
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
      setRemoteGuestAudioMetrics((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    };
  }, [enabled, remoteStreamEntries]);

  return {
    remoteHostStream,
    remoteGuestStreams,
    remoteGuestAudioMetrics,
  };
}

export type RtcProviderName = 'none' | 'livekit' | 'agora' | 'zegocloud';

export interface RtcEnvInput {
  VITE_RTC_PROVIDER?: string;
  VITE_RTC_TOKEN_ENDPOINT?: string;
}

export interface RtcConfigDiagnostics {
  provider: RtcProviderName;
  tokenEndpointConfigured: boolean;
  rtcReadyForMultiViewer: boolean;
  statusBadge: string;
  statusDetail: string;
}

export interface DeviceNetworkTelemetry {
  effectiveType: string;
  downlinkMbps: number | null;
  rttMs: number | null;
  summary: string;
}

export function normalizeRtcProvider(raw?: string): RtcProviderName {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'livekit' || val === 'agora' || val === 'zegocloud') {
    return val;
  }
  return 'none';
}

export function isRtcConfigured(env: RtcEnvInput): boolean {
  const provider = normalizeRtcProvider(env.VITE_RTC_PROVIDER);
  const endpoint = (env.VITE_RTC_TOKEN_ENDPOINT || '').trim();
  return provider !== 'none' && /^https?:\/\//i.test(endpoint);
}

export function getRtcConfigDiagnostics(envOverride?: RtcEnvInput): RtcConfigDiagnostics {
  const metaEnv =
    envOverride ||
    ((typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: RtcEnvInput }).env) ||
      {});

  const provider = normalizeRtcProvider(metaEnv.VITE_RTC_PROVIDER);
  const endpoint = (metaEnv.VITE_RTC_TOKEN_ENDPOINT || '').trim();
  const tokenEndpointConfigured = /^https?:\/\//i.test(endpoint);
  const rtcReadyForMultiViewer = provider !== 'none' && tokenEndpointConfigured;

  if (rtcReadyForMultiViewer) {
    return {
      provider,
      tokenEndpointConfigured,
      rtcReadyForMultiViewer,
      statusBadge: `RTC Ready · ${provider.toUpperCase()}`,
      statusDetail: `External SFU transport (${provider}) configured via token endpoint.`,
    };
  }

  return {
    provider,
    tokenEndpointConfigured,
    rtcReadyForMultiViewer: false,
    statusBadge: 'Local Preview · RTC Server Needed',
    statusDetail:
      'Camera, mic, filters, chat, seats, PK invites & gifts sync live via Firestore. Cross-device video/audio broadcast requires configuring an external RTC SFU provider & backend token endpoint.',
  };
}

export function readDeviceNetworkTelemetry(): DeviceNetworkTelemetry {
  if (typeof navigator === 'undefined') {
    return { effectiveType: 'unknown', downlinkMbps: null, rttMs: null, summary: 'Offline' };
  }
  const nav = navigator as Navigator & {
    connection?: {
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
    };
  };
  const conn = nav.connection;
  if (!conn) {
    return {
      effectiveType: navigator.onLine ? 'online' : 'offline',
      downlinkMbps: null,
      rttMs: null,
      summary: navigator.onLine ? 'Link Active' : 'Offline',
    };
  }
  const effectiveType = (conn.effectiveType || '4g').toUpperCase();
  const downlinkMbps =
    typeof conn.downlink === 'number' && Number.isFinite(conn.downlink)
      ? Math.round(conn.downlink * 10) / 10
      : null;
  const rttMs =
    typeof conn.rtt === 'number' && Number.isFinite(conn.rtt) ? Math.round(conn.rtt) : null;
  const parts = [effectiveType];
  if (downlinkMbps !== null) parts.push(`${downlinkMbps} Mbps`);
  if (rttMs !== null) parts.push(`${rttMs}ms`);
  return {
    effectiveType,
    downlinkMbps,
    rttMs,
    summary: parts.join(' · '),
  };
}

export function startMicLevelMonitor(
  stream: MediaStream,
  onLevel: (level0To100: number) => void
): () => void {
  const audioTracks = stream.getAudioTracks();
  if (audioTracks.length === 0 || typeof window === 'undefined') {
    onLevel(0);
    return () => {};
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    onLevel(0);
    return () => {};
  }

  let closed = false;
  let rafId: number | null = null;
  let audioCtx: AudioContext | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;

  try {
    audioCtx = new AudioCtx();
    source = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.fftSize);
    let lastPush = 0;

    const tick = (now: number) => {
      if (closed || !analyser) return;
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState !== 'live' || !track.enabled) {
        onLevel(0);
      } else if (now - lastPush >= 85) {
        lastPush = now;
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const normalized = (dataArray[i] - 128) / 128;
          sumSq += normalized * normalized;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        const level = Math.min(100, Math.max(0, Math.round(rms * 320)));
        onLevel(level);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    rafId = window.requestAnimationFrame(tick);
  } catch {
    onLevel(0);
  }

  return () => {
    closed = true;
    if (rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafId);
    }
    try {
      source?.disconnect();
    } catch {
      // ignore disconnect error
    }
    try {
      analyser?.disconnect();
    } catch {
      // ignore disconnect error
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
    onLevel(0);
  };
}

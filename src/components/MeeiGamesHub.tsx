import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { signInWithPopup, User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Flag,
  Globe,
  Handshake,
  Hash,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Share2,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { CreatorTheme, UserPrivacySettings } from '../types/creator';
import {
  auth,
  cancelWaitingMatch,
  ChatDirectoryUserRecord,
  createPrivateFriendMatch,
  findOrCreateOnlineMatch,
  getDefaultUserPrivacySettings,
  googleProvider,
  joinOnlineMatchById,
  OnlineGameMatchRecord,
  OnlineMatchMessageRecord,
  removeGamePresence,
  sendMatchMessage,
  setGamePresence,
  subscribeToChatDirectory,
  subscribeToGameMatch,
  subscribeToLivePlayerCount,
  subscribeToMatchMessages,
  syncUserProfile,
  updateGameMatchState,
} from '../firebase';
import { useLudoAudioChat } from './useLudoAudioChat';

type GameType = 'ludo' | 'greedy' | 'chess';
type HubView = 'home' | 'ludo-setup' | 'chess-setup' | 'matchmaking' | 'game';
type LudoMode = '2p' | '4p' | 'friends';

const EMOJI_MSG_PREFIX = '__EMOJI__';

interface ChatMsg {
  id: string;
  sender: string;
  time: string;
  text: string;
  system: boolean;
}

// =====================================================================
// LUDO CONSTANTS & HELPERS
// =====================================================================
const LUDO_MAIN_PATH: [number, number][] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const LUDO_SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const LUDO_COLORS = [
  {
    id: 'green',
    name: 'Green',
    hex: '#089C44',
    lightHex: '#4ADE80',
    startOffset: 0,
    homeLane: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]] as [number, number][],
    yardCells: [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]] as [number, number][],
  },
  {
    id: 'yellow',
    name: 'Yellow',
    hex: '#F4DC1E',
    lightHex: '#FEF08A',
    startOffset: 13,
    homeLane: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]] as [number, number][],
    yardCells: [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]] as [number, number][],
  },
  {
    id: 'blue',
    name: 'Blue',
    hex: '#188AE2',
    lightHex: '#60A5FA',
    startOffset: 26,
    homeLane: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]] as [number, number][],
    yardCells: [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]] as [number, number][],
  },
  {
    id: 'red',
    name: 'Red',
    hex: '#E12026',
    lightHex: '#F87171',
    startOffset: 39,
    homeLane: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]] as [number, number][],
    yardCells: [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]] as [number, number][],
  },
];

interface LudoPlayer {
  colorIdx: number;
  username: string;
  isHuman: boolean;
  tokens: number[];
}

interface LudoState {
  players: LudoPlayer[];
  turnIdx: number;
  diceValue: number | null;
  diceRolled: boolean;
  rollingAnim: boolean;
  instruction: string;
  gameOver: boolean;
  winnerName: string | null;
}

function createInitialLudoState(playerLabel: string): LudoState {
  return {
    players: [
      { colorIdx: 0, username: `${playerLabel} (Green)`, isHuman: true, tokens: [-1, -1, -1, -1] },
      { colorIdx: 1, username: 'Bot Nadia (Yellow)', isHuman: false, tokens: [-1, -1, -1, -1] },
      { colorIdx: 2, username: 'Bot Aarav (Blue)', isHuman: false, tokens: [-1, -1, -1, -1] },
      { colorIdx: 3, username: 'Bot Chloe (Red)', isHuman: false, tokens: [-1, -1, -1, -1] },
    ],
    turnIdx: 0,
    diceValue: null,
    diceRolled: false,
    rollingAnim: false,
    instruction: 'Roll the dice to begin. Roll 6 to bring a token out of Yard.',
    gameOver: false,
    winnerName: null,
  };
}

function ludoPlayersToFlatTokens(players: LudoPlayer[]): number[] {
  const flat: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p = players[i];
    const t = p ? p.tokens : [-1, -1, -1, -1];
    flat.push(t[0] ?? -1, t[1] ?? -1, t[2] ?? -1, t[3] ?? -1);
  }
  return flat;
}

function onlineMatchToLudoState(match: OnlineGameMatchRecord): LudoState {
  const flat =
    match.ludoTokens && match.ludoTokens.length === 16
      ? match.ludoTokens
      : Array(16).fill(-1);
  const isTwoPlayer = match.maxPlayers === 2;
  const seatCount = isTwoPlayer ? 2 : 4;
  // In 2-player Ludo, seat players diagonally opposite (Red Bottom-Left vs Yellow Top-Right)
  const twoPlayerColors = [3, 1];
  const players: LudoPlayer[] = Array.from({ length: seatCount }, (_, idx) => {
    const colorIdx = isTwoPlayer ? twoPlayerColors[idx] : idx;
    const colorCfg = LUDO_COLORS[colorIdx];
    const rawName = match.playerNames[idx] || `Player ${idx + 1}`;
    const isBot =
      idx < match.playerIsBot.length ? Boolean(match.playerIsBot[idx]) : true;
    return {
      colorIdx,
      username: `${rawName} (${colorCfg.name})`,
      isHuman: !isBot,
      tokens: flat.slice(idx * 4, idx * 4 + 4),
    };
  });

  const turnIdx =
    typeof match.turnIdx === 'number'
      ? Math.max(0, Math.min(seatCount - 1, match.turnIdx))
      : 0;
  const diceVal =
    typeof match.diceValue === 'number' && match.diceValue > 0
      ? match.diceValue
      : null;

  return {
    players,
    turnIdx,
    diceValue: diceVal,
    diceRolled: Boolean(match.diceRolled),
    rollingAnim: false,
    instruction:
      match.instruction ||
      `${players[turnIdx]?.username || 'Player'}'s turn to roll.`,
    gameOver: match.status === 'finished',
    winnerName: match.winnerName || null,
  };
}

function playLudoSound(kind: 'roll' | 'move' | 'capture' | 'mic') {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;

    if (kind === 'roll') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (kind === 'capture') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.16);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (kind === 'mic') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.06);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.07);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 260);
  } catch {
    // Non-fatal if audio context blocked
  }
}

function getLudoTokenCoords(
  colorIdx: number,
  tokenIdx: number,
  progress: number
): [number, number] {
  const cfg = LUDO_COLORS[colorIdx];
  if (progress === -1) return cfg.yardCells[tokenIdx];
  if (progress >= 0 && progress <= 50) {
    const mainIdx = (cfg.startOffset + progress) % 52;
    return LUDO_MAIN_PATH[mainIdx];
  }
  if (progress >= 51 && progress <= 55) {
    return cfg.homeLane[progress - 51];
  }
  const goalOffsets: [number, number][] = [
    [7, 6.22], // Green Left triangle
    [6.22, 7], // Yellow Top triangle
    [7, 7.78], // Blue Right triangle
    [7.78, 7], // Red Bottom triangle
  ];
  const base = goalOffsets[colorIdx];
  return [
    base[0] + (tokenIdx % 2 === 0 ? -0.14 : 0.14),
    base[1] + (tokenIdx < 2 ? -0.14 : 0.14),
  ];
}

function canLudoTokenMove(progress: number, dice: number | null): boolean {
  if (!dice) return false;
  if (progress === -1) return dice === 6;
  if (progress >= 0 && progress < 56) return progress + dice <= 56;
  return false;
}

// =====================================================================
// CHESS CONSTANTS & ENGINE
// =====================================================================
type ChessColor = 'w' | 'b';
type ChessPieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

interface ChessMoveTarget {
  r: number;
  c: number;
  special: 'promo' | 'double' | 'enpassant' | 'castleK' | 'castleQ' | null;
}

interface ChessState {
  board: (ChessPiece | null)[][];
  turn: ChessColor;
  selected: [number, number] | null;
  legalTargets: ChessMoveTarget[];
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassant: [number, number] | null;
  halfMoveClock: number;
  history: string[];
  pendingPromotion: {
    fromR: number;
    fromC: number;
    toR: number;
    toC: number;
    special: 'promo';
  } | null;
  gameOver: boolean;
  resultText: string | null;
  timeControlSec: number;
  whiteTimeMs: number;
  blackTimeMs: number;
  lastMoveAtMs: number;
}

const CHESS_TIME_CONTROLS = [
  { sec: 180, label: '3 Minute', sub: 'Blitz' },
  { sec: 300, label: '5 Minute', sub: 'Blitz' },
  { sec: 600, label: '10 Minute', sub: 'Rapid' },
] as const;

const CHESS_DRAW_OFFER_PREFIX = 'DRAW_OFFER:';

function formatChessClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseChessLastMove(
  notation?: string
): { fromR: number; fromC: number; toR: number; toC: number } | null {
  if (!notation) return null;
  const match = /^([a-h])([1-8])→([a-h])([1-8])/.exec(notation.trim());
  if (!match) return null;
  const fromC = match[1].charCodeAt(0) - 97;
  const fromR = 8 - Number(match[2]);
  const toC = match[3].charCodeAt(0) - 97;
  const toR = 8 - Number(match[4]);
  return { fromR, fromC, toR, toC };
}

function playChessSound(kind: 'move' | 'capture' | 'check') {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (kind === 'capture') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (kind === 'check') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.11);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.06);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.08);
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 220);
  } catch {
    // Non-fatal if audio context blocked
  }
}

const ChessPieceSvg: React.FC<{
  type: ChessPieceType;
  color: ChessColor;
  className?: string;
}> = ({ type, color, className = 'chess-piece-svg' }) => {
  const isWhite = color === 'w';
  const fill = isWhite ? '#FFFFFF' : '#232B3A';
  const stroke = '#141923';
  const innerLine = isWhite ? '#141923' : '#64748B';
  const accentFill = isWhite ? '#E2E8F0' : '#334155';

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Cast bottom shadow matching reference Staunton art */}
      <ellipse cx="34" cy="56.5" rx="18.5" ry="3.2" fill="rgba(0,0,0,0.42)" />

      {type === 'p' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="18" r="8.2" fill={fill} />
          <path d="M25 27.5 H39 C39 30.5 36 31.5 34.8 32.5 C36.5 37.5 39 42.5 41.5 47 H22.5 C25 42.5 27.5 37.5 29.2 32.5 C28 31.5 25 30.5 25 27.5 Z" fill={fill} />
          <rect x="19" y="47" width="26" height="4.5" rx="2.2" fill={fill} />
          <rect x="16.5" y="51.5" width="31" height="5" rx="2.5" fill={fill} />
          <path d="M27.5 16.5 A5.2 5.2 0 0 1 33 12.2" stroke={accentFill} strokeWidth="1.8" fill="none" />
        </g>
      )}

      {type === 'r' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18.5 12 H24.5 V16.5 H29 V12 H35 V16.5 H39.5 V12 H45.5 V22.5 L42 26 V46 H22 V26 L18.5 22.5 Z" fill={fill} />
          <rect x="18" y="46" width="28" height="4.8" rx="2" fill={fill} />
          <rect x="15.5" y="50.8" width="33" height="5.5" rx="2.5" fill={fill} />
          <line x1="22.5" y1="25.5" x2="41.5" y2="25.5" stroke={innerLine} strokeWidth="1.8" />
          <line x1="22.5" y1="42.5" x2="41.5" y2="42.5" stroke={innerLine} strokeWidth="1.8" />
        </g>
      )}

      {type === 'n' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M23 47 C22 39 24.5 33.5 28.5 30.5 C24.5 30.5 20.5 33 17.5 33.5 C15.2 33.8 14 31.8 14.8 29.8 C16.2 26.2 20 21.8 23.8 19 L23.5 13.5 L28.5 16.5 C31.5 12.5 37.5 12 42 15.8 C47.5 20.5 49 30.5 46.5 47 Z"
            fill={fill}
          />
          <rect x="18" y="47" width="29" height="4.5" rx="2" fill={fill} />
          <rect x="15.5" y="51.5" width="34" height="5" rx="2.4" fill={fill} />
          <circle cx="23.5" cy="23.5" r="1.5" fill={innerLine} stroke="none" />
          <path d="M35.5 18 C41.5 22.5 43.2 31.5 42 42.5" stroke={innerLine} strokeWidth="1.8" fill="none" />
        </g>
      )}

      {type === 'b' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="11.5" r="3.4" fill={fill} />
          <path
            d="M32 15 C24.5 19.5 21 26.5 23.5 33.5 C24.6 36.2 26.2 37.5 26.2 39.5 L23.5 47 H40.5 L37.8 39.5 C37.8 37.5 39.4 36.2 40.5 33.5 C43 26.5 39.5 19.5 32 15 Z"
            fill={fill}
          />
          <rect x="18.5" y="47" width="27" height="4.5" rx="2" fill={fill} />
          <rect x="16" y="51.5" width="32" height="5" rx="2.4" fill={fill} />
          <line x1="27.5" y1="24" x2="35.5" y2="30.5" stroke={innerLine} strokeWidth="2" />
          <line x1="25.5" y1="38.5" x2="38.5" y2="38.5" stroke={innerLine} strokeWidth="1.8" />
        </g>
      )}

      {type === 'q' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="17" cy="22.5" r="2.6" fill={fill} />
          <circle cx="32" cy="15.5" r="3.1" fill={fill} />
          <circle cx="47" cy="22.5" r="2.6" fill={fill} />
          <path
            d="M17.5 25 L24 31.5 L32 19.5 L40 31.5 L46.5 25 L42.5 41.5 H21.5 Z"
            fill={fill}
          />
          <path d="M22.5 36.5 Q32 30.5 41.5 36.5" stroke={innerLine} strokeWidth="2" fill="none" />
          <rect x="19" y="42" width="26" height="4.5" rx="2" fill={fill} />
          <rect x="17.5" y="46.5" width="29" height="4.5" rx="2" fill={fill} />
          <rect x="15.5" y="51" width="33" height="5.2" rx="2.4" fill={fill} />
        </g>
      )}

      {type === 'k' && (
        <g stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M29.5 8 H34.5 V11.5 H38 V15.5 H34.5 V19 H29.5 V15.5 H26 V11.5 H29.5 Z" fill={fill} />
          <path
            d="M32 19 C22 18.5 16.5 23.5 18 31 C19 36 22 39 22.5 42.5 H41.5 C42 39 45 36 46 31 C47.5 23.5 42 18.5 32 19 Z"
            fill={fill}
          />
          <path d="M32 20 V38" stroke={innerLine} strokeWidth="1.8" />
          <path d="M22.5 30.5 Q32 25.5 41.5 30.5" stroke={innerLine} strokeWidth="1.8" fill="none" />
          <rect x="19" y="42.5" width="26" height="4.2" rx="2" fill={fill} />
          <rect x="17.5" y="46.7" width="29" height="4.4" rx="2" fill={fill} />
          <rect x="15.5" y="51.1" width="33" height="5.2" rx="2.4" fill={fill} />
        </g>
      )}
    </svg>
  );
};

const LudoPinToken: React.FC<{
  colorHex: string;
  lightHex: string;
  label: number;
}> = ({ colorHex, lightHex, label }) => (
  <svg viewBox="0 0 40 48" className="w-full h-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]" aria-hidden="true">
    <ellipse cx="20" cy="44" rx="9.5" ry="2.6" fill="rgba(0,0,0,0.4)" />
    <path
      d="M20 3 C11.2 3 4.5 9.8 4.5 18.5 C4.5 27.8 14.5 37.5 20 43.2 C25.5 37.5 35.5 27.8 35.5 18.5 C35.5 9.8 28.8 3 20 3 Z"
      fill="#F8FAFC"
      stroke="#0F172A"
      strokeWidth="2.2"
    />
    <circle cx="20" cy="18.2" r="9.6" fill={colorHex} stroke="#0F172A" strokeWidth="1.4" />
    <path d="M13.5 14.5 A6.8 6.8 0 0 1 22 10.5" stroke={lightHex} strokeWidth="2.2" strokeLinecap="round" fill="none" />
    <text
      x="20"
      y="21.5"
      textAnchor="middle"
      fontSize="9.5"
      fontWeight="900"
      fill={colorHex === '#F4DC1E' ? '#0F172A' : '#FFFFFF'}
    >
      {label}
    </text>
  </svg>
);

const LudoDiceFace: React.FC<{ value: number | null; active: boolean }> = ({ value, active }) => {
  const pips: Record<number, [number, number][]> = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
  };

  if (!value) {
    return (
      <div
        className={`w-full h-full rounded-[6px] border flex items-center justify-center shadow-inner ${
          active
            ? 'bg-gradient-to-br from-[#FFF7E6] to-[#FDE68A] border-amber-500 ring-1 ring-amber-300/70'
            : 'bg-gradient-to-br from-[#F8FAFC] to-[#CBD5E1] border-slate-400/80'
        }`}
      >
        <span className="text-[18px] leading-none select-none" aria-hidden="true">
          🎲
        </span>
      </div>
    );
  }

  return (
    <div className="w-full h-full rounded-[6px] bg-gradient-to-br from-[#38BDF8] to-[#0284C7] border border-white/85 shadow-inner flex items-center justify-center p-0.5">
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {(pips[value] || pips[1]).map(([cx, cy], i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={value === 1 ? 14 : 10.5}
            fill={value === 1 ? '#FEE2E2' : '#FFFFFF'}
          />
        ))}
      </svg>
    </div>
  );
};

interface LudoHudPodProps {
  player: LudoPlayer | null;
  cornerColorIdx: number;
  seatIdx: number;
  isTurn: boolean;
  isMine: boolean;
  align: 'left' | 'right';
  diceValue: number | null;
  rollingAnim: boolean;
  canRoll: boolean;
  onRollDice: () => void;
  avatarUrl?: string | null;
  peerUid?: string | null;
  isInactive?: boolean;
  isAudioJoined?: boolean;
  isMicMuted?: boolean;
  isPeerMuted?: boolean;
  isRemoteMicOn?: boolean;
  isSpeaking?: boolean;
  onToggleSelfMic?: () => void;
  onTogglePeerMute?: (peerKey: string, peerName: string) => void;
}

const LudoHudPod: React.FC<LudoHudPodProps> = ({
  player,
  cornerColorIdx,
  seatIdx,
  isTurn,
  isMine,
  align,
  diceValue,
  rollingAnim,
  canRoll,
  onRollDice,
  avatarUrl,
  peerUid,
  isInactive = false,
  isAudioJoined = false,
  isMicMuted = false,
  isPeerMuted = false,
  isRemoteMicOn,
  isSpeaking = false,
  onToggleSelfMic,
  onTogglePeerMute,
}) => {
  const cfg = LUDO_COLORS[player ? player.colorIdx : cornerColorIdx];
  const displayName =
    isInactive || !player
      ? 'Open'
      : player.username.replace(/\s*\([^)]+\)$/, '');
  const peerKey = peerUid || `seat_${seatIdx}`;
  const canToggleOwnMic = Boolean(isMine && !isInactive && onToggleSelfMic);
  const canMuteOpponent = Boolean(!isMine && !isInactive && onTogglePeerMute);
  const micActiveNow = isMine && isAudioJoined && !isMicMuted;
  const peerAudioOn = !isMine && !isInactive && !isPeerMuted;
  const isAvatarInteractive = canToggleOwnMic || canMuteOpponent;
  const showMutedVisual =
    !isInactive && ((!isMine && isPeerMuted) || (isMine && !micActiveNow));

  const handleAvatarTap = () => {
    if (canToggleOwnMic) {
      onToggleSelfMic?.();
      return;
    }
    if (canMuteOpponent) {
      onTogglePeerMute?.(peerKey, displayName);
    }
  };

  const avatarInner = (
    <>
      {isInactive || !player ? (
        <div
          className="w-full h-full flex items-center justify-center text-white/55 font-black text-xs"
          style={{
            background: `linear-gradient(145deg, ${cfg.hex}44 0%, #140C07 100%)`,
          }}
        >
          {cfg.name.slice(0, 1)}
        </div>
      ) : avatarUrl ? (
        <img
          src={avatarUrl}
          alt={displayName}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center text-white font-black text-sm"
          style={{
            background: `linear-gradient(145deg, ${cfg.hex} 0%, #120B07 100%)`,
          }}
        >
          {displayName.slice(0, 2).toUpperCase()}
        </div>
      )}
      {!isInactive && !isMine && isPeerMuted && (
        <span
          className="absolute inset-0 bg-[#120B07]/70 flex items-center justify-center"
          aria-hidden="true"
        >
          <VolumeX className="w-4 h-4 text-rose-400 drop-shadow" />
        </span>
      )}
      {!isInactive && isMine && !micActiveNow && (
        <span
          className="absolute inset-0 bg-[#120B07]/40 flex items-center justify-center"
          aria-hidden="true"
        >
          <MicOff className="w-4 h-4 text-rose-300 drop-shadow" />
        </span>
      )}
    </>
  );

  const avatarBlock = (
    <div className="relative shrink-0">
      {isAvatarInteractive ? (
        <button
          type="button"
          onClick={handleAvatarTap}
          title={
            isMine
              ? micActiveNow
                ? 'Tap to turn your mic off'
                : 'Tap to turn your mic on'
              : isPeerMuted
              ? `Tap to turn ${displayName}'s mic on`
              : `Tap to turn ${displayName}'s mic off`
          }
          aria-label={
            isMine
              ? micActiveNow
                ? 'Turn off your microphone'
                : 'Turn on your microphone'
              : isPeerMuted
              ? `Turn on ${displayName}'s microphone`
              : `Turn off ${displayName}'s microphone`
          }
          aria-pressed={isMine ? micActiveNow : peerAudioOn}
          className={`relative w-12 h-12 rounded-xl overflow-hidden bg-[#1B120C] border-2 block cursor-pointer active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D680] ${
            ((isMine && micActiveNow) || (!isMine && !isPeerMuted)) && isSpeaking
              ? 'ring-2 ring-[#F5D680] shadow-[0_0_16px_rgba(245,214,128,0.9)]'
              : showMutedVisual
              ? 'ring-1 ring-rose-400/75'
              : ''
          }`}
          style={{
            borderColor: showMutedVisual
              ? '#FB7185'
              : isSpeaking || (isMine && micActiveNow)
              ? '#34D399'
              : isTurn
              ? '#F5D680'
              : cfg.hex,
          }}
        >
          {avatarInner}
        </button>
      ) : (
        <div
          className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#1B120C] border-2"
          style={{
            borderColor: isInactive
              ? 'rgba(229,185,107,0.22)'
              : isTurn
              ? '#F5D680'
              : cfg.hex,
          }}
        >
          {avatarInner}
        </div>
      )}

      {!isInactive && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-1.5 ${
            align === 'right' ? '-left-1.5' : '-right-1.5'
          } z-20 w-5 h-5 rounded-full border flex items-center justify-center shadow-md ${
            isMine
              ? micActiveNow
                ? 'bg-emerald-500 border-emerald-200 text-[#052E16]'
                : 'bg-[#1F150E] border-rose-400/85 text-rose-300'
              : isPeerMuted
              ? 'bg-[#1F150E] border-rose-400/85 text-rose-300'
              : isRemoteMicOn
              ? 'bg-emerald-500 border-emerald-200 text-[#052E16]'
              : 'bg-[#14532D] border-emerald-300/80 text-emerald-200'
          }`}
        >
          {isMine ? (
            micActiveNow ? (
              <Mic className="w-2.5 h-2.5" />
            ) : (
              <MicOff className="w-2.5 h-2.5" />
            )
          ) : isPeerMuted ? (
            <VolumeX className="w-2.5 h-2.5" />
          ) : (
            <Mic className="w-2.5 h-2.5" />
          )}
        </span>
      )}
    </div>
  );

  const diceBlock = (
    <button
      type="button"
      onClick={onRollDice}
      disabled={!isTurn || isInactive}
      aria-label={`Dice for ${displayName}`}
      className={`w-11 h-11 rounded-[9px] p-0.5 shrink-0 transition-transform ${
        canRoll
          ? 'ring-2 ring-[#F5D680] shadow-[0_0_14px_rgba(245,214,128,0.75)] cursor-pointer active:scale-95'
          : 'cursor-default opacity-90'
      } ${isTurn && rollingAnim ? 'dice-rolling' : ''}`}
    >
      <LudoDiceFace value={isTurn ? diceValue : null} active={canRoll} />
    </button>
  );

  return (
    <div
      className={`flex flex-col ${align === 'right' ? 'items-end' : 'items-start'} min-w-0`}
    >
      <div
        className={`rounded-2xl p-1.5 bg-[#1B120C]/95 border shadow-[0_6px_18px_rgba(0,0,0,0.5)] transition-all max-w-[144px] w-full ${
          isInactive ? 'opacity-45 border-[#E5B96B]/20' : 'border-[#E5B96B]/45'
        } ${
          isTurn && !isInactive
            ? 'ring-2 ring-[#F5D680] shadow-[0_0_18px_rgba(245,214,128,0.55)]'
            : ''
        }`}
      >
        <div
          className={`flex items-center justify-between gap-2 ${
            align === 'right' ? 'flex-row-reverse' : ''
          }`}
        >
          {avatarBlock}
          {diceBlock}
        </div>
        <div className="mt-1.5 flex items-center justify-center gap-1 px-0.5 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0 border border-white/60"
            style={{ backgroundColor: cfg.hex }}
          />
          <p className="text-[10.5px] font-bold text-[#FAF3E8] truncate leading-none">
            {isInactive ? 'Open' : displayName}
          </p>
          {isMine && !isInactive && (
            <span className="text-[9px] font-extrabold text-[#F5D680] shrink-0 leading-none">
              · You
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

function createInitialChessBoard(): (ChessPiece | null)[][] {
  const back: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array(8).fill(null)
  );
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: back[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: back[c] };
  }
  return board;
}

function createInitialChessState(timeControlSec = 300): ChessState {
  const initialMs = Math.max(60, timeControlSec) * 1000;
  return {
    board: createInitialChessBoard(),
    turn: 'w',
    selected: null,
    legalTargets: [],
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfMoveClock: 0,
    history: [],
    pendingPromotion: null,
    gameOver: false,
    resultText: null,
    timeControlSec,
    whiteTimeMs: initialMs,
    blackTimeMs: initialMs,
    lastMoveAtMs: Date.now(),
  };
}

function chessBoardToFlat(board: (ChessPiece | null)[][]): string[] {
  const flat: string[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      flat.push(p ? `${p.color}${p.type}` : '');
    }
  }
  return flat;
}

function flatToChessBoard(flat: string[]): (ChessPiece | null)[][] {
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, () =>
    Array(8).fill(null)
  );
  for (let i = 0; i < 64; i++) {
    const code = flat[i] || '';
    if (code.length === 2) {
      const color = code[0] === 'b' ? 'b' : 'w';
      const type = code[1] as ChessPieceType;
      board[Math.floor(i / 8)][i % 8] = { color, type };
    }
  }
  return board;
}

function onlineMatchToChessState(match: OnlineGameMatchRecord): ChessState {
  const board =
    match.board && match.board.length === 64
      ? flatToChessBoard(match.board)
      : createInitialChessBoard();
  const epRow = typeof match.enPassantRow === 'number' ? match.enPassantRow : -1;
  const epCol = typeof match.enPassantCol === 'number' ? match.enPassantCol : -1;
  const tcSec = typeof match.timeControlSec === 'number' && match.timeControlSec > 0 ? match.timeControlSec : 300;
  const fallbackMs = tcSec * 1000;

  return {
    board,
    turn: match.turn === 'b' ? 'b' : 'w',
    selected: null,
    legalTargets: [],
    castling: match.castling || { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: epRow >= 0 && epCol >= 0 ? [epRow, epCol] : null,
    halfMoveClock:
      typeof match.halfMoveClock === 'number' ? match.halfMoveClock : 0,
    history: Array.isArray(match.history) ? match.history : [],
    pendingPromotion: null,
    gameOver: match.status === 'finished',
    resultText: match.resultText || null,
    timeControlSec: tcSec,
    whiteTimeMs: typeof match.whiteTimeMs === 'number' ? match.whiteTimeMs : fallbackMs,
    blackTimeMs: typeof match.blackTimeMs === 'number' ? match.blackTimeMs : fallbackMs,
    lastMoveAtMs: typeof match.lastMoveAtMs === 'number' && match.lastMoveAtMs > 0 ? match.lastMoveAtMs : Date.now(),
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(b: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function findKing(
  board: (ChessPiece | null)[][],
  color: ChessColor
): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') return [r, c];
    }
  }
  return null;
}

function isSquareAttacked(
  board: (ChessPiece | null)[][],
  targetR: number,
  targetC: number,
  byColor: ChessColor
): boolean {
  const pawnDir = byColor === 'w' ? -1 : 1;
  const pr = targetR - pawnDir;
  for (const dc of [-1, 1]) {
    const pc = targetC + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const nr = targetR + dr;
    const nc = targetC + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = targetR + dr;
      const nc = targetC + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let nr = targetR + dr;
    let nc = targetC + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = targetR + dr;
    let nc = targetC + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

function isInCheck(board: (ChessPiece | null)[][], color: ChessColor): boolean {
  const kPos = findKing(board, color);
  if (!kPos) return false;
  return isSquareAttacked(board, kPos[0], kPos[1], color === 'w' ? 'b' : 'w');
}

function getPseudoLegalMovesForPiece(
  st: ChessState,
  r: number,
  c: number
): ChessMoveTarget[] {
  const piece = st.board[r][c];
  if (!piece) return [];
  const moves: ChessMoveTarget[] = [];
  const enemy: ChessColor = piece.color === 'w' ? 'b' : 'w';

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    const promoRow = piece.color === 'w' ? 0 : 7;

    const r1 = r + dir;
    if (inBounds(r1, c) && !st.board[r1][c]) {
      moves.push({ r: r1, c, special: r1 === promoRow ? 'promo' : null });
      const r2 = r + dir * 2;
      if (r === startRow && inBounds(r2, c) && !st.board[r2][c]) {
        moves.push({ r: r2, c, special: 'double' });
      }
    }

    for (const dc of [-1, 1]) {
      const cc = c + dc;
      if (!inBounds(r1, cc)) continue;
      const target = st.board[r1][cc];
      if (target && target.color === enemy) {
        moves.push({ r: r1, c: cc, special: r1 === promoRow ? 'promo' : null });
      } else if (
        st.enPassant &&
        st.enPassant[0] === r1 &&
        st.enPassant[1] === cc
      ) {
        moves.push({ r: r1, c: cc, special: 'enpassant' });
      }
    }
  } else if (piece.type === 'n') {
    const deltas = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of deltas) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc)) {
        const t = st.board[nr][nc];
        if (!t || t.color === enemy) moves.push({ r: nr, c: nc, special: null });
      }
    }
  } else if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc)) {
          const t = st.board[nr][nc];
          if (!t || t.color === enemy) moves.push({ r: nr, c: nc, special: null });
        }
      }
    }

    if (!isInCheck(st.board, piece.color)) {
      const homeRow = piece.color === 'w' ? 7 : 0;
      if (r === homeRow && c === 4) {
        const canK = piece.color === 'w' ? st.castling.wK : st.castling.bK;
        const canQ = piece.color === 'w' ? st.castling.wQ : st.castling.bQ;

        if (canK && !st.board[homeRow][5] && !st.board[homeRow][6]) {
          if (
            !isSquareAttacked(st.board, homeRow, 5, enemy) &&
            !isSquareAttacked(st.board, homeRow, 6, enemy)
          ) {
            moves.push({ r: homeRow, c: 6, special: 'castleK' });
          }
        }
        if (
          canQ &&
          !st.board[homeRow][3] &&
          !st.board[homeRow][2] &&
          !st.board[homeRow][1]
        ) {
          if (
            !isSquareAttacked(st.board, homeRow, 3, enemy) &&
            !isSquareAttacked(st.board, homeRow, 2, enemy)
          ) {
            moves.push({ r: homeRow, c: 2, special: 'castleQ' });
          }
        }
      }
    }
  } else {
    const dirs: [number, number][] = [];
    if (piece.type === 'r' || piece.type === 'q')
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    if (piece.type === 'b' || piece.type === 'q')
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);

    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const t = st.board[nr][nc];
        if (!t) {
          moves.push({ r: nr, c: nc, special: null });
        } else {
          if (t.color === enemy) moves.push({ r: nr, c: nc, special: null });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

function applyMoveToBoardCopy(
  board: (ChessPiece | null)[][],
  fromR: number,
  fromC: number,
  toR: number,
  toC: number,
  special: ChessMoveTarget['special'],
  promoType: ChessPieceType | null
): (ChessPiece | null)[][] {
  const next = cloneBoard(board);
  const moving = next[fromR][fromC];
  if (!moving) return next;
  next[fromR][fromC] = null;

  if (special === 'enpassant') {
    const capturedRow = moving.color === 'w' ? toR + 1 : toR - 1;
    next[capturedRow][toC] = null;
  }

  if (special === 'castleK') {
    const rook = next[fromR][7];
    next[fromR][7] = null;
    next[fromR][5] = rook;
  } else if (special === 'castleQ') {
    const rook = next[fromR][0];
    next[fromR][0] = null;
    next[fromR][3] = rook;
  }

  if (special === 'promo') {
    next[toR][toC] = { color: moving.color, type: promoType || 'q' };
  } else {
    next[toR][toC] = moving;
  }

  return next;
}

function getLegalMovesForSquare(
  st: ChessState,
  r: number,
  c: number
): ChessMoveTarget[] {
  const piece = st.board[r][c];
  if (!piece || piece.color !== st.turn) return [];
  return getPseudoLegalMovesForPiece(st, r, c).filter((m) => {
    const testBoard = applyMoveToBoardCopy(
      st.board,
      r,
      c,
      m.r,
      m.c,
      m.special,
      'q'
    );
    return !isInCheck(testBoard, piece.color);
  });
}

function hasAnyLegalMove(st: ChessState, color: ChessColor): boolean {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = st.board[r][c];
      if (p && p.color === color) {
        const pseudo = getPseudoLegalMovesForPiece(st, r, c);
        for (const m of pseudo) {
          const testBoard = applyMoveToBoardCopy(
            st.board,
            r,
            c,
            m.r,
            m.c,
            m.special,
            'q'
          );
          if (!isInCheck(testBoard, color)) return true;
        }
      }
    }
  }
  return false;
}

function coordToAlgebraic(r: number, c: number): string {
  return `${String.fromCharCode(97 + c)}${8 - r}`;
}

const BLOCKED_WORDS = ['spam', 'scam', 'idiot', 'stupid', 'trash'];

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sanitizeChatText(raw: string): string {
  let cleaned = raw.trim().replace(/\s+/g, ' ');
  for (const word of BLOCKED_WORDS) {
    const re = new RegExp(`\\b${word}\\b`, 'gi');
    cleaned = cleaned.replace(re, '•••');
  }
  return cleaned;
}

// =====================================================================
// MAIN COMPONENT
// =====================================================================
export const MeeiGamesHub: React.FC<{
  theme: CreatorTheme;
  isStandaloneMobile?: boolean;
  user?: User | null;
  playerName?: string;
  userPrivacy?: UserPrivacySettings;
  initialGame?: GameType | null;
  onConsumedInitialGame?: () => void;
  onOpenStrangerChat?: (peer: { uid: string; displayName: string; photoURL?: string }) => void;
  onShowToast: (msg: string) => void;
}> = ({
  theme,
  isStandaloneMobile = false,
  user = null,
  playerName = 'You',
  userPrivacy = getDefaultUserPrivacySettings(),
  initialGame = null,
  onConsumedInitialGame,
  onOpenStrangerChat,
  onShowToast,
}) => {
  const [view, setView] = useState<HubView>('home');
  const viewRef = useRef<HubView>('home');
  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  const [selectedGame, setSelectedGame] = useState<GameType | null>(null);
  const [ludoMode, setLudoMode] = useState<LudoMode>('2p');
  const [friendRoomCode, setFriendRoomCode] = useState<string | null>(null);
  const [friendRoomCreating, setFriendRoomCreating] = useState(false);
  const friendRoomAutoTriedRef = useRef(false);

  // Real-time emoji pops keyed by sender UID
  const [activeEmojisByUid, setActiveEmojisByUid] = useState<
    Record<string, { emoji: string; id: string }>
  >({});
  const seenEmojiMsgIdsRef = useRef<Set<string>>(new Set());
  const emojiInitMatchIdRef = useRef<string | null>(null);
  const emojiTimersRef = useRef<Record<string, number>>({});

  // Online vs Local mode
  const [isOnlineMode, setIsOnlineMode] = useState(false);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [onlineMatch, setOnlineMatch] = useState<OnlineGameMatchRecord | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [simDisconnected, setSimDisconnected] = useState(false);
  const [livePlayerCount, setLivePlayerCount] = useState<number>(0);
  const [posterErrors, setPosterErrors] = useState<{ ludo?: boolean; greedy?: boolean; chess?: boolean }>({});

  // Matchmaking wait timer
  const [mmElapsed, setMmElapsed] = useState(0);

  // Game engines
  const [ludo, setLudo] = useState<LudoState | null>(null);
  const [chess, setChess] = useState<ChessState | null>(null);
  const [selectedChessTimeSec, setSelectedChessTimeSec] = useState<number>(300);
  const [clockTickNow, setClockTickNow] = useState<number>(() => Date.now());

  // Session-isolated chat (local + Firestore live messages)
  const [chatByMatch, setChatByMatch] = useState<Record<string, ChatMsg[]>>({});
  const [onlineMessages, setOnlineMessages] = useState<OnlineMatchMessageRecord[]>([]);
  const [chatInput, setChatInput] = useState('');
  const lastChatAtRef = useRef<number>(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const chatSectionRef = useRef<HTMLDivElement | null>(null);
  // Fast opponent slot reel index during VS matchmaking
  const [mmReelIdx, setMmReelIdx] = useState(0);
  const [mmDirectoryPlayers, setMmDirectoryPlayers] = useState<ChatDirectoryUserRecord[]>([]);

  // Guards to avoid duplicate Firestore writes for automated bot / pass-turn
  const botBusyRef = useRef<boolean>(false);
  const resultShownForMatchRef = useRef<string | null>(null);

  // Modals
  const [showExitModal, setShowExitModal] = useState(false);
  const [showResignModal, setShowResignModal] = useState(false);
  const [resultModal, setResultModal] = useState<{
    title: string;
    summary: string;
  } | null>(null);

  const activeUid = user?.uid || auth.currentUser?.uid || null;
  const shortPlayer = (playerName.split(' ')[0] || 'Player').slice(0, 24);
  const activeSeatCount =
    isOnlineMode && selectedGame === 'ludo' && onlineMatch?.maxPlayers === 2
      ? 2
      : 4;
  const mySeatIdx =
    isOnlineMode && onlineMatch && activeUid
      ? Math.max(0, onlineMatch.participantUids.indexOf(activeUid))
      : 0;
  const isHost =
    isOnlineMode && onlineMatch && activeUid
      ? onlineMatch.hostUid === activeUid
      : true;

  // Real-time WebRTC Audio Chat for Ludo (works in Ludo waiting lobby & active match)
  const ludoAudioEnabled =
    isOnlineMode &&
    selectedGame === 'ludo' &&
    Boolean(activeMatchId) &&
    Boolean(activeUid) &&
    (view === 'matchmaking' || view === 'game');
  const ludoAudio = useLudoAudioChat({
    enabled: ludoAudioEnabled,
    matchId: activeMatchId,
    myUid: activeUid,
    peerUids: onlineMatch?.participantUids || [],
  });

  const triggerEmojiPop = (senderUid: string, emoji: string) => {
    if (!senderUid || !emoji) return;
    const popId = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setActiveEmojisByUid((prev) => ({
      ...prev,
      [senderUid]: { emoji, id: popId },
    }));
    const existingTimer = emojiTimersRef.current[senderUid];
    if (existingTimer) window.clearTimeout(existingTimer);
    emojiTimersRef.current[senderUid] = window.setTimeout(() => {
      setActiveEmojisByUid((prev) => {
        if (prev[senderUid]?.id !== popId) return prev;
        const copy = { ...prev };
        delete copy[senderUid];
        return copy;
      });
    }, 2500);
  };

  useEffect(() => {
    const timers = emojiTimersRef.current;
    return () => {
      Object.values(timers).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const lastLudoAudioErrorRef = useRef<string | null>(null);
  useEffect(() => {
    if (view === 'game' && selectedGame === 'ludo' && ludoAudio.errorMsg) {
      if (lastLudoAudioErrorRef.current !== ludoAudio.errorMsg) {
        lastLudoAudioErrorRef.current = ludoAudio.errorMsg;
        onShowToast(ludoAudio.errorMsg);
      }
      return;
    }
    lastLudoAudioErrorRef.current = null;
  }, [view, selectedGame, ludoAudio.errorMsg, onShowToast]);

  const handleToggleSelfMic = async () => {
    if (selectedGame !== 'ludo') return;
    if (!isOnlineMode) {
      onShowToast('Voice chat is live in online multiplayer Ludo matches');
      return;
    }
    if (!ludoAudio.isJoined) {
      const ok = await ludoAudio.joinAudio();
      if (ok) {
        playLudoSound('mic');
        onShowToast('Your Mic is On');
      }
      return;
    }
    const willMute = !ludoAudio.isMicMuted;
    ludoAudio.toggleMic();
    playLudoSound('mic');
    onShowToast(willMute ? 'Your Mic is Off' : 'Your Mic is On');
  };

  const handleTogglePeerMute = (peerKey: string, peerName: string) => {
    if (!peerKey) return;
    const willMute = !ludoAudio.mutedPeerUids[peerKey];
    ludoAudio.togglePeerMute(peerKey);
    playLudoSound('mic');
    onShowToast(willMute ? `${peerName}'s Mic Off` : `${peerName}'s Mic On`);
  };

  const appendSystemChat = (id: string, text: string) => {
    setChatByMatch((prev) => ({
      ...prev,
      [id]: [
        ...(prev[id] || []),
        {
          id: `sys_${Date.now()}_${Math.random()}`,
          sender: 'System',
          time: formatTimeNow(),
          text,
          system: true,
        },
      ],
    }));
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatByMatch, onlineMessages, activeMatchId]);

  // Matchmaking wait timer, real directory player reel, & fast opponent cycling
  useEffect(() => {
    if (view !== 'matchmaking') return;
    setMmElapsed(0);
    setMmReelIdx(0);
    const interval = window.setInterval(() => {
      setMmElapsed((s) => s + 1);
    }, 1000);
    const reelInterval = window.setInterval(() => {
      setMmReelIdx((n) => n + 1);
    }, 110);
    return () => {
      window.clearInterval(interval);
      window.clearInterval(reelInterval);
    };
  }, [view]);

  useEffect(() => {
    if ((view !== 'matchmaking' && view !== 'game') || !activeUid) {
      setMmDirectoryPlayers((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const unsub = subscribeToChatDirectory(
      (users) => {
        setMmDirectoryPlayers(users.filter((u) => u.uid !== activeUid && u.displayName));
      },
      () => {
        // Non-fatal fallback if directory unavailable
      }
    );
    return () => unsub();
  }, [view, activeUid]);

  // Real-time Total Live Player Tracker (presence subscription + cleanup)
  useEffect(() => {
    if (!activeUid) {
      setLivePlayerCount(0);
      return;
    }

    const unsubscribe = subscribeToLivePlayerCount(
      (count) => {
        setLivePlayerCount(count);
      },
      () => {
        // Non-fatal fallback
      }
    );

    const heartbeat = window.setInterval(() => {
      setGamePresence(activeUid, selectedGame || 'hub').catch(() => {});
    }, 60000);

    return () => {
      window.clearInterval(heartbeat);
      unsubscribe();
      removeGamePresence(activeUid).catch(() => {});
    };
  }, [activeUid]);

  // Update active presence mode when switching between hub, ludo, and chess
  useEffect(() => {
    if (!activeUid) return;
    setGamePresence(activeUid, selectedGame || 'hub').catch(() => {});
  }, [activeUid, selectedGame]);

  // Real-time Firestore Match Subscription
  useEffect(() => {
    if (!isOnlineMode || !activeMatchId || !activeUid) return;

    const unsubscribe = subscribeToGameMatch(
      activeMatchId,
      (match) => {
        if (!match) {
          onShowToast('Match room was closed');
          setOnlineMatch(null);
          setActiveMatchId(null);
          setIsOnlineMode(false);
          setSelectedGame(null);
          setView('home');
          return;
        }

        setOnlineMatch(match);
        setSelectedGame(match.gameType);

        if (match.status === 'waiting') {
          if (match.gameType === 'ludo') {
            setLudo(onlineMatchToLudoState(match));
            setChess(null);
            // Keep host on ludo-setup while copying room code before tapping Start Game
            if (viewRef.current !== 'ludo-setup') {
              setView('matchmaking');
            }
            return;
          }
          setView('matchmaking');
          return;
        }

        // Active or finished game — immediately open full-screen board when matched
        const wasWaiting = viewRef.current !== 'game';
        setView('game');
        if (match.gameType === 'ludo') {
          const nextLudo = onlineMatchToLudoState(match);
          setLudo(nextLudo);
          setChess(null);
          if (wasWaiting && match.status === 'playing') {
            onShowToast('Opponent matched! Ludo started');
          }
          if (
            nextLudo.gameOver &&
            resultShownForMatchRef.current !== match.matchId
          ) {
            resultShownForMatchRef.current = match.matchId;
            setResultModal({
              title: `${nextLudo.winnerName || 'Winner'} Wins Ludo!`,
              summary: 'All 4 tokens reached the home goal.',
            });
          }
        } else {
          setChess((prev) => {
            const incoming = onlineMatchToChessState(match);
            if (
              prev &&
              !incoming.gameOver &&
              prev.turn === incoming.turn &&
              prev.history.length === incoming.history.length
            ) {
              return {
                ...incoming,
                selected: prev.selected,
                legalTargets: prev.legalTargets,
                pendingPromotion: prev.pendingPromotion,
              };
            }
            return incoming;
          });
          setLudo(null);
          if (
            match.status === 'finished' &&
            resultShownForMatchRef.current !== match.matchId
          ) {
            resultShownForMatchRef.current = match.matchId;
            setResultModal({
              title: match.resultText || 'Match Finished',
              summary: `Completed in ${match.history?.length || 0} moves.`,
            });
          }
        }
      },
      () => {
        onShowToast('Connection issue syncing match');
      }
    );

    return () => unsubscribe();
  }, [isOnlineMode, activeMatchId, activeUid]);

  // Real-time Firestore Match Chat Subscription (also delivers Ludo emoji reactions)
  useEffect(() => {
    if (!isOnlineMode || !activeMatchId || !activeUid) {
      setOnlineMessages((prev) => (prev.length === 0 ? prev : []));
      seenEmojiMsgIdsRef.current = new Set();
      emojiInitMatchIdRef.current = null;
      return;
    }

    const unsubscribe = subscribeToMatchMessages(
      activeMatchId,
      (msgs) => {
        setOnlineMessages(msgs);
        const isInitialForMatch = emojiInitMatchIdRef.current !== activeMatchId;
        if (isInitialForMatch) {
          emojiInitMatchIdRef.current = activeMatchId;
          const initSet = new Set<string>();
          msgs.forEach((m) => {
            if (m.text.startsWith(EMOJI_MSG_PREFIX)) initSet.add(m.id);
          });
          seenEmojiMsgIdsRef.current = initSet;
          return;
        }
        msgs.forEach((m) => {
          if (
            m.text.startsWith(EMOJI_MSG_PREFIX) &&
            !seenEmojiMsgIdsRef.current.has(m.id)
          ) {
            seenEmojiMsgIdsRef.current.add(m.id);
            const emoji = m.text.slice(EMOJI_MSG_PREFIX.length).trim();
            if (emoji && m.senderUid !== activeUid) {
              triggerEmojiPop(m.senderUid, emoji);
            }
          }
        });
      },
      () => {
        // Non-fatal if waiting room listener closes
      }
    );

    return () => unsubscribe();
  }, [isOnlineMode, activeMatchId, activeUid]);

  const ensureSignedInUser = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await syncUserProfile({
          uid: result.user.uid,
          displayName: result.user.displayName,
          email: result.user.email,
          photoURL: result.user.photoURL,
        });
        return result.user;
      }
      return null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        onShowToast('Sign in with Gmail to play online with real players');
      } else {
        onShowToast('Please sign in with Gmail first');
      }
      return null;
    }
  };

  const openLudoSetup = () => {
    setSelectedGame('ludo');
    setLudoMode('2p');
    setFriendRoomCode(null);
    friendRoomAutoTriedRef.current = false;
    setView('ludo-setup');
  };

  const openChessSetup = () => {
    setSelectedGame('chess');
    setView('chess-setup');
  };

  const startOnlineMatchmaking = async (
    gameType: GameType,
    maxPlayers: 2 | 4 = gameType === 'chess' ? 2 : 4
  ) => {
    if (isConnecting) return;
    setIsConnecting(true);
    try {
      const signedIn = await ensureSignedInUser();
      if (!signedIn) return;

      const display = signedIn.displayName || shortPlayer;
      const match = await findOrCreateOnlineMatch({
        uid: signedIn.uid,
        displayName: display,
        gameType,
        maxPlayers,
        timeControlSec: gameType === 'chess' ? selectedChessTimeSec : undefined,
      });

      resultShownForMatchRef.current = null;
      botBusyRef.current = false;
      setResultModal(null);
      setSimDisconnected(false);
      setIsOnlineMode(true);
      setSelectedGame(gameType);
      setActiveMatchId(match.matchId);
      setOnlineMatch(match);

      setChatByMatch((prev) => ({
        ...prev,
        [match.matchId]: [
          {
            id: `init_${match.matchId}`,
            sender: 'System',
            time: formatTimeNow(),
            text:
              gameType === 'ludo'
                ? `Ludo (${maxPlayers}P) Room ${match.matchId} ready — matching players…`
                : `Online Room ${match.matchId} ready. Share the code or wait for players!`,
            system: true,
          },
        ],
      }));

      if (gameType === 'ludo') {
        setLudo(onlineMatchToLudoState(match));
        setChess(null);
        if (match.status === 'playing') {
          setView('game');
          onShowToast(`Matched! Ludo (${maxPlayers}P) started`);
        } else {
          setView('matchmaking');
          onShowToast(`Matching ${match.participantUids.length}/${maxPlayers} players…`);
        }
      } else if (match.status === 'playing') {
        setChess(onlineMatchToChessState(match));
        setLudo(null);
        setView('game');
        onShowToast('Matched! Playing CHESS online');
      } else {
        setView('matchmaking');
        onShowToast(`Room ${match.matchId} created — waiting for opponent`);
      }
    } catch {
      onShowToast('Could not connect to online matchmaking');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = roomCodeInput.trim().toUpperCase();
    if (!code) {
      onShowToast('Enter a valid Room Code');
      return;
    }
    if (isConnecting) return;
    setIsConnecting(true);
    try {
      const signedIn = await ensureSignedInUser();
      if (!signedIn) return;

      const match = await joinOnlineMatchById(
        code,
        signedIn.uid,
        signedIn.displayName || shortPlayer
      );
      resultShownForMatchRef.current = null;
      botBusyRef.current = false;
      setResultModal(null);
      setSimDisconnected(false);
      setIsOnlineMode(true);
      setSelectedGame(match.gameType);
      setActiveMatchId(match.matchId);
      setOnlineMatch(match);
      setRoomCodeInput('');

      if (match.gameType === 'ludo') {
        setLudo(onlineMatchToLudoState(match));
        setChess(null);
        if (match.status === 'playing') {
          setView('game');
          onShowToast(`Joined ${match.matchId}! Game started`);
        } else {
          setView('matchmaking');
          onShowToast(`Joined room ${match.matchId}`);
        }
      } else if (match.status === 'playing') {
        setChess(onlineMatchToChessState(match));
        setLudo(null);
        setView('game');
        onShowToast(`Joined ${match.matchId}!`);
      } else {
        setView('matchmaking');
        onShowToast(`Joined room ${match.matchId}`);
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to join room');
    } finally {
      setIsConnecting(false);
    }
  };

  const createLudoFriendRoomInline = async (autoOpenGame = false) => {
    if (friendRoomCreating || isConnecting) return;
    setFriendRoomCreating(true);
    try {
      const signedIn = await ensureSignedInUser();
      if (!signedIn) return;

      const display = signedIn.displayName || shortPlayer;
      const match = await createPrivateFriendMatch({
        uid: signedIn.uid,
        displayName: display,
        gameType: 'ludo',
        maxPlayers: 2,
      });

      resultShownForMatchRef.current = null;
      botBusyRef.current = false;
      setResultModal(null);
      setSimDisconnected(false);
      setIsOnlineMode(true);
      setSelectedGame('ludo');
      setActiveMatchId(match.matchId);
      setOnlineMatch(match);
      setFriendRoomCode(match.matchId);
      setLudo(onlineMatchToLudoState(match));
      setChess(null);

      setChatByMatch((prev) => ({
        ...prev,
        [match.matchId]: [
          {
            id: `init_${match.matchId}`,
            sender: 'System',
            time: formatTimeNow(),
            text: `Friend Room ${match.matchId} created! Share the code with your friend.`,
            system: true,
          },
        ],
      }));

      if (autoOpenGame) {
        setView(match.status === 'playing' ? 'game' : 'matchmaking');
        onShowToast(`Share code ${match.matchId} — game starts when friend joins`);
      } else {
        onShowToast(`Room Code ready: ${match.matchId}`);
      }
    } catch {
      onShowToast('Could not create Friend Room');
    } finally {
      setFriendRoomCreating(false);
    }
  };

  // Auto-generate a Friend Room code when user selects Friends on Ludo setup
  useEffect(() => {
    if (
      view === 'ludo-setup' &&
      ludoMode === 'friends' &&
      activeUid &&
      !friendRoomCode &&
      !friendRoomCreating &&
      !friendRoomAutoTriedRef.current
    ) {
      friendRoomAutoTriedRef.current = true;
      void createLudoFriendRoomInline(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, ludoMode, activeUid, friendRoomCode, friendRoomCreating]);

  useEffect(() => {
    if (!initialGame) return;
    if (initialGame === 'ludo') {
      openLudoSetup();
    } else if (initialGame === 'chess') {
      openChessSetup();
    } else {
      void startOnlineMatchmaking(initialGame, 2);
    }
    onConsumedInitialGame?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGame]);

  const handleCopyRoomCode = async () => {
    if (!activeMatchId) return;
    try {
      await navigator.clipboard.writeText(activeMatchId);
      setCopiedCode(true);
      onShowToast(`Copied Room Code: ${activeMatchId}`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onShowToast(`Room Code: ${activeMatchId}`);
    }
  };

  const handleInviteFriend = async () => {
    if (!activeMatchId || !selectedGame) return;
    const gameLabel = selectedGame === 'ludo' ? 'Ludo' : 'Chess';
    const inviteText = `Join my MEEi Games ${gameLabel} room! Enter Room Code in Join Friend: ${activeMatchId}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `MEEi Games · ${gameLabel} Invite`,
          text: inviteText,
        });
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(inviteText);
      onShowToast(`Invite copied! Send code ${activeMatchId} to your friend`);
    } catch {
      onShowToast(`Share Room Code: ${activeMatchId}`);
    }
  };

  // =====================================================================
  // LUDO TURN & SYNC ENGINE
  // =====================================================================
  const getMovableTokens = (st: LudoState, playerIdx: number): number[] => {
    if (!st.diceRolled || st.gameOver) return [];
    const p = st.players[playerIdx];
    if (!p) return [];
    return p.tokens
      .map((prog, idx) => (canLudoTokenMove(prog, st.diceValue) ? idx : -1))
      .filter((idx) => idx !== -1);
  };

  const moveLudoToken = (playerIdx: number, tokenIdx: number) => {
    if (!ludo || ludo.gameOver || ludo.turnIdx !== playerIdx || !ludo.diceRolled) {
      return;
    }
    if (simDisconnected) {
      onShowToast('Reconnect to move tokens');
      return;
    }
    const movable = getMovableTokens(ludo, playerIdx);
    if (!movable.includes(tokenIdx)) return;

    const nextPlayers = ludo.players.map((p) => ({
      ...p,
      tokens: [...p.tokens],
    }));
    const player = nextPlayers[playerIdx];
    const cfg = LUDO_COLORS[player.colorIdx];
    const currProg = player.tokens[tokenIdx];
    const nextProg = currProg === -1 ? 0 : currProg + (ludo.diceValue || 0);
    player.tokens[tokenIdx] = nextProg;

    let captureNote: string | null = null;
    if (nextProg >= 0 && nextProg <= 50) {
      const targetMainIdx = (cfg.startOffset + nextProg) % 52;
      if (!LUDO_SAFE_INDICES.has(targetMainIdx)) {
        nextPlayers.forEach((otherP, oIdx) => {
          if (oIdx === playerIdx) return;
          const oCfg = LUDO_COLORS[otherP.colorIdx];
          otherP.tokens.forEach((oProg, oTIdx) => {
            if (oProg >= 0 && oProg <= 50) {
              const oMainIdx = (oCfg.startOffset + oProg) % 52;
              if (oMainIdx === targetMainIdx) {
                otherP.tokens[oTIdx] = -1;
                captureNote = `${player.username} captured ${otherP.username}'s token!`;
                if (activeMatchId) {
                  appendSystemChat(activeMatchId, captureNote);
                }
              }
            }
          });
        });
      }
    }

    if (player.tokens.every((t) => t === 56)) {
      const winInstruction = `${player.username} brought all 4 tokens home!`;
      const finishedState: LudoState = {
        ...ludo,
        players: nextPlayers,
        diceRolled: false,
        diceValue: null,
        gameOver: true,
        winnerName: player.username,
        instruction: winInstruction,
      };
      setLudo(finishedState);
      if (activeMatchId) {
        appendSystemChat(activeMatchId, `${player.username} won Ludo!`);
      }
      if (!isOnlineMode) {
        setResultModal({
          title: `${player.username} Wins Ludo!`,
          summary: 'All 4 tokens reached the home goal.',
        });
      } else if (activeMatchId) {
        updateGameMatchState(activeMatchId, {
          status: 'finished',
          ludoTokens: ludoPlayersToFlatTokens(nextPlayers),
          diceRolled: false,
          diceValue: 0,
          winnerName: player.username,
          instruction: winInstruction,
        }).catch(() => {});
      }
      return;
    }

    const bonusRoll = ludo.diceValue === 6;
    const nextTurnIdx = bonusRoll ? ludo.turnIdx : (ludo.turnIdx + 1) % activeSeatCount;
    const nextInstruction = captureNote
      ? `${captureNote} ${nextPlayers[nextTurnIdx].username}'s turn.`
      : bonusRoll
      ? `Rolled 6! ${nextPlayers[nextTurnIdx].username} gets a bonus roll.`
      : `${nextPlayers[nextTurnIdx].username}'s turn to roll.`;

    const updatedState: LudoState = {
      ...ludo,
      players: nextPlayers,
      turnIdx: nextTurnIdx,
      diceRolled: false,
      diceValue: null,
      instruction: nextInstruction,
    };
    setLudo(updatedState);

      playLudoSound(captureNote ? 'capture' : 'move');
      if (isOnlineMode && activeMatchId) {
        updateGameMatchState(activeMatchId, {
          turnIdx: nextTurnIdx,
          diceRolled: false,
          diceValue: 0,
          ludoTokens: ludoPlayersToFlatTokens(nextPlayers),
          instruction: nextInstruction,
        }).catch(() => {
          onShowToast('Failed to sync move');
        });
      }
    };

  const rollLudoDice = () => {
    if (!ludo || ludo.gameOver || ludo.rollingAnim || ludo.diceRolled) return;
    if (isOnlineMode && onlineMatch?.status === 'waiting') {
      onShowToast('Waiting for players to join…');
      return;
    }
    if (simDisconnected) {
      onShowToast('Reconnect to roll dice');
      return;
    }

    const snapshotTurn = ludo.turnIdx;
    playLudoSound('roll');
    setLudo((prev) => (prev ? { ...prev, rollingAnim: true } : prev));

    window.setTimeout(() => {
      const rolled = Math.floor(Math.random() * 6) + 1;
      const activeP = ludo.players[snapshotTurn];
      const nextState: LudoState = {
        ...ludo,
        rollingAnim: false,
        diceValue: rolled,
        diceRolled: true,
      };
      const movable = getMovableTokens(nextState, snapshotTurn);
      const nextInstruction =
        movable.length === 0
          ? `${activeP.username} rolled ${rolled} — no legal moves. Passing turn…`
          : `${activeP.username} rolled ${rolled} — tap a pulsing token to move.`;

      setLudo({
        ...nextState,
        instruction: nextInstruction,
      });

      if (isOnlineMode && activeMatchId) {
        updateGameMatchState(activeMatchId, {
          diceValue: rolled,
          diceRolled: true,
          instruction: nextInstruction,
        }).catch(() => {});
      }
    }, 340);
  };

  // Auto pass when rolled & zero movable tokens, or bot turn automation
  useEffect(() => {
    if (
      view !== 'game' ||
      selectedGame !== 'ludo' ||
      !ludo ||
      ludo.gameOver ||
      simDisconnected ||
      (isOnlineMode && onlineMatch?.status === 'waiting')
    ) {
      return;
    }

    const activeP = ludo.players[ludo.turnIdx];
    if (!activeP) return;

    const canActForCurrentTurn = isOnlineMode
      ? activeP.isHuman
        ? ludo.turnIdx === mySeatIdx
        : isHost
      : true;

    if (!canActForCurrentTurn) return;

    if (ludo.diceRolled) {
      const movable = getMovableTokens(ludo, ludo.turnIdx);
      if (movable.length === 0) {
        const timer = window.setTimeout(() => {
          const nextTurnIdx = (ludo.turnIdx + 1) % activeSeatCount;
          const nextInstruction = `${ludo.players[nextTurnIdx].username}'s turn to roll.`;
          setLudo((prev) =>
            prev && !prev.gameOver
              ? {
                  ...prev,
                  turnIdx: nextTurnIdx,
                  diceRolled: false,
                  diceValue: null,
                  instruction: nextInstruction,
                }
              : prev
          );
          if (isOnlineMode && activeMatchId) {
            updateGameMatchState(activeMatchId, {
              turnIdx: nextTurnIdx,
              diceRolled: false,
              diceValue: 0,
              instruction: nextInstruction,
            }).catch(() => {});
          }
        }, 750);
        return () => window.clearTimeout(timer);
      }

      if (!activeP.isHuman) {
        const timer = window.setTimeout(() => {
          moveLudoToken(ludo.turnIdx, movable[0]);
        }, 550);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    if (!activeP.isHuman && !ludo.rollingAnim && !botBusyRef.current) {
      botBusyRef.current = true;
      const timer = window.setTimeout(() => {
        botBusyRef.current = false;
        rollLudoDice();
      }, 650);
      return () => {
        botBusyRef.current = false;
        window.clearTimeout(timer);
      };
    }
  }, [ludo, view, selectedGame, simDisconnected, isOnlineMode, onlineMatch?.status, mySeatIdx, isHost, activeMatchId, activeSeatCount]);

  // =====================================================================
  // CHESS MOVE FINALIZATION + ONLINE SYNC + OPTIONAL BOT
  // =====================================================================
  const finalizeChessMove = (
    fromR: number,
    fromC: number,
    toR: number,
    toC: number,
    special: ChessMoveTarget['special'],
    promoType: ChessPieceType | null
  ) => {
    if (!chess || chess.gameOver) return;
    const moving = chess.board[fromR][fromC];
    if (!moving) return;

    const capturedTarget = chess.board[toR][toC] || special === 'enpassant';
    const nextBoard = applyMoveToBoardCopy(
      chess.board,
      fromR,
      fromC,
      toR,
      toC,
      special,
      promoType
    );

    const nextCastling = { ...chess.castling };
    if (moving.type === 'k') {
      if (moving.color === 'w') {
        nextCastling.wK = false;
        nextCastling.wQ = false;
      } else {
        nextCastling.bK = false;
        nextCastling.bQ = false;
      }
    }
    if (moving.type === 'r') {
      if (fromR === 7 && fromC === 7) nextCastling.wK = false;
      if (fromR === 7 && fromC === 0) nextCastling.wQ = false;
      if (fromR === 0 && fromC === 7) nextCastling.bK = false;
      if (fromR === 0 && fromC === 0) nextCastling.bQ = false;
    }
    if (toR === 7 && toC === 7) nextCastling.wK = false;
    if (toR === 7 && toC === 0) nextCastling.wQ = false;
    if (toR === 0 && toC === 7) nextCastling.bK = false;
    if (toR === 0 && toC === 0) nextCastling.bQ = false;

    const nextEnPassant: [number, number] | null =
      special === 'double' ? [(fromR + toR) / 2, fromC] : null;
    const nextClock =
      moving.type === 'p' || capturedTarget ? 0 : chess.halfMoveClock + 1;

    const notation = `${coordToAlgebraic(fromR, fromC)}→${coordToAlgebraic(
      toR,
      toC
    )}${promoType ? '=' + promoType.toUpperCase() : ''}`;

    const nowMs = Date.now();
    const elapsedMs = Math.max(0, nowMs - (chess.lastMoveAtMs || nowMs));
    const nextWhiteMs =
      chess.turn === 'w' ? Math.max(0, chess.whiteTimeMs - elapsedMs) : chess.whiteTimeMs;
    const nextBlackMs =
      chess.turn === 'b' ? Math.max(0, chess.blackTimeMs - elapsedMs) : chess.blackTimeMs;

    const nextTurn: ChessColor = chess.turn === 'w' ? 'b' : 'w';
    const draftState: ChessState = {
      board: nextBoard,
      turn: nextTurn,
      selected: null,
      legalTargets: [],
      castling: nextCastling,
      enPassant: nextEnPassant,
      halfMoveClock: nextClock,
      history: [...chess.history, notation].slice(-250),
      pendingPromotion: null,
      gameOver: false,
      resultText: null,
      timeControlSec: chess.timeControlSec,
      whiteTimeMs: nextWhiteMs,
      blackTimeMs: nextBlackMs,
      lastMoveAtMs: nowMs,
    };

    const nextHasMoves = hasAnyLegalMove(draftState, nextTurn);
    const nextInCheck = isInCheck(nextBoard, nextTurn);

    let finalState = draftState;
    if (!nextHasMoves && nextInCheck) {
      const winnerLabel = nextTurn === 'w' ? 'Black' : 'White';
      const resultText = `Checkmate — ${winnerLabel} wins!`;
      finalState = { ...draftState, gameOver: true, resultText };
      if (activeMatchId) appendSystemChat(activeMatchId, resultText);
      if (!isOnlineMode) {
        setResultModal({
          title: resultText,
          summary: `Decided after ${draftState.history.length} moves.`,
        });
      }
    } else if (!nextHasMoves && !nextInCheck) {
      const resultText = 'Draw by Stalemate';
      finalState = { ...draftState, gameOver: true, resultText };
      if (activeMatchId) appendSystemChat(activeMatchId, resultText);
      if (!isOnlineMode) {
        setResultModal({
          title: 'Draw — Stalemate',
          summary: 'No legal moves available and king is not in check.',
        });
      }
    } else if (nextClock >= 100) {
      const resultText = 'Draw (50-move rule)';
      finalState = { ...draftState, gameOver: true, resultText };
      if (activeMatchId) appendSystemChat(activeMatchId, resultText);
      if (!isOnlineMode) {
        setResultModal({
          title: 'Draw — 50-Move Rule',
          summary: 'Fifty moves without pawn advance or capture.',
        });
      }
    }

    setChess(finalState);
    playChessSound(nextInCheck ? 'check' : capturedTarget ? 'capture' : 'move');

    if (isOnlineMode && activeMatchId) {
      updateGameMatchState(activeMatchId, {
        status: finalState.gameOver ? 'finished' : 'playing',
        board: chessBoardToFlat(finalState.board),
        turn: finalState.turn,
        castling: finalState.castling,
        enPassantRow: finalState.enPassant ? finalState.enPassant[0] : -1,
        enPassantCol: finalState.enPassant ? finalState.enPassant[1] : -1,
        halfMoveClock: finalState.halfMoveClock,
        history: finalState.history,
        whiteTimeMs: finalState.whiteTimeMs,
        blackTimeMs: finalState.blackTimeMs,
        lastMoveAtMs: finalState.lastMoveAtMs,
        instruction: '',
        ...(finalState.resultText ? { resultText: finalState.resultText } : {}),
      }).catch(() => {
        onShowToast('Failed to sync Chess move');
      });
    }
  };

  // Live 250ms Chess clock tick & automatic timeout resolution
  useEffect(() => {
    if (view !== 'game' || selectedGame !== 'chess' || !chess || chess.gameOver || simDisconnected) {
      return;
    }
    const id = window.setInterval(() => {
      const now = Date.now();
      setClockTickNow(now);
      const elapsed = Math.max(0, now - (chess.lastMoveAtMs || now));
      const rem =
        chess.turn === 'w' ? chess.whiteTimeMs - elapsed : chess.blackTimeMs - elapsed;
      if (rem <= 0) {
        const winnerLabel = chess.turn === 'w' ? 'Black' : 'White';
        const resultText = `Time Out — ${winnerLabel} wins!`;
        const wFinal = chess.turn === 'w' ? 0 : chess.whiteTimeMs;
        const bFinal = chess.turn === 'b' ? 0 : chess.blackTimeMs;
        setChess((prev) =>
          prev && !prev.gameOver
            ? {
                ...prev,
                whiteTimeMs: wFinal,
                blackTimeMs: bFinal,
                gameOver: true,
                resultText,
              }
            : prev
        );
        if (activeMatchId) appendSystemChat(activeMatchId, resultText);
        if (isOnlineMode && activeMatchId) {
          updateGameMatchState(activeMatchId, {
            status: 'finished',
            whiteTimeMs: wFinal,
            blackTimeMs: bFinal,
            resultText,
          }).catch(() => {});
        } else {
          setResultModal({
            title: resultText,
            summary: `${chess.turn === 'w' ? 'White' : 'Black'} ran out of time (${Math.round(
              chess.timeControlSec / 60
            )}m format).`,
          });
        }
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [view, selectedGame, chess, simDisconnected, isOnlineMode, activeMatchId]);

  // Online-only multiplayer (robots disabled)
  const isOnlineBlackBot = false;
  const shouldBotPlayBlack = isOnlineBlackBot;

  useEffect(() => {
    if (
      view !== 'game' ||
      selectedGame !== 'chess' ||
      !chess ||
      chess.gameOver ||
      !shouldBotPlayBlack ||
      chess.turn !== 'b' ||
      chess.pendingPromotion ||
      simDisconnected
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      const candidates: {
        fr: number;
        fc: number;
        target: ChessMoveTarget;
        score: number;
      }[] = [];
      const valMap: Record<ChessPieceType, number> = {
        p: 1,
        n: 3,
        b: 3,
        r: 5,
        q: 9,
        k: 100,
      };
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = chess.board[r][c];
          if (p && p.color === 'b') {
            const moves = getLegalMovesForSquare(chess, r, c);
            for (const m of moves) {
              const targetPiece = chess.board[m.r][m.c];
              const captureScore = targetPiece ? valMap[targetPiece.type] * 10 : 0;
              candidates.push({
                fr: r,
                fc: c,
                target: m,
                score: captureScore + Math.random() * 2,
              });
            }
          }
        }
      }
      if (candidates.length === 0) return;
      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];
      finalizeChessMove(
        best.fr,
        best.fc,
        best.target.r,
        best.target.c,
        best.target.special,
        best.target.special === 'promo' ? 'q' : null
      );
    }, 520);

    return () => window.clearTimeout(timer);
  }, [chess, shouldBotPlayBlack, view, selectedGame, simDisconnected]);

  const myChessColor: ChessColor =
    isOnlineMode && mySeatIdx === 1 ? 'b' : 'w';

  const handleChessSquareClick = (r: number, c: number) => {
    if (!chess || chess.gameOver || chess.pendingPromotion) return;
    if (simDisconnected) {
      onShowToast('Reconnect to move pieces');
      return;
    }

    if (isOnlineMode) {
      if (chess.turn !== myChessColor) {
        const oppName =
          chess.turn === 'w'
            ? onlineMatch?.playerNames[0] || 'White'
            : onlineMatch?.playerNames[1] || 'Black';
        onShowToast(`Waiting for ${oppName}'s move`);
        return;
      }
    } else if (chess.turn === 'b') {
      onShowToast('Waiting for Black move');
      return;
    }

    const clickedPiece = chess.board[r][c];
    const targetMatch = chess.legalTargets.find((t) => t.r === r && t.c === c);

    if (chess.selected && targetMatch) {
      const [fr, fc] = chess.selected;
      if (targetMatch.special === 'promo') {
        setChess((prev) =>
          prev
            ? {
                ...prev,
                pendingPromotion: {
                  fromR: fr,
                  fromC: fc,
                  toR: r,
                  toC: c,
                  special: 'promo',
                },
              }
            : prev
        );
        return;
      }
      finalizeChessMove(fr, fc, r, c, targetMatch.special, null);
      return;
    }

    if (clickedPiece && clickedPiece.color === chess.turn) {
      const legal = getLegalMovesForSquare(chess, r, c);
      setChess((prev) =>
        prev ? { ...prev, selected: [r, c], legalTargets: legal } : prev
      );
    } else {
      if (clickedPiece && clickedPiece.color !== chess.turn) {
        onShowToast(`It is ${chess.turn === 'w' ? 'White' : 'Black'}'s turn`);
      }
      setChess((prev) =>
        prev ? { ...prev, selected: null, legalTargets: [] } : prev
      );
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatchId) return;
    if (simDisconnected) {
      onShowToast('Reconnect before sending messages');
      return;
    }
    const now = Date.now();
    if (now - lastChatAtRef.current < 900) {
      onShowToast('Slow down — wait a second between messages');
      return;
    }
    const clean = sanitizeChatText(chatInput);
    if (!clean) return;
    lastChatAtRef.current = now;
    setChatInput('');

    if (isOnlineMode && activeUid) {
      try {
        await sendMatchMessage({
          matchId: activeMatchId,
          senderUid: activeUid,
          senderName: shortPlayer,
          text: clean,
        });
      } catch {
        onShowToast('Could not send message');
      }
      return;
    }

    setChatByMatch((prev) => ({
      ...prev,
      [activeMatchId]: [
        ...(prev[activeMatchId] || []),
        {
          id: `msg_${now}`,
          sender: shortPlayer,
          time: formatTimeNow(),
          text: clean,
          system: false,
        },
      ],
    }));
  };

  const localMessages = activeMatchId ? chatByMatch[activeMatchId] || [] : [];
  const combinedOnlineChat: ChatMsg[] = [
    ...localMessages,
    ...onlineMessages
      .filter((m) => !m.text.startsWith(EMOJI_MSG_PREFIX))
      .map((m) => ({
        id: m.id,
        sender: m.senderUid === activeUid ? `${m.senderName} (You)` : m.senderName,
        time: new Date(m.createdAtMs).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        text: m.text,
        system: false,
      })),
  ];
  const currentMessages = isOnlineMode ? combinedOnlineChat : localMessages;

  const LUDO_POSTER_SRC =
    '/assets/aistudio/file_00000000ef688211bbdc12e392e7d1f2_556881ea.png';
  const GREEDY_POSTER_SRC = '/greedy-poster.png';
  const CHESS_POSTER_SRC =
    '/assets/aistudio/file_00000000099882119950fb85d17676db_33d2458e.png';
  const liveDisplayCount = activeUid ? Math.max(1, livePlayerCount) : 0;

  return (
    <div
      className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar pb-8 relative bg-[#120B07]"
      style={{
        backgroundImage:
          view === 'home'
            ? 'radial-gradient(ellipse 95% 42% at 50% 0%, rgba(229, 185, 107, 0.16) 0%, rgba(92, 54, 22, 0.12) 40%, rgba(18, 11, 7, 0) 76%)'
            : undefined,
      }}
    >
      {/* Top Sticky Header (hidden during full-screen Ludo, Chess, or Greedy gameplay) */}
      {!(view === 'game' && (selectedGame === 'ludo' || selectedGame === 'greedy' || selectedGame === 'chess')) && (
      <header
        className={`sticky top-0 z-20 px-4 ${
          isStandaloneMobile ? 'pt-3.5' : 'pt-10'
        } pb-3 border-b border-[#E5B96B]/22 bg-[#140D09]/92 backdrop-blur-md`}
      >
        <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-3">
          <h1 className="font-serif text-[20px] sm:text-[22px] font-bold tracking-tight text-[#FAF3E8] whitespace-nowrap shrink-0 leading-none">
            MEEi Games
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            {/* Total Live Users Tracker (upper right) */}
            <button
              type="button"
              onClick={() => {
                if (!activeUid) {
                  ensureSignedInUser();
                } else {
                  const count = Math.max(1, livePlayerCount);
                  onShowToast(
                    `${count} ${count === 1 ? 'player' : 'players'} live in MEEi Games`
                  );
                }
              }}
              aria-label={`Total Live Users: ${liveDisplayCount}`}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#1F150E] border border-[#E5B96B]/30 text-[#FAF3E8] hover:border-[#E5B96B]/60 active:scale-[0.98] transition-all shrink-0 min-h-[36px] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D680]"
            >
              <Users className="w-3.5 h-3.5 text-[#E5B96B] shrink-0" aria-hidden="true" />
              <span
                className={`${
                  view !== 'home' ? 'hidden sm:inline' : 'inline'
                } text-[11px] font-semibold text-[#D9C6AE]`}
              >
                Total Live Users
              </span>
              <span className="text-[12px] font-extrabold tabular-nums text-[#F5D680]">
                {liveDisplayCount}
              </span>
            </button>

            {(view === 'ludo-setup' || view === 'chess-setup') && (
              <button
                type="button"
                onClick={() => setView('home')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#1F150E] border border-[#E5B96B]/30 text-[#FAF3E8] hover:border-[#E5B96B]/60 text-[11px] font-semibold shrink-0 min-h-[36px] whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#E5B96B]" />
                <span>Back</span>
              </button>
            )}

            {view === 'game' && (
              <button
                type="button"
                onClick={() => setShowExitModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#1F150E] border border-[#E5B96B]/30 text-[#FAF3E8] hover:border-[#E5B96B]/60 text-[11px] font-semibold shrink-0 min-h-[36px] whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#E5B96B]" />
                <span>Hub</span>
              </button>
            )}
          </div>
        </div>
      </header>
      )}

      {/* ================================================================= */}
      {/* VIEW 1: GAMES HOME HUB                                            */}
      {/* ================================================================= */}
      {view === 'home' && (
        <div className="@container w-full max-w-5xl mx-auto px-4 mt-5 space-y-5">
          {/* Primary Game Cards: Ludo First, Greedy Second, Chess Third */}
          <div className="grid grid-cols-1 @xl:grid-cols-3 gap-5">
            {/* CARD 1: LUDO */}
            <article className="flex flex-col h-full rounded-[20px] bg-gradient-to-b from-[#231811] to-[#170F0A] border border-[#E5B96B]/32 overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.52)]">
              <div className="relative w-full aspect-[1808/870] overflow-hidden bg-[#1A1009] border-b border-[#E5B96B]/22 shrink-0">
                {!posterErrors.ludo ? (
                  <img
                    src={LUDO_POSTER_SRC}
                    alt="Ludo game poster"
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="async"
                    onError={() => setPosterErrors((prev) => ({ ...prev, ludo: true }))}
                    className="w-full h-full object-cover object-center block select-none"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#2E1D12] via-[#1C120B] to-[#120B07] flex items-center justify-center">
                    <span className="font-serif text-3xl font-bold tracking-wide text-[#F5D680]">
                      LUDO
                    </span>
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#170F0A]/75 to-transparent"
                />
              </div>

              <div className="p-3.5 sm:p-4 bg-[#170F0A] mt-auto">
                <button
                  type="button"
                  disabled={isConnecting}
                  aria-busy={isConnecting && selectedGame === 'ludo'}
                  onClick={openLudoSetup}
                  className="golden-shine-btn w-full h-[50px] px-6 rounded-[12px] border border-[#FFF2BE]/80 text-[#140B04] text-[15px] font-extrabold tracking-[0.02em] shadow-[0_8px_22px_rgba(212,175,55,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] hover:brightness-[1.06] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D680] transition-all duration-150 flex items-center justify-center whitespace-nowrap cursor-pointer disabled:opacity-70"
                >
                  Play Ludo
                </button>
              </div>
            </article>

            {/* CARD 2: GREEDY */}
            <article className="flex flex-col h-full rounded-[20px] bg-gradient-to-b from-[#231811] to-[#170F0A] border border-[#E5B96B]/32 overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.52)]">
              <div className="relative w-full aspect-[1808/870] overflow-hidden bg-[#1A1009] border-b border-[#E5B96B]/22 shrink-0">
                {!posterErrors.greedy ? (
                  <img
                    src={GREEDY_POSTER_SRC}
                    alt="Greedy game poster"
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="async"
                    onError={() => setPosterErrors((prev) => ({ ...prev, greedy: true }))}
                    className="w-full h-full object-cover object-center block select-none"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#2E1D12] via-[#1C120B] to-[#120B07] flex items-center justify-center">
                    <span className="font-serif text-3xl font-bold tracking-wide text-[#F5D680]">
                      GREEDY
                    </span>
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#170F0A]/75 to-transparent"
                />
              </div>

              <div className="p-3.5 sm:p-4 bg-[#170F0A] mt-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGame('greedy');
                    setView('game');
                  }}
                  className="golden-shine-btn w-full h-[50px] px-6 rounded-[12px] border border-[#FFF2BE]/80 text-[#140B04] text-[15px] font-extrabold tracking-[0.02em] shadow-[0_8px_22px_rgba(212,175,55,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] hover:brightness-[1.06] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D680] transition-all duration-150 flex items-center justify-center whitespace-nowrap cursor-pointer"
                >
                  Play Greedy
                </button>
              </div>
            </article>

            {/* CARD 3: CHESS */}
            <article className="flex flex-col h-full rounded-[20px] bg-gradient-to-b from-[#231811] to-[#170F0A] border border-[#E5B96B]/32 overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.52)]">
              <div className="relative w-full aspect-[1808/870] overflow-hidden bg-[#1A1009] border-b border-[#E5B96B]/22 shrink-0">
                {!posterErrors.chess ? (
                  <img
                    src={CHESS_POSTER_SRC}
                    alt="Chess game poster"
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="async"
                    onError={() => setPosterErrors((prev) => ({ ...prev, chess: true }))}
                    className="w-full h-full object-cover object-center block select-none"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#2E1D12] via-[#1C120B] to-[#120B07] flex items-center justify-center">
                    <span className="font-serif text-3xl font-bold tracking-wide text-[#F5D680]">
                      CHESS
                    </span>
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#170F0A]/75 to-transparent"
                />
              </div>

              <div className="p-3.5 sm:p-4 bg-[#170F0A] mt-auto">
                <button
                  type="button"
                  disabled={isConnecting}
                  aria-busy={isConnecting && selectedGame === 'chess'}
                  onClick={openChessSetup}
                  className="golden-shine-btn w-full h-[50px] px-6 rounded-[12px] border border-[#FFF2BE]/80 text-[#140B04] text-[15px] font-extrabold tracking-[0.02em] shadow-[0_8px_22px_rgba(212,175,55,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] hover:brightness-[1.06] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D680] transition-all duration-150 flex items-center justify-center whitespace-nowrap cursor-pointer disabled:opacity-70"
                >
                  Play Chess
                </button>
              </div>
            </article>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* GREEDY GAME FULL-SCREEN VIEW                                      */}
      {/* ================================================================= */}
      {view === 'game' && selectedGame === 'greedy' && (
        <div className="fixed inset-0 h-[100dvh] z-[80] bg-[#0B1736] flex flex-col overflow-hidden pt-[max(0.125rem,env(safe-area-inset-top))] pb-[max(0.25rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
          <div className="flex items-center justify-between px-3 py-1.5 bg-[#0B1736] border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setView('home');
                  setSelectedGame(null);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/10 border border-white/15 text-[#FAF3E8] hover:bg-white/15 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#F5D680]" />
                <span>MEEi Games</span>
              </button>
              <span className="text-xs font-bold text-[#F5D680]">GREEDY</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setView('home');
                setSelectedGame(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-[#FAF3E8] hover:bg-white/15 cursor-pointer"
            >
              Exit
            </button>
          </div>
          <iframe
            src="/greedy.html"
            title="Greedy Game"
            className="w-full flex-1 min-h-0 border-0 bg-[#0B1736]"
            allow="autoplay; fullscreen; encrypted-media"
          />
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 1B: LUDO MODE SETUP (2 PLAYERS, 4 PLAYERS, FRIENDS)          */}
      {/* ================================================================= */}
      {view === 'ludo-setup' && (
        <div className="w-full max-w-md mx-auto px-4 mt-5 space-y-4">
          <div className="rounded-[22px] bg-gradient-to-b from-[#231811] to-[#170F0A] border border-[#E5B96B]/34 p-4 sm:p-5 space-y-5 shadow-[0_14px_34px_rgba(0,0,0,0.52)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-[20px] font-bold text-[#FAF3E8] leading-tight">
                  Play Ludo
                </h2>
                <p className="text-[12px] text-[#C8B299] mt-0.5">
                  Choose players mode to start matching
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#2A1C12] border border-[#E5B96B]/35 flex items-center justify-center text-lg shrink-0">
                🎲
              </div>
            </div>

            {/* 3 Mode Options: 2 Players, 4 Players, Friends */}
            <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Ludo game mode">
              {([
                { id: '2p' as LudoMode, label: '2 Players', sub: '1 vs 1', icon: Users },
                { id: '4p' as LudoMode, label: '4 Players', sub: 'Full Table', icon: Crown },
                { id: 'friends' as LudoMode, label: 'Friends', sub: 'Room Code', icon: UserPlus },
              ]).map((opt) => {
                const Icon = opt.icon;
                const active = ludoMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setLudoMode(opt.id);
                      if (opt.id === 'friends' && !friendRoomCode) {
                        friendRoomAutoTriedRef.current = false;
                      }
                    }}
                    className={`rounded-2xl border p-3 flex flex-col items-center justify-center gap-1.5 min-h-[86px] transition-all cursor-pointer active:scale-[0.97] ${
                      active
                        ? 'bg-gradient-to-b from-[#E5B96B]/26 to-[#B8860B]/16 border-[#F5D680] shadow-[0_0_16px_rgba(229,185,107,0.28)]'
                        : 'bg-[#120B07]/75 border-[#E5B96B]/22 hover:border-[#E5B96B]/48'
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 ${active ? 'text-[#F5D680]' : 'text-[#C8B299]'}`}
                      aria-hidden="true"
                    />
                    <span
                      className={`text-[12px] font-extrabold leading-tight text-center ${
                        active ? 'text-[#FFF4CF]' : 'text-[#FAF3E8]'
                      }`}
                    >
                      {opt.label}
                    </span>
                    <span className="text-[10px] font-semibold text-[#C8B299]">
                      {opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 2 Players / 4 Players Action */}
            {(ludoMode === '2p' || ludoMode === '4p') && (
              <div className="space-y-3 pt-1">
                <div className="rounded-xl bg-[#120B07] border border-[#E5B96B]/20 px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-[#C8B299] font-semibold">Selected Mode</span>
                  <span className="text-[#F5D680] font-extrabold">
                    {ludoMode === '2p' ? '2 Players · Live Match' : '4 Players · Live Match'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isConnecting}
                  onClick={() =>
                    void startOnlineMatchmaking('ludo', ludoMode === '2p' ? 2 : 4)
                  }
                  className="golden-shine-btn w-full h-[52px] px-6 rounded-[13px] border border-[#FFF2BE]/85 text-[#140B04] text-[15px] font-extrabold tracking-[0.02em] shadow-[0_8px_22px_rgba(212,175,55,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] hover:brightness-[1.06] active:scale-[0.985] transition-all flex items-center justify-center whitespace-nowrap cursor-pointer disabled:opacity-70"
                >
                  {isConnecting ? 'Matching…' : 'Play Now'}
                </button>
              </div>
            )}

            {/* Friends Mode: Auto Room Code + Copy + Start Game + Join Friend */}
            {ludoMode === 'friends' && (
              <div className="space-y-3.5 pt-1">
                <div className="rounded-2xl bg-[#120B07] border border-[#E5B96B]/28 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-semibold text-[#C8B299] uppercase tracking-wider">
                        Your Room Code
                      </p>
                      <p className="text-[16px] font-mono font-extrabold text-[#F5D680] tracking-wider truncate mt-0.5">
                        {friendRoomCode
                          ? friendRoomCode
                          : friendRoomCreating
                          ? 'Creating…'
                          : 'Tap to generate'}
                      </p>
                    </div>
                    {friendRoomCode ? (
                      <button
                        type="button"
                        onClick={handleCopyRoomCode}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#281C14] border border-[#E5B96B]/38 text-[#FAF3E8] hover:border-[#F5D680] text-[11px] font-bold shrink-0 cursor-pointer active:scale-95"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-[#F5D680]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#E5B96B]" />
                        )}
                        <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={friendRoomCreating}
                        onClick={() => void createLudoFriendRoomInline(false)}
                        className="px-3 py-2 rounded-xl bg-[#281C14] border border-[#E5B96B]/38 text-[#F5D680] text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-60"
                      >
                        {friendRoomCreating ? 'Creating…' : 'Create Code'}
                      </button>
                    )}
                  </div>

                  {friendRoomCode && (
                    <button
                      type="button"
                      onClick={handleInviteFriend}
                      className="w-full h-9 rounded-xl bg-[#241810] border border-[#E5B96B]/28 text-[#FAF3E8] text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#E5B96B]/60"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#E5B96B]" />
                      <span>Share Room Code</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={friendRoomCreating || isConnecting}
                  onClick={() => {
                    if (friendRoomCode && onlineMatch) {
                      setLudo(onlineMatchToLudoState(onlineMatch));
                      setChess(null);
                      setView(onlineMatch.status === 'playing' ? 'game' : 'matchmaking');
                      onShowToast(`Waiting for friend — Code: ${friendRoomCode}`);
                    } else {
                      void createLudoFriendRoomInline(true);
                    }
                  }}
                  className="golden-shine-btn w-full h-[52px] px-6 rounded-[13px] border border-[#FFF2BE]/85 text-[#140B04] text-[15px] font-extrabold tracking-[0.02em] shadow-[0_8px_22px_rgba(212,175,55,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] hover:brightness-[1.06] active:scale-[0.985] transition-all flex items-center justify-center whitespace-nowrap cursor-pointer disabled:opacity-70"
                >
                  {friendRoomCreating ? 'Starting…' : 'Start Game'}
                </button>

                {/* Join Friend's Room Code */}
                <form
                  onSubmit={handleJoinByCode}
                  className="pt-3 border-t border-[#E5B96B]/18 space-y-2"
                >
                  <label
                    htmlFor="meei-ludo-join-code"
                    className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#F7EEDD]"
                  >
                    <Hash className="w-3.5 h-3.5 text-[#E5B96B]" aria-hidden="true" />
                    <span>Join Friend Room</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="meei-ludo-join-code"
                      type="text"
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                      placeholder="Enter friend's room code"
                      className="flex-1 min-w-0 h-11 px-3 rounded-xl bg-[#120B07] border border-[#E5B96B]/28 text-[#FAF3E8] placeholder:text-[#8E7C69] text-xs font-mono uppercase outline-none focus:border-[#E5B96B]/70"
                    />
                    <button
                      type="submit"
                      disabled={isConnecting}
                      className="h-11 px-4 rounded-xl bg-[#2A1C12] border border-[#E5B96B]/45 text-[#F5D680] text-xs font-extrabold shrink-0 cursor-pointer hover:border-[#F5D680] active:scale-95 disabled:opacity-60"
                    >
                      Join
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 1C: CHESS TIME SELECTION SETUP (3 MIN, 5 MIN, 10 MIN)        */}
      {/* ================================================================= */}
      {view === 'chess-setup' && (
        <div className="w-full max-w-md mx-auto px-4 mt-5 space-y-4">
          <div className="rounded-[22px] bg-gradient-to-b from-[#231811] to-[#170F0A] border border-[#E5B96B]/34 p-4 sm:p-5 space-y-5 shadow-[0_14px_34px_rgba(0,0,0,0.52)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-[20px] font-bold text-[#FAF3E8] leading-tight">
                  Play Chess
                </h2>
                <p className="text-[12px] text-[#C8B299] mt-0.5">
                  Select time control and tap Match
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#2A1C12] border border-[#E5B96B]/35 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-[#F5D680]" aria-hidden="true" />
              </div>
            </div>

            {/* 3 Time Options: 3 Minute, 5 Minute, 10 Minute */}
            <div
              className="grid grid-cols-3 gap-2.5"
              role="radiogroup"
              aria-label="Chess match time control"
            >
              {CHESS_TIME_CONTROLS.map((tc) => {
                const active = selectedChessTimeSec === tc.sec;
                return (
                  <button
                    key={tc.sec}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedChessTimeSec(tc.sec)}
                    className={`rounded-2xl border p-3 flex flex-col items-center justify-center gap-1.5 min-h-[90px] transition-all cursor-pointer active:scale-[0.97] ${
                      active
                        ? 'bg-gradient-to-b from-[#E5B96B]/26 to-[#B8860B]/16 border-[#F5D680] shadow-[0_0_16px_rgba(229,185,107,0.28)]'
                        : 'bg-[#120B07]/75 border-[#E5B96B]/22 hover:border-[#E5B96B]/48'
                    }`}
                  >
                    <Clock
                      className={`w-5 h-5 ${active ? 'text-[#F5D680]' : 'text-[#C8B299]'}`}
                      aria-hidden="true"
                    />
                    <span
                      className={`text-[13px] font-extrabold leading-tight text-center tabular-nums ${
                        active ? 'text-[#FFF4CF]' : 'text-[#FAF3E8]'
                      }`}
                    >
                      {tc.label}
                    </span>
                    <span className="text-[10px] font-semibold text-[#C8B299]">
                      {tc.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 pt-1">
              <div className="rounded-xl bg-[#120B07] border border-[#E5B96B]/20 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-[#C8B299] font-semibold">Selected Time</span>
                <span className="text-[#F5D680] font-extrabold tabular-nums">
                  {CHESS_TIME_CONTROLS.find((t) => t.sec === selectedChessTimeSec)?.label ||
                    '5 Minute'}
                </span>
              </div>

              <button
                type="button"
                disabled={isConnecting}
                onClick={() => void startOnlineMatchmaking('chess', 2)}
                className="golden-shine-btn w-full h-[52px] px-6 rounded-[13px] border border-[#FFF2BE]/85 text-[#140B04] text-[15px] font-extrabold tracking-[0.02em] shadow-[0_8px_22px_rgba(212,175,55,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] hover:brightness-[1.06] active:scale-[0.985] transition-all flex items-center justify-center whitespace-nowrap cursor-pointer disabled:opacity-70"
              >
                {isConnecting ? 'Matching…' : 'Match'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: FULL-PAGE CENTERED VS MATCHMAKING ARENA                   */}
      {/* ================================================================= */}
      {view === 'matchmaking' && selectedGame && (() => {
        const requiredCount = onlineMatch?.maxPlayers || (selectedGame === 'ludo' ? 4 : 2);
        const joinedCount = onlineMatch?.participantUids.length || 1;
        const isFriendRoom = Boolean(onlineMatch?.isPrivate || activeMatchId?.startsWith('FR_'));

        const myName =
          onlineMatch?.playerNames[mySeatIdx] || user?.displayName?.split(' ')[0] || shortPlayer;
        const peerIndex = (onlineMatch?.participantUids || []).findIndex(
          (uid) => uid && uid !== activeUid
        );
        const matchedPeerName = peerIndex >= 0 ? onlineMatch?.playerNames[peerIndex] : null;
        const reelFrames =
          selectedGame === 'ludo'
            ? [
                { icon: '🎲', bg: 'from-[#089C44] to-[#0D2E1B]' },
                { icon: '👤', bg: 'from-[#D97706] to-[#3B2106]' },
                { icon: '⚡', bg: 'from-[#188AE2] to-[#0C2645]' },
                { icon: '👑', bg: 'from-[#B45309] to-[#2B1707]' },
                { icon: '🎯', bg: 'from-[#E12026] to-[#3D0D11]' },
                { icon: '🔥', bg: 'from-[#854D0E] to-[#1F1206]' },
              ]
            : [
                { icon: '♟️', bg: 'from-[#4D7C0F] to-[#1A2E05]' },
                { icon: '👤', bg: 'from-[#B45309] to-[#2B1707]' },
                { icon: '♞', bg: 'from-[#334155] to-[#0F172A]' },
                { icon: '♛', bg: 'from-[#A16207] to-[#261A06]' },
                { icon: '⚡', bg: 'from-[#475569] to-[#0F172A]' },
                { icon: '♚', bg: 'from-[#78350F] to-[#1F1006]' },
              ];
        const currentReel = reelFrames[mmReelIdx % reelFrames.length];
        const reelPlayer =
          !isFriendRoom && mmDirectoryPlayers.length > 0
            ? mmDirectoryPlayers[mmReelIdx % mmDirectoryPlayers.length]
            : null;
        const reelBadgeLabel = isFriendRoom
          ? 'WAITING'
          : reelPlayer
          ? (reelPlayer.displayName.split(' ')[0] || reelPlayer.displayName).slice(0, 12)
          : `Player ${(mmReelIdx % Math.max(1, requiredCount - 1)) + 2}`;

        return (
          <div
            className="w-full max-w-md mx-auto px-4 py-6 min-h-[calc(100dvh-128px)] flex flex-col items-center justify-center gap-6 relative"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 44%, rgba(229, 185, 107, 0.2) 0%, rgba(92, 54, 22, 0.14) 36%, rgba(18, 11, 7, 0) 72%)',
            }}
          >
            {/* Top Mode & Timer Label */}
            <div className="flex flex-col items-center gap-1.5 text-center">
              <div className="flex items-center gap-2 text-[12px] font-bold text-[#F5D680]">
                <span>{selectedGame === 'ludo' ? 'Ludo' : 'Chess'}</span>
                <span aria-hidden="true" className="text-[#E5B96B]/60">·</span>
                <span>
                  {selectedGame === 'chess'
                    ? `${Math.round((onlineMatch?.timeControlSec || selectedChessTimeSec) / 60)} Minute`
                    : `${requiredCount} Players`}
                </span>
                <span aria-hidden="true" className="text-[#E5B96B]/60">·</span>
                <span className="tabular-nums text-[#FAF3E8]">{mmElapsed}s</span>
              </div>
              <h2 className="font-serif text-[22px] font-bold text-[#FAF3E8] mt-1">
                {isFriendRoom ? 'Waiting for Friend' : 'Matching Opponent…'}
              </h2>
            </div>

            {/* CENTERED VS ARENA */}
            <div className="w-full flex items-center justify-center gap-3 sm:gap-5 py-2">
              {/* LEFT: YOU */}
              <div className="flex flex-col items-center gap-2.5 flex-1 min-w-0 max-w-[126px]">
                <div className="relative w-[88px] h-[88px] sm:w-[96px] sm:h-[96px]">
                  <span
                    aria-hidden="true"
                    className="absolute -inset-1.5 rounded-full border-2 border-[#E5B96B]/55"
                  />
                  <div className="relative w-full h-full rounded-full overflow-hidden border-[3px] border-[#F5D680] bg-[#281A10] shadow-[0_10px_28px_rgba(229,185,107,0.32)] flex items-center justify-center">
                    {user?.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={myName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-black text-[#FFF4CF]">
                        {myName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#E5B96B] text-[#140B04] text-[9.5px] font-black tracking-wide border border-[#FFF2BE]">
                    YOU
                  </span>
                </div>
                <p className="text-[13px] font-extrabold text-[#FAF3E8] truncate w-full text-center mt-0.5">
                  {myName}
                </p>
              </div>

              {/* CENTER: GOLDEN VS MEDALLION */}
              <div className="relative shrink-0 flex items-center justify-center">
                <div className="vs-emblem-pulse w-14 h-14 sm:w-16 sm:h-16 rounded-full golden-shine-btn border-2 border-[#FFF2BE] flex items-center justify-center">
                  <span className="font-serif text-[20px] sm:text-[22px] font-black italic tracking-tight text-[#140B04] leading-none">
                    VS
                  </span>
                </div>
              </div>

              {/* RIGHT: FAST-CYCLING OPPONENT REEL */}
              <div className="flex flex-col items-center gap-2.5 flex-1 min-w-0 max-w-[126px]">
                <div className="relative w-[88px] h-[88px] sm:w-[96px] sm:h-[96px]">
                  {!matchedPeerName ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="vs-radar-ring absolute -inset-2 rounded-full border-2 border-dashed border-[#F5D680]/75 border-t-transparent"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1 rounded-full border border-[#E5B96B]/40 animate-ping"
                      />
                      <div
                        key={mmReelIdx}
                        className={`vs-reel-flash relative w-full h-full rounded-full overflow-hidden border-[3px] border-[#E5B96B]/80 bg-gradient-to-br ${currentReel.bg} shadow-[0_10px_28px_rgba(0,0,0,0.65)] flex items-center justify-center`}
                      >
                        {reelPlayer?.photoURL ? (
                          <img
                            src={reelPlayer.photoURL}
                            alt={reelBadgeLabel}
                            className="w-full h-full object-cover"
                          />
                        ) : reelPlayer ? (
                          <span className="text-2xl font-black text-white select-none">
                            {reelBadgeLabel.slice(0, 2).toUpperCase()}
                          </span>
                        ) : (
                          <span className="text-3xl leading-none select-none" aria-hidden="true">
                            {currentReel.icon}
                          </span>
                        )}
                      </div>
                      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#1F150E] text-[#F5D680] text-[10px] font-extrabold border border-[#E5B96B]/55 whitespace-nowrap max-w-[116px] truncate">
                        {reelBadgeLabel}
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="relative w-full h-full rounded-full border-[3px] border-emerald-400 bg-gradient-to-br from-[#065F46] to-[#022C22] shadow-[0_10px_28px_rgba(16,185,129,0.4)] flex items-center justify-center">
                        <span className="text-2xl font-black text-white">
                          {matchedPeerName.slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-emerald-500 text-[#052E16] text-[9.5px] font-black border border-emerald-200 whitespace-nowrap">
                        MATCHED
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[13px] font-extrabold text-[#F5D680] truncate w-full text-center mt-0.5">
                  {matchedPeerName ? matchedPeerName : 'Searching…'}
                </p>
              </div>
            </div>

            {/* Live Progress Status */}
            <div className="text-center space-y-2 w-full">
              <p className="text-[12.5px] font-bold text-[#FAF3E8] tabular-nums">
                {joinedCount}/{requiredCount} Players Joined
              </p>
              <div className="flex items-center justify-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F5D680] dot-1" />
                <span className="w-2 h-2 rounded-full bg-[#F5D680] dot-2" />
                <span className="w-2 h-2 rounded-full bg-[#F5D680] dot-3" />
              </div>
              <p className="text-[11px] text-[#C8B299]">
                {selectedGame === 'ludo'
                  ? `Game screen starts automatically when ${requiredCount} players match.`
                  : 'Chess starts automatically when your opponent joins.'}
              </p>
            </div>

            {/* 4-Player Ludo Compact Seat Chips */}
            {requiredCount === 4 && (
              <div className="w-full grid grid-cols-4 gap-2">
                {Array.from({ length: 4 }, (_, idx) => {
                  const seatName = onlineMatch?.playerNames[idx];
                  const isFilled = Boolean(seatName);
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border px-1.5 py-2 text-center transition-colors ${
                        isFilled
                          ? 'bg-[#251A11] border-[#E5B96B]/60'
                          : 'bg-[#170F0A]/80 border-[#E5B96B]/18'
                      }`}
                    >
                      <span
                        className={`block text-[10px] font-extrabold truncate ${
                          isFilled ? 'text-[#FAF3E8]' : 'text-[#8E7C69]'
                        }`}
                      >
                        {isFilled ? seatName : `P${idx + 1}`}
                      </span>
                      <span
                        className={`block text-[9px] font-bold mt-0.5 ${
                          isFilled ? 'text-emerald-400' : 'text-[#C8B299]/70'
                        }`}
                      >
                        {isFilled ? 'Ready' : '•••'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Room Code Block — Shown only for Friend Rooms */}
            {isFriendRoom && activeMatchId && (
              <div className="w-full rounded-2xl bg-[#1C140E] border border-[#E5B96B]/30 p-3.5 space-y-2.5 shadow-lg">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-[#C8B299] uppercase tracking-wider">
                      Room Code
                    </p>
                    <p className="text-[15px] font-mono font-extrabold text-[#F5D680] tracking-wider truncate">
                      {activeMatchId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyRoomCode}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#281C14] border border-[#E5B96B]/35 text-[#FAF3E8] hover:border-[#F5D680] text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-[#F5D680]" /> : <Copy className="w-3.5 h-3.5 text-[#E5B96B]" />}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleInviteFriend}
                  className="golden-shine-btn w-full h-11 rounded-xl border border-[#FFF2BE]/80 text-[#140B04] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Invite Friend</span>
                </button>
              </div>
            )}

            {/* Cancel Matchmaking Button */}
            <button
              type="button"
              onClick={() => {
                const matchToCancel = activeMatchId;
                const amHost = isHost && onlineMatch?.status === 'waiting';
                setOnlineMatch(null);
                setActiveMatchId(null);
                setIsOnlineMode(false);
                setView(selectedGame === 'chess' ? 'chess-setup' : selectedGame === 'ludo' ? 'ludo-setup' : 'home');
                if (amHost && matchToCancel) {
                  void cancelWaitingMatch(matchToCancel).catch(() => {});
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-[#1F150E] border border-[#E5B96B]/30 text-[#FAF3E8] hover:border-[#E5B96B]/60 text-xs font-bold cursor-pointer active:scale-95 transition-all"
            >
              Cancel Matching
            </button>
          </div>
        );
      })()}

      {/* ================================================================= */}
      {/* VIEW 3A: FULL-SCREEN LUDO BOARD STAGE (ONLY BOARD + 4 AVATARS/DICE) */}
      {/* ================================================================= */}
      {view === 'game' && selectedGame === 'ludo' && ludo && (() => {
        const isWaitingForPlayers = Boolean(isOnlineMode && onlineMatch?.status === 'waiting');
        const myTurnSeat = isOnlineMode ? mySeatIdx : 0;
        const activeTurnPlayer = ludo.players[ludo.turnIdx];
        const activeTurnLabel = activeTurnPlayer
          ? ludo.turnIdx === myTurnSeat
            ? ludo.diceRolled
              ? 'Your Turn · Move'
              : 'Your Turn · Roll'
            : `${activeTurnPlayer.username.replace(/\s*\([^)]+\)$/, '')}'s Turn`
          : '';

        const renderCornerPod = (
          cornerColorIdx: number,
          align: 'left' | 'right'
        ) => {
          const seatIdx = ludo.players.findIndex((p) => p.colorIdx === cornerColorIdx);
          const p = seatIdx >= 0 ? ludo.players[seatIdx] : null;
          const isInactiveSeat = !p || seatIdx >= activeSeatCount;
          const pUid =
            isOnlineMode && !isInactiveSeat
              ? onlineMatch?.participantUids[seatIdx] || null
              : null;
          const peerKey = pUid || `seat_${seatIdx >= 0 ? seatIdx : cornerColorIdx}`;
          const isMine = !isInactiveSeat && (isOnlineMode ? seatIdx === mySeatIdx : seatIdx === 0);
          const isTurn =
            !isInactiveSeat &&
            !isWaitingForPlayers &&
            seatIdx === ludo.turnIdx &&
            !ludo.gameOver;
          const canRoll =
            isTurn &&
            seatIdx === myTurnSeat &&
            !ludo.diceRolled &&
            !ludo.rollingAnim;
          const peerPhoto =
            !isMine && pUid
              ? mmDirectoryPlayers.find((u) => u.uid === pUid)?.photoURL || null
              : null;

          return (
            <LudoHudPod
              key={cornerColorIdx}
              player={p}
              cornerColorIdx={cornerColorIdx}
              seatIdx={seatIdx >= 0 ? seatIdx : cornerColorIdx}
              isTurn={isTurn}
              isMine={isMine}
              isInactive={isInactiveSeat}
              align={align}
              diceValue={ludo.diceValue}
              rollingAnim={ludo.rollingAnim}
              canRoll={canRoll}
              avatarUrl={isMine ? user?.photoURL : peerPhoto}
              peerUid={pUid}
              isAudioJoined={ludoAudio.isJoined}
              isMicMuted={ludoAudio.isMicMuted}
              isPeerMuted={Boolean(ludoAudio.mutedPeerUids[peerKey])}
              isRemoteMicOn={Boolean(pUid && ludoAudio.peerMicEnabled[pUid])}
              isSpeaking={Boolean(pUid && ludoAudio.speakingUids[pUid])}
              onToggleSelfMic={() => {
                void handleToggleSelfMic();
              }}
              onTogglePeerMute={handleTogglePeerMute}
              onRollDice={() => {
                if (isInactiveSeat || isWaitingForPlayers) return;
                if (ludo.turnIdx !== myTurnSeat) {
                  onShowToast(`Wait for ${ludo.players[ludo.turnIdx]?.username}'s turn`);
                  return;
                }
                rollLudoDice();
              }}
            />
          );
        };

        const ludoFullScreenContent = (
          <div
            className="fixed inset-0 z-[90] h-[100dvh] w-screen bg-[#0E0805] flex flex-col items-center justify-center overflow-hidden select-none px-2 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 50%, #2C1B10 0%, #140C07 65%, #090503 100%)',
            }}
          >
            <div className="w-full max-w-[min(calc(100vw-12px),calc(100dvh-176px),660px)] flex flex-col items-center justify-center gap-2 sm:gap-2.5 min-h-0">
              {/* Top 2 Corner Avatars + Dice (Green Top-Left & Yellow Top-Right) with centered Exit button */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 w-full shrink-0">
                {renderCornerPod(0, 'left')}
                <button
                  type="button"
                  onClick={() => setShowExitModal(true)}
                  aria-label="Exit Ludo match"
                  className="w-9 h-9 rounded-full bg-[#1B120C]/90 border border-[#E5B96B]/35 text-[#E5B96B] hover:border-[#F5D680]/80 flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0 shadow-md"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                {renderCornerPod(1, 'right')}
              </div>

              {/* Full-Screen Centered 15x15 Ludo Board */}
              <div className="w-full aspect-square mx-auto shrink-0">
                <div className="ludo-board-grid rounded-md border-2 border-[#E5B96B]/70 shadow-[0_14px_40px_rgba(0,0,0,0.72)]" role="grid" aria-label="Ludo Board">
                  {Array.from({ length: 225 }, (_, i) => {
                    const r = Math.floor(i / 15);
                    const c = i % 15;
                    const isTL = r < 6 && c < 6;
                    const isTR = r < 6 && c > 8;
                    const isBR = r > 8 && c > 8;
                    const isBL = r > 8 && c < 6;
                    const isCorner = isTL || isTR || isBR || isBL;

                    let bg = '#FFFFFF';
                    if (isTL) bg = '#089C44';
                    else if (isTR) bg = '#F4DC1E';
                    else if (isBR) bg = '#188AE2';
                    else if (isBL) bg = '#E12026';
                    else if (r === 7 && c >= 1 && c <= 5) bg = '#089C44';
                    else if (r === 6 && c === 1) bg = '#089C44';
                    else if (c === 7 && r >= 1 && r <= 5) bg = '#F4DC1E';
                    else if (r === 1 && c === 8) bg = '#F4DC1E';
                    else if (r === 7 && c >= 9 && c <= 13) bg = '#188AE2';
                    else if (r === 8 && c === 13) bg = '#188AE2';
                    else if (c === 7 && r >= 9 && r <= 13) bg = '#E12026';
                    else if (r === 13 && c === 6) bg = '#E12026';

                    const isStarTile =
                      (r === 2 && c === 6) ||
                      (r === 6 && c === 12) ||
                      (r === 12 && c === 8) ||
                      (r === 8 && c === 2);

                    let entryArrow: { symbol: string; color: string } | null = null;
                    if (r === 7 && c === 0) entryArrow = { symbol: '→', color: '#089C44' };
                    else if (r === 0 && c === 7) entryArrow = { symbol: '↓', color: '#CA8A04' };
                    else if (r === 7 && c === 14) entryArrow = { symbol: '←', color: '#188AE2' };
                    else if (r === 14 && c === 7) entryArrow = { symbol: '↑', color: '#E12026' };

                    return (
                      <div
                        key={i}
                        className="ludo-cell"
                        style={{
                          backgroundColor: bg,
                          border: isCorner ? 'none' : undefined,
                        }}
                      >
                        {isStarTile && (
                          <span className="text-[11px] leading-none text-slate-700 font-black" aria-hidden="true">
                            ☆
                          </span>
                        )}
                        {entryArrow && (
                          <span
                            className="text-[11px] leading-none font-black"
                            style={{ color: entryArrow.color }}
                            aria-hidden="true"
                          >
                            {entryArrow.symbol}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* 4 Corner White Inner 4x4 Yards & Circular Token Pads */}
                  {[
                    { key: 'tl', left: '6.6667%', top: '6.6667%', color: '#089C44' },
                    { key: 'tr', left: '66.6667%', top: '6.6667%', color: '#F4DC1E' },
                    { key: 'br', left: '66.6667%', top: '66.6667%', color: '#188AE2' },
                    { key: 'bl', left: '6.6667%', top: '66.6667%', color: '#E12026' },
                  ].map((yard) => (
                    <div
                      key={yard.key}
                      className="absolute bg-white pointer-events-none z-[2] shadow-inner"
                      style={{
                        left: yard.left,
                        top: yard.top,
                        width: '26.6667%',
                        height: '26.6667%',
                      }}
                    >
                      {[
                        { cx: '25%', cy: '25%' },
                        { cx: '75%', cy: '25%' },
                        { cx: '25%', cy: '75%' },
                        { cx: '75%', cy: '75%' },
                      ].map((pad, idx) => (
                        <span
                          key={idx}
                          className="absolute rounded-full border border-black/15"
                          style={{
                            width: '32%',
                            height: '32%',
                            left: pad.cx,
                            top: pad.cy,
                            transform: 'translate(-50%, -50%)',
                            backgroundColor: yard.color,
                          }}
                        />
                      ))}
                    </div>
                  ))}

                  {/* Center 3x3 Home Goal Pinwheel SVG */}
                  <svg
                    viewBox="0 0 100 100"
                    className="absolute pointer-events-none z-[2]"
                    style={{ left: '40%', top: '40%', width: '20%', height: '20%' }}
                    aria-hidden="true"
                  >
                    <polygon points="0,0 50,50 0,100" fill="#089C44" stroke="#0F172A" strokeWidth="1.8" />
                    <polygon points="0,0 100,0 50,50" fill="#F4DC1E" stroke="#0F172A" strokeWidth="1.8" />
                    <polygon points="100,0 100,100 50,50" fill="#188AE2" stroke="#0F172A" strokeWidth="1.8" />
                    <polygon points="0,100 100,100 50,50" fill="#E12026" stroke="#0F172A" strokeWidth="1.8" />
                  </svg>

                  {/* Tokens Layer */}
                  {(() => {
                    const movableSet = new Set(getMovableTokens(ludo, ludo.turnIdx));
                    const myControlSeat = isOnlineMode ? mySeatIdx : 0;
                    return ludo.players.flatMap((p, pIdx) => {
                      if (pIdx >= activeSeatCount) return [];
                      const cfg = LUDO_COLORS[p.colorIdx];
                      return p.tokens.map((prog, tIdx) => {
                        const [gr, gc] = getLudoTokenCoords(p.colorIdx, tIdx, prog);
                        const isMovable =
                          !isWaitingForPlayers &&
                          pIdx === ludo.turnIdx &&
                          pIdx === myControlSeat &&
                          movableSet.has(tIdx);
                        return (
                          <button
                            key={`${cfg.id}_${tIdx}`}
                            type="button"
                            onClick={() => {
                              if (isWaitingForPlayers) return;
                              if (pIdx !== ludo.turnIdx) {
                                onShowToast(`Wait for ${ludo.players[ludo.turnIdx]?.username}'s turn`);
                                return;
                              }
                              if (pIdx !== myControlSeat) {
                                onShowToast(`Only ${ludo.players[pIdx]?.username} can move this token`);
                                return;
                              }
                              if (!movableSet.has(tIdx)) {
                                onShowToast('Roll dice or pick a highlighted token');
                                return;
                              }
                              moveLudoToken(pIdx, tIdx);
                            }}
                            aria-label={`${p.username} token ${tIdx + 1}`}
                            className={`ludo-token ${
                              isMovable ? 'ludo-token-movable' : ''
                            }`}
                            style={{
                              position: 'absolute',
                              left: `${((gc + 0.06) / 15) * 100}%`,
                              top: `${((gr - 0.04) / 15) * 100}%`,
                              width: `${(0.88 / 15) * 100}%`,
                              height: `${(0.98 / 15) * 100}%`,
                            }}
                          >
                            <LudoPinToken
                              colorHex={cfg.hex}
                              lightHex={cfg.lightHex}
                              label={tIdx + 1}
                            />
                          </button>
                        );
                      });
                    });
                  })()}
                </div>
              </div>

              {/* Bottom 2 Corner Avatars + Dice (Red Bottom-Left & Blue Bottom-Right) + centered Turn Cue */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 w-full shrink-0">
                {renderCornerPod(3, 'left')}
                <div className="text-center px-1 max-w-[112px]">
                  <p className="text-[10px] font-extrabold text-[#F5D680] truncate leading-tight">
                    {activeTurnLabel}
                  </p>
                  <p className="text-[9px] text-[#C8B299] truncate leading-tight mt-0.5">
                    Tap avatar for mic
                  </p>
                </div>
                {renderCornerPod(2, 'right')}
              </div>
            </div>
          </div>
        );

        return typeof document !== 'undefined'
          ? createPortal(ludoFullScreenContent, document.body)
          : ludoFullScreenContent;
      })()}

      {/* ================================================================= */}
      {/* VIEW 3B: FULL-SCREEN CHESS ARENA                                  */}
      {/* ================================================================= */}
      {view === 'game' && selectedGame === 'chess' && chess && (() => {
        const elapsedActiveMs =
          !chess.gameOver && !simDisconnected
            ? Math.max(0, clockTickNow - (chess.lastMoveAtMs || clockTickNow))
            : 0;
        const liveBlackMs =
          chess.turn === 'b' ? Math.max(0, chess.blackTimeMs - elapsedActiveMs) : chess.blackTimeMs;
        const liveWhiteMs =
          chess.turn === 'w' ? Math.max(0, chess.whiteTimeMs - elapsedActiveMs) : chess.whiteTimeMs;

        const isFlipped = myChessColor === 'b';
        const oppColor: ChessColor = myChessColor === 'w' ? 'b' : 'w';
        const oppSeatIdx = mySeatIdx === 0 ? 1 : 0;

        const myDisplayName =
          (isOnlineMode ? onlineMatch?.playerNames[mySeatIdx] : null) || shortPlayer;
        const oppDisplayName =
          (isOnlineMode ? onlineMatch?.playerNames[oppSeatIdx] : null) || 'Opponent';

        const oppUid = isOnlineMode ? onlineMatch?.participantUids[oppSeatIdx] || null : null;
        const oppPhoto = oppUid
          ? mmDirectoryPlayers.find((u) => u.uid === oppUid)?.photoURL || null
          : null;
        const myPhoto = user?.photoURL || auth.currentUser?.photoURL || null;

        const myTimeMs = myChessColor === 'w' ? liveWhiteMs : liveBlackMs;
        const oppTimeMs = oppColor === 'w' ? liveWhiteMs : liveBlackMs;
        const isMyTurn = !chess.gameOver && chess.turn === myChessColor;
        const isOppTurn = !chess.gameOver && chess.turn === oppColor;
        const isMyLowTime = myTimeMs <= 20000;
        const isOppLowTime = oppTimeMs <= 20000;

        const lastMove = parseChessLastMove(chess.history[chess.history.length - 1]);
        const checkedColor = isInCheck(chess.board, chess.turn) ? chess.turn : null;

        const displayRows = isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
        const displayCols = isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

        const rawInstruction = onlineMatch?.instruction || '';
        const drawOfferFromUid = rawInstruction.startsWith(CHESS_DRAW_OFFER_PREFIX)
          ? rawInstruction.slice(CHESS_DRAW_OFFER_PREFIX.length).trim()
          : null;
        const iOfferedDraw = Boolean(drawOfferFromUid && activeUid && drawOfferFromUid === activeUid);
        const oppOfferedDraw = Boolean(drawOfferFromUid && activeUid && drawOfferFromUid !== activeUid);

        const handleOfferOrAcceptDraw = () => {
          if (!chess || chess.gameOver) return;
          if (oppOfferedDraw) {
            const resultText = 'Draw by Mutual Agreement';
            setChess({ ...chess, gameOver: true, resultText });
            if (isOnlineMode && activeMatchId) {
              updateGameMatchState(activeMatchId, {
                status: 'finished',
                resultText,
                instruction: 'Draw accepted by both players',
              }).catch(() => {});
            } else {
              setResultModal({
                title: resultText,
                summary: 'Both players agreed to a draw.',
              });
            }
            return;
          }

          if (iOfferedDraw) {
            onShowToast('Draw offer already sent — waiting for opponent');
            return;
          }

          if (isOnlineMode && activeMatchId && activeUid) {
            updateGameMatchState(activeMatchId, {
              instruction: `${CHESS_DRAW_OFFER_PREFIX}${activeUid}`,
            })
              .then(() => {
                onShowToast('Draw offer sent to opponent');
              })
              .catch(() => {
                onShowToast('Could not send draw offer');
              });
          } else {
            const resultText = 'Draw by Mutual Agreement';
            setChess({ ...chess, gameOver: true, resultText });
            setResultModal({
              title: resultText,
              summary: 'Both players agreed to a draw.',
            });
          }
        };

        const handleDeclineDraw = () => {
          if (!isOnlineMode || !activeMatchId) return;
          updateGameMatchState(activeMatchId, {
            instruction: 'Draw declined',
          }).catch(() => {});
        };

        const chessFullScreenContent = (
          <div
            className="fixed inset-0 z-[90] h-[100dvh] w-screen bg-[#0E0805] flex flex-col items-center justify-center overflow-hidden select-none px-2.5 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.6rem,env(safe-area-inset-bottom))]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 50%, #2B1A10 0%, #140C07 65%, #090503 100%)',
            }}
          >
            <div className="w-full max-w-[min(calc(100vw-16px),calc(100dvh-166px),640px)] flex flex-col items-center justify-center gap-2 sm:gap-2.5 min-h-0">
              {/* TOP BAR: TOP-LEFT OPPONENT AVATAR + NAME | TOP-RIGHT LIVE RUNNING CLOCK */}
              <div className="w-full flex items-center justify-between gap-2 shrink-0">
                {/* Top-Left Corner: Opponent Avatar + Name */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`relative w-11 h-11 rounded-xl overflow-hidden bg-[#1B120C] border-2 shrink-0 transition-all ${
                      isOppTurn
                        ? 'border-[#F5D680] ring-2 ring-[#F5D680]/60 shadow-[0_0_16px_rgba(245,214,128,0.45)]'
                        : 'border-[#E5B96B]/35'
                    }`}
                  >
                    {oppPhoto ? (
                      <img
                        src={oppPhoto}
                        alt={oppDisplayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#3B2618] to-[#140C07] flex items-center justify-center text-[#FFF4CF] font-black text-sm">
                        {oppDisplayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full border ${
                        oppColor === 'w'
                          ? 'bg-white border-slate-700'
                          : 'bg-[#1E293B] border-white/80'
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <p className="text-[13.5px] sm:text-[14.5px] font-extrabold text-[#FAF3E8] truncate leading-tight">
                      {oppDisplayName}
                    </p>
                    <p className="text-[11px] font-semibold text-[#C8B299] truncate leading-tight mt-0.5">
                      {oppColor === 'w' ? 'White' : 'Black'}
                      {checkedColor === oppColor
                        ? ' · Check!'
                        : isOppTurn
                        ? ' · Playing'
                        : ' · Opponent'}
                    </p>
                  </div>
                </div>

                {/* Top-Right Corner: Live Running Time */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <div
                    aria-label={`Opponent time ${formatChessClock(oppTimeMs)}`}
                    className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 font-mono text-[13px] sm:text-[14px] font-extrabold tabular-nums transition-colors ${
                      isOppTurn
                        ? isOppLowTime
                          ? 'bg-rose-500 text-white border-rose-300 shadow-[0_0_14px_rgba(244,63,94,0.6)]'
                          : 'bg-[#F5D680] text-[#140B04] border-[#FFF2BE] shadow-[0_0_14px_rgba(245,214,128,0.45)]'
                        : 'bg-[#1B120C] text-[#C8B299] border-[#E5B96B]/28'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full shrink-0 border ${
                        oppColor === 'w'
                          ? 'bg-white border-slate-600'
                          : 'bg-[#1E293B] border-white/75'
                      }`}
                    />
                    <span>{formatChessClock(oppTimeMs)}</span>
                  </div>

                  <div
                    aria-label={`Your time ${formatChessClock(myTimeMs)}`}
                    className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 font-mono text-[13px] sm:text-[14px] font-extrabold tabular-nums transition-colors ${
                      isMyTurn
                        ? isMyLowTime
                          ? 'bg-rose-500 text-white border-rose-300 shadow-[0_0_14px_rgba(244,63,94,0.6)]'
                          : 'bg-[#F5D680] text-[#140B04] border-[#FFF2BE] shadow-[0_0_14px_rgba(245,214,128,0.45)]'
                        : 'bg-[#1B120C] text-[#C8B299] border-[#E5B96B]/28'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full shrink-0 border ${
                        myChessColor === 'w'
                          ? 'bg-white border-slate-600'
                          : 'bg-[#1E293B] border-white/75'
                      }`}
                    />
                    <span>{formatChessClock(myTimeMs)}</span>
                  </div>
                </div>
              </div>

              {/* FULL-SCREEN CENTERED 8x8 CHESS BOARD */}
              <div className="relative w-full aspect-square mx-auto shrink-0">
                <div className="chess-board-frame w-full h-full">
                  <div className="chess-board-grid w-full h-full" role="grid" aria-label="Chess Board">
                    {displayRows.flatMap((r, visualRIdx) =>
                      displayCols.map((c, visualCIdx) => {
                        const piece = chess.board[r][c];
                        const isLight = (r + c) % 2 === 0;
                        const isSelected =
                          chess.selected &&
                          chess.selected[0] === r &&
                          chess.selected[1] === c;
                        const isLegal = chess.legalTargets.some(
                          (t) => t.r === r && t.c === c
                        );
                        const isLastSquare = Boolean(
                          lastMove &&
                            ((lastMove.fromR === r && lastMove.fromC === c) ||
                              (lastMove.toR === r && lastMove.toC === c))
                        );
                        const isKingInCheck = Boolean(
                          checkedColor &&
                            piece &&
                            piece.type === 'k' &&
                            piece.color === checkedColor
                        );

                        const sqClass = isLastSquare
                          ? isLight
                            ? 'chess-sq-last-light'
                            : 'chess-sq-last-dark'
                          : isLight
                          ? 'chess-sq-light'
                          : 'chess-sq-dark';

                        const rankLabel = visualCIdx === 0 ? String(8 - r) : null;
                        const fileLabel = visualRIdx === 7 ? String.fromCharCode(97 + c) : null;

                        return (
                          <button
                            key={`${r}_${c}`}
                            type="button"
                            onClick={() => handleChessSquareClick(r, c)}
                            aria-label={`Square ${coordToAlgebraic(r, c)}`}
                            className={`chess-sq ${sqClass}`}
                            style={
                              isSelected
                                ? { outline: '3px solid #F59E0B', outlineOffset: '-3px' }
                                : undefined
                            }
                          >
                            {isKingInCheck && (
                              <span
                                aria-hidden="true"
                                className="chess-sq-check absolute inset-0 pointer-events-none"
                              />
                            )}
                            {rankLabel && (
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute top-0.5 left-1 text-[9px] font-bold leading-none ${
                                  isLight ? 'text-[#557138]' : 'text-[#f3f6ec]'
                                }`}
                              >
                                {rankLabel}
                              </span>
                            )}
                            {fileLabel && (
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-bold leading-none ${
                                  isLight ? 'text-[#557138]' : 'text-[#f3f6ec]'
                                }`}
                              >
                                {fileLabel}
                              </span>
                            )}
                            {piece && <ChessPieceSvg type={piece.type} color={piece.color} />}
                            {isLegal && (
                              <span
                                className={
                                  piece ? 'chess-legal-capture' : 'chess-legal-dot'
                                }
                              />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Pawn Promotion Overlay Modal */}
                {chess.pendingPromotion && (
                  <div className="absolute inset-0 z-30 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 rounded-md">
                    <div className="w-full max-w-xs rounded-2xl bg-[#1B120C] border border-[#F5D680] p-4 space-y-3 shadow-2xl">
                      <p className="text-xs font-extrabold text-[#F5D680] text-center">
                        Choose Promotion Piece
                      </p>
                      <div className="grid grid-cols-4 gap-2">
                        {(
                          [
                            ['q', 'Queen'],
                            ['r', 'Rook'],
                            ['b', 'Bishop'],
                            ['n', 'Knight'],
                          ] as [ChessPieceType, string][]
                        ).map(([type, label]) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => {
                              if (!chess.pendingPromotion) return;
                              const { fromR, fromC, toR, toC, special } =
                                chess.pendingPromotion;
                              finalizeChessMove(fromR, fromC, toR, toC, special, type);
                            }}
                            className="py-2 px-1 rounded-xl bg-[#2A1C12] hover:bg-[#3A2719] border border-[#E5B96B]/45 text-[11px] font-bold text-[#FAF3E8] flex flex-col items-center gap-1 cursor-pointer active:scale-95"
                          >
                            <ChessPieceSvg type={type} color={chess.turn} className="w-8 h-8" />
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* INCOMING DRAW OFFER PROMPT (NON-BLOCKING) */}
              {oppOfferedDraw && !chess.gameOver && (
                <div className="w-full rounded-xl bg-[#23170F] border border-[#F5D680]/65 px-3 py-2 flex items-center justify-between gap-2 shrink-0 shadow-lg">
                  <span className="text-[12px] font-bold text-[#FFF4CF] truncate">
                    {oppDisplayName} offered a Draw
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleOfferOrAcceptDraw}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#052E16] text-[11px] font-extrabold cursor-pointer active:scale-95"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={handleDeclineDraw}
                      className="px-2.5 py-1.5 rounded-lg bg-[#140C07] border border-[#E5B96B]/30 text-[#FAF3E8] text-[11px] font-bold cursor-pointer active:scale-95"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {/* BOTTOM BAR: LEFT RESIGN + DRAW BUTTONS | RIGHT CURRENT PLAYER AVATAR + NAME */}
              <div className="w-full flex items-center justify-between gap-2 shrink-0">
                {/* Bottom-Left: Resign & Draw Buttons (visible for both players) */}
                <div className="flex items-center gap-2 shrink-0">
                  {!chess.gameOver ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowResignModal(true)}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[42px] rounded-xl bg-rose-500/18 hover:bg-rose-500/28 border border-rose-400/45 text-rose-200 text-[12px] font-extrabold cursor-pointer active:scale-95 transition-all whitespace-nowrap shrink-0"
                      >
                        <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Resign</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleOfferOrAcceptDraw}
                        disabled={iOfferedDraw}
                        className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[42px] rounded-xl border text-[12px] font-extrabold cursor-pointer active:scale-95 transition-all whitespace-nowrap shrink-0 ${
                          oppOfferedDraw
                            ? 'bg-emerald-500 text-[#052E16] border-emerald-200'
                            : iOfferedDraw
                            ? 'bg-[#2A1C12] border-[#E5B96B]/25 text-[#C8B299] cursor-default opacity-80'
                            : 'bg-[#241810] hover:bg-[#312116] border-[#E5B96B]/45 text-[#F5D680]'
                        }`}
                      >
                        <Handshake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {oppOfferedDraw
                            ? 'Accept Draw'
                            : iOfferedDraw
                            ? 'Draw Sent'
                            : 'Draw'}
                        </span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setResultModal(null);
                        setIsOnlineMode(false);
                        setOnlineMatch(null);
                        setActiveMatchId(null);
                        setSelectedGame(null);
                        setView('home');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl bg-[#241810] border border-[#E5B96B]/45 text-[#F5D680] text-[12px] font-extrabold cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Back to Games</span>
                    </button>
                  )}
                </div>

                {/* Bottom-Right: Current Player ("idhar wale player") Name + Avatar */}
                <div className="flex items-center justify-end gap-2.5 min-w-0">
                  <div className="min-w-0 text-right">
                    <p className="text-[13.5px] sm:text-[14.5px] font-extrabold text-[#FAF3E8] truncate leading-tight">
                      {myDisplayName}
                    </p>
                    <p className="text-[11px] font-semibold text-[#F5D680] truncate leading-tight mt-0.5">
                      {myChessColor === 'w' ? 'White' : 'Black'}
                      {checkedColor === myChessColor
                        ? ' · Check!'
                        : isMyTurn
                        ? ' · Your Turn'
                        : ' · Wait'}
                    </p>
                  </div>

                  <div
                    className={`relative w-11 h-11 rounded-xl overflow-hidden bg-[#1B120C] border-2 shrink-0 transition-all ${
                      isMyTurn
                        ? 'border-[#F5D680] ring-2 ring-[#F5D680]/60 shadow-[0_0_16px_rgba(245,214,128,0.45)]'
                        : 'border-[#E5B96B]/35'
                    }`}
                  >
                    {myPhoto ? (
                      <img
                        src={myPhoto}
                        alt={myDisplayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#B45309] to-[#1A0E07] flex items-center justify-center text-[#FFF4CF] font-black text-sm">
                        {myDisplayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0.5 left-0.5 w-3 h-3 rounded-full border ${
                        myChessColor === 'w'
                          ? 'bg-white border-slate-700'
                          : 'bg-[#1E293B] border-white/80'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

        return typeof document !== 'undefined'
          ? createPortal(chessFullScreenContent, document.body)
          : chessFullScreenContent;
      })()}

      {/* RESIGN CONFIRMATION MODAL */}
      {showResignModal && selectedGame === 'chess' && chess && !chess.gameOver && (() => {
        const oppSeatIdx = mySeatIdx === 0 ? 1 : 0;
        const oppDisplayName =
          (isOnlineMode ? onlineMatch?.playerNames[oppSeatIdx] : null) || 'Opponent';
        const myDisplayName =
          (isOnlineMode ? onlineMatch?.playerNames[mySeatIdx] : null) || shortPlayer;

        const modal = (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
              }}
              className="w-full max-w-xs rounded-2xl border p-4 space-y-3 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold" style={{ color: theme.textPrimary }}>
                  Resign Chess Match?
                </h3>
                <button
                  type="button"
                  onClick={() => setShowResignModal(false)}
                  aria-label="Close"
                  className="p-1 rounded-lg text-stone-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                Resigning will award the win to {oppDisplayName}.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowResignModal(false)}
                  style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                  className="py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Keep Playing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowResignModal(false);
                    const resultText = `${oppDisplayName} wins by Resignation`;
                    setChess({ ...chess, gameOver: true, resultText });
                    if (isOnlineMode && activeMatchId) {
                      updateGameMatchState(activeMatchId, {
                        status: 'finished',
                        winnerName: oppDisplayName,
                        resultText,
                        instruction: `${myDisplayName} resigned`,
                      }).catch(() => {});
                    } else {
                      setResultModal({
                        title: resultText,
                        summary: `${myDisplayName} resigned the game.`,
                      });
                    }
                  }}
                  className="py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  Resign
                </button>
              </div>
            </div>
          </div>
        );
        return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
      })()}

      {/* EXIT MODAL */}
      {showExitModal && (() => {
        const modal = (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
              }}
              className="w-full max-w-xs max-h-[88dvh] overflow-y-auto rounded-2xl border p-4 space-y-3 shadow-2xl"
            >
              <h3 className="text-sm font-extrabold" style={{ color: theme.textPrimary }}>
                Exit Current Match?
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                Leaving now will exit this match and return you to MEEi GAMES.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowExitModal(false)}
                  style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                  className="py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExitModal(false);
                    setShowResignModal(false);
                    setResultModal(null);
                    setIsOnlineMode(false);
                    setOnlineMatch(null);
                    setActiveMatchId(null);
                    setSelectedGame(null);
                    setSimDisconnected(false);
                    setView('home');
                  }}
                  className="py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  Exit Game
                </button>
              </div>
            </div>
          </div>
        );
        return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
      })()}

      {/* WINNER / RESULT MODAL */}
      {resultModal && (() => {
        const modal = (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
              }}
              className="w-full max-w-xs max-h-[88dvh] overflow-y-auto rounded-2xl border p-5 space-y-3 shadow-2xl text-center"
            >
              <Trophy className="w-8 h-8 mx-auto text-amber-400" />
              <h3 className="text-base font-extrabold" style={{ color: theme.textPrimary }}>
                {resultModal.title}
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                {resultModal.summary}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowResignModal(false);
                    if (!selectedGame) return;
                    void startOnlineMatchmaking(
                      selectedGame,
                      selectedGame === 'ludo'
                        ? onlineMatch?.maxPlayers === 2 || ludoMode === '2p'
                          ? 2
                          : 4
                        : 2
                    );
                  }}
                  className="py-2 rounded-xl golden-shine-btn text-[#1A0E07] text-xs font-extrabold cursor-pointer"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowResignModal(false);
                    setResultModal(null);
                    setIsOnlineMode(false);
                    setOnlineMatch(null);
                    setActiveMatchId(null);
                    setSelectedGame(null);
                    setView('home');
                  }}
                  style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                  className="py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Back to Games
                </button>
              </div>
            </div>
          </div>
        );
        return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
      })()}
    </div>
  );
};

import { initializeApp } from 'firebase/app';
import { FacebookAuthProvider, getAuth, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';
import {
  AppearanceMode,
  BlockedAccountRecord,
  CreatorAppState,
  GiftTransactionRecord,
  GrievanceCategory,
  GrievanceTicketRecord,
  JobApplicationRecord,
  JobApplicationStatus,
  JobApplicationStatusHistoryItem,
  JobPostingRecord,
  JobType,
  JobWorkLocation,
  LegalPolicySection,
  MessageNotificationSettings,
  RoomGiftEventRecord,
  UserPostKind,
  UserPostRecord,
  UserPrivacySettings,
  UserWalletRecord,
  VirtualGiftAnimationType,
  VirtualGiftCategory,
  VirtualGiftRecord,
  VirtualGiftSize,
} from './types/creator';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const storage = getStorage(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const facebookProvider = new FacebookAuthProvider();
facebookProvider.setCustomParameters({ display: 'popup' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export async function syncUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  phoneNumber?: string | null;
  themeKey?: string;
}) {
  const path = `users/${user.uid}`;
  const cleanPhone = (user.phoneNumber || '').replace(/[^0-9+]/g, '');
  const fallbackName = cleanPhone ? `MEEi ${cleanPhone.slice(-4)}` : 'MEEi Member';
  const fallbackEmail = cleanPhone
    ? `${cleanPhone.replace(/\+/g, '') || user.uid.slice(0, 8)}@phone.meei.app`
    : 'member@gmail.com';
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDocFromServer(ref).catch(() => null);
    if (snap && snap.exists()) {
      await setDoc(
        ref,
        {
          displayName: (user.displayName || fallbackName).slice(0, 100),
          photoURL: (user.photoURL || '').slice(0, 500),
          ...(user.themeKey ? { themeKey: user.themeKey.slice(0, 32) } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || fallbackName).slice(0, 100),
        email: (user.email || fallbackEmail).slice(0, 180),
        photoURL: (user.photoURL || '').slice(0, 500),
        ...(user.themeKey ? { themeKey: user.themeKey.slice(0, 32) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserThemePreference(uid: string, themeKey: string): Promise<void> {
  const cleanKey = themeKey.slice(0, 32) || 'espresso';
  try {
    await updateDoc(doc(db, 'users', uid), {
      themeKey: cleanKey,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // User profile doc may not exist yet; ignore silently
  }
}

export async function fetchUserThemePreference(uid: string): Promise<string | null> {
  try {
    const snap = await getDocFromServer(doc(db, 'users', uid)).catch(() => null);
    if (snap && snap.exists()) {
      const k = snap.data()?.themeKey;
      return typeof k === 'string' && k ? k : null;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveUserAppearancePreference(
  uid: string,
  appearanceMode: AppearanceMode
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      appearanceMode,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if user doc not yet initialized
  }
}

export async function fetchUserAppearancePreference(
  uid: string
): Promise<AppearanceMode | null> {
  try {
    const snap = await getDocFromServer(doc(db, 'users', uid)).catch(() => null);
    if (snap && snap.exists()) {
      const mode = snap.data()?.appearanceMode;
      if (mode === 'system' || mode === 'light' || mode === 'dark') {
        return mode;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export type CreatorVideoCallSlotId =
  | '9-1 PM'
  | '1-4 PM'
  | '4-8 PM'
  | '8-12 AM'
  | '12-4 AM'
  | '4-8 AM';

export interface CreatorVideoCallSlotOption {
  id: CreatorVideoCallSlotId;
  label: string;
  startHour: number;
  endHour: number;
  windowLabel: string;
}

export const CREATOR_VIDEO_CALL_SLOTS: CreatorVideoCallSlotOption[] = [
  { id: '9-1 PM', label: '9-1 PM', startHour: 9, endHour: 13, windowLabel: '9:00 AM – 1:00 PM' },
  { id: '1-4 PM', label: '1-4 PM', startHour: 13, endHour: 16, windowLabel: '1:00 PM – 4:00 PM' },
  { id: '4-8 PM', label: '4-8 PM', startHour: 16, endHour: 20, windowLabel: '4:00 PM – 8:00 PM' },
  { id: '8-12 AM', label: '8-12 AM', startHour: 20, endHour: 24, windowLabel: '8:00 PM – 12:00 AM' },
  { id: '12-4 AM', label: '12-4 AM', startHour: 0, endHour: 4, windowLabel: '12:00 AM – 4:00 AM' },
  { id: '4-8 AM', label: '4-8 AM', startHour: 4, endHour: 8, windowLabel: '4:00 AM – 8:00 AM' },
];

export function normalizeCreatorVideoCallSlot(
  raw?: string | null
): CreatorVideoCallSlotId | '' {
  if (!raw || typeof raw !== 'string') return '';
  const compact = raw.trim().replace(/\s+/g, ' ').replace(/-\s+/g, '-').toUpperCase();
  const match = CREATOR_VIDEO_CALL_SLOTS.find(
    (s) => s.id.toUpperCase() === compact
  );
  return match ? match.id : '';
}

export function isWithinCreatorVideoCallSlot(
  slotRaw?: string | null,
  now: Date = new Date()
): boolean {
  const normalized = normalizeCreatorVideoCallSlot(slotRaw);
  if (!normalized) return true;
  const slot = CREATOR_VIDEO_CALL_SLOTS.find((s) => s.id === normalized);
  if (!slot) return true;
  const hour = now.getHours();
  return hour >= slot.startHour && hour < slot.endHour;
}

export async function saveCreatorStorefront(
  uid: string,
  state: CreatorAppState
) {
  const path = `storefronts/${uid}`;
  try {
    const ref = doc(db, 'storefronts', uid);
    const normalizedSlot = normalizeCreatorVideoCallSlot(state.profile.videoCallSlot);
    await setDoc(
      ref,
      {
        ownerId: uid,
        creatorName: state.profile.name.slice(0, 80) || 'Creator',
        tagline: state.profile.tagline.slice(0, 140),
        themeKey: state.themeKey.slice(0, 32) || 'espresso',
        subscriptionEnabled: state.profile.subscriptionEnabled,
        subscriptionLabel:
          state.profile.subscriptionLabel.slice(0, 40) || 'Prime Host VIP',
        subscriptionMonthlyPrice: Math.max(
          1,
          Math.min(999, Number(state.profile.subscriptionMonthlyPrice) || 600)
        ),
        ...(normalizedSlot ? { videoCallSlot: normalizedSlot } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const BLUE_TICK_SUBSCRIPTION_KEY = 'MEEi Blue Tick Verification';
export const PRIME_HOST_MONTHLY_INR = 600;
export const BLUE_TICK_MONTHLY_INR = 299;

export interface VipSubscriptionRecord {
  id: string;
  subscriberUid: string;
  creatorName: string;
  tier: 'monthly' | 'annual';
  priceUsd: number;
  basePriceUsd?: number;
  gstUsd?: number;
  status: 'active' | 'canceled';
}

export async function createVipSubscription(params: {
  subscriberUid: string;
  creatorName: string;
  tier: 'monthly' | 'annual';
  priceUsd: number;
  basePriceUsd?: number;
  gstUsd?: number;
}): Promise<VipSubscriptionRecord> {
  const subId = `sub_${params.subscriberUid.slice(0, 16)}_${Date.now()}`;
  const path = `subscriptions/${subId}`;
  const basePriceUsd =
    params.basePriceUsd !== undefined
      ? Math.round(params.basePriceUsd * 100) / 100
      : Math.round((params.priceUsd / 1.18) * 100) / 100;
  const gstUsd =
    params.gstUsd !== undefined
      ? Math.round(params.gstUsd * 100) / 100
      : Math.round((params.priceUsd - basePriceUsd) * 100) / 100;
  try {
    const ref = doc(db, 'subscriptions', subId);
    await setDoc(ref, {
      subscriberUid: params.subscriberUid,
      creatorName: params.creatorName.slice(0, 80) || 'Creator',
      tier: params.tier,
      priceUsd: params.priceUsd,
      basePriceUsd,
      gstUsd,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: subId,
      subscriberUid: params.subscriberUid,
      creatorName: params.creatorName,
      tier: params.tier,
      priceUsd: params.priceUsd,
      basePriceUsd,
      gstUsd,
      status: 'active',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserSubscriptions(
  uid: string
): Promise<VipSubscriptionRecord[]> {
  const path = 'subscriptions';
  try {
    const q = query(
      collection(db, path),
      where('subscriberUid', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        subscriberUid: String(data.subscriberUid || uid),
        creatorName: String(data.creatorName || ''),
        tier: data.tier === 'annual' ? 'annual' : 'monthly',
        priceUsd: Number(data.priceUsd || 0),
        status: data.status === 'canceled' ? 'canceled' : 'active',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface PremiumApplicationRecord {
  id: string;
  applicantUid: string;
  creatorName: string;
  category: string;
  videoCallSlot?: CreatorVideoCallSlotId;
  note: string;
  status: 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED';
}

export async function submitPremiumApplication(params: {
  applicantUid: string;
  creatorName: string;
  category: string;
  videoCallSlot: CreatorVideoCallSlotId;
  note: string;
}): Promise<PremiumApplicationRecord> {
  const appId = `prem_${params.applicantUid.slice(0, 16)}_${Date.now()}`;
  const path = `premiumApplications/${appId}`;
  try {
    const ref = doc(db, 'premiumApplications', appId);
    const cleanCategory = params.category.trim().slice(0, 80) || 'Travel & Lifestyle';
    const cleanNote = params.note.trim().slice(0, 400);
    const cleanSlot = normalizeCreatorVideoCallSlot(params.videoCallSlot) || '1-4 PM';
    await setDoc(ref, {
      applicantUid: params.applicantUid,
      creatorName: params.creatorName.trim().slice(0, 80) || 'Creator',
      category: cleanCategory,
      videoCallSlot: cleanSlot,
      note: cleanNote,
      status: 'PENDING_ADMIN_APPROVAL',
      createdAt: serverTimestamp(),
    });
    return {
      id: appId,
      applicantUid: params.applicantUid,
      creatorName: params.creatorName,
      category: cleanCategory,
      videoCallSlot: cleanSlot,
      note: cleanNote,
      status: 'PENDING_ADMIN_APPROVAL',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchPremiumApplications(
  uid: string
): Promise<PremiumApplicationRecord[]> {
  const path = 'premiumApplications';
  try {
    const q = query(
      collection(db, path),
      where('applicantUid', '==', uid),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const normalizedSlot = normalizeCreatorVideoCallSlot(
        typeof data.videoCallSlot === 'string' ? data.videoCallSlot : ''
      );
      return {
        id: d.id,
        applicantUid: String(data.applicantUid || uid),
        creatorName: String(data.creatorName || ''),
        category: String(data.category || ''),
        ...(normalizedSlot ? { videoCallSlot: normalizedSlot } : {}),
        note: String(data.note || ''),
        status:
          data.status === 'APPROVED' || data.status === 'REJECTED'
            ? data.status
            : 'PENDING_ADMIN_APPROVAL',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// =====================================================================
// REAL-TIME MULTIPLAYER GAME MATCHES & CHAT (LUDO & CHESS)
// =====================================================================
export type OnlineGameType = 'ludo' | 'greedy' | 'chess';
export type OnlineMatchStatus = 'waiting' | 'playing' | 'finished';

export interface OnlineGameMatchRecord {
  matchId: string;
  gameType: OnlineGameType;
  status: OnlineMatchStatus;
  hostUid: string;
  maxPlayers: number;
  isPrivate?: boolean;
  participantUids: string[];
  playerNames: string[];
  playerIsBot: boolean[];
  // Ludo fields
  turnIdx?: number;
  diceValue?: number;
  diceRolled?: boolean;
  ludoTokens?: number[];
  instruction?: string;
  winnerName?: string;
  // Chess fields
  board?: string[];
  turn?: 'w' | 'b';
  castling?: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassantRow?: number;
  enPassantCol?: number;
  halfMoveClock?: number;
  history?: string[];
  resultText?: string;
  timeControlSec?: number;
  whiteTimeMs?: number;
  blackTimeMs?: number;
  lastMoveAtMs?: number;
}

export interface OnlineMatchMessageRecord {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

export const INITIAL_CHESS_BOARD_FLAT: string[] = [
  'br', 'bn', 'bb', 'bq', 'bk', 'bb', 'bn', 'br',
  'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  '', '', '', '', '', '', '', '',
  'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp',
  'wr', 'wn', 'wb', 'wq', 'wk', 'wb', 'wn', 'wr',
];

export const INITIAL_LUDO_TOKENS_FLAT: number[] = Array(16).fill(-1);

const BOT_NAMES = ['Bot Nadia', 'Bot Aarav', 'Bot Chloe', 'Bot Rohan'];

function generateRoomId(gameType: OnlineGameType): string {
  const prefix = gameType === 'ludo' ? 'LUDO' : 'CHESS';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}_${timePart}${rand}`;
}

function mapDocToGameMatch(
  id: string,
  data: Record<string, unknown>
): OnlineGameMatchRecord {
  const tcSec = typeof data.timeControlSec === 'number' ? data.timeControlSec : 300;
  const defaultMs = tcSec * 1000;
  return {
    matchId: String(data.matchId || id),
    gameType: data.gameType === 'chess' ? 'chess' : 'ludo',
    status:
      data.status === 'playing' || data.status === 'finished'
        ? data.status
        : 'waiting',
    hostUid: String(data.hostUid || ''),
    maxPlayers: Number(data.maxPlayers || (data.gameType === 'chess' ? 2 : 4)),
    isPrivate: Boolean(data.isPrivate),
    participantUids: Array.isArray(data.participantUids)
      ? data.participantUids.map((v) => String(v))
      : [],
    playerNames: Array.isArray(data.playerNames)
      ? data.playerNames.map((v) => String(v))
      : [],
    playerIsBot: Array.isArray(data.playerIsBot)
      ? data.playerIsBot.map((v) => Boolean(v))
      : [],
    turnIdx: typeof data.turnIdx === 'number' ? data.turnIdx : 0,
    diceValue: typeof data.diceValue === 'number' ? data.diceValue : 0,
    diceRolled: typeof data.diceRolled === 'boolean' ? data.diceRolled : false,
    ludoTokens: Array.isArray(data.ludoTokens)
      ? data.ludoTokens.map((n) => Number(n))
      : [...INITIAL_LUDO_TOKENS_FLAT],
    instruction:
      typeof data.instruction === 'string' ? data.instruction : undefined,
    winnerName:
      typeof data.winnerName === 'string' ? data.winnerName : undefined,
    board: Array.isArray(data.board)
      ? data.board.map((v) => String(v))
      : [...INITIAL_CHESS_BOARD_FLAT],
    turn: data.turn === 'b' ? 'b' : 'w',
    castling:
      data.castling && typeof data.castling === 'object'
        ? {
            wK: Boolean((data.castling as Record<string, unknown>).wK),
            wQ: Boolean((data.castling as Record<string, unknown>).wQ),
            bK: Boolean((data.castling as Record<string, unknown>).bK),
            bQ: Boolean((data.castling as Record<string, unknown>).bQ),
          }
        : { wK: true, wQ: true, bK: true, bQ: true },
    enPassantRow:
      typeof data.enPassantRow === 'number' ? data.enPassantRow : -1,
    enPassantCol:
      typeof data.enPassantCol === 'number' ? data.enPassantCol : -1,
    halfMoveClock:
      typeof data.halfMoveClock === 'number' ? data.halfMoveClock : 0,
    history: Array.isArray(data.history)
      ? data.history.map((v) => String(v))
      : [],
    resultText:
      typeof data.resultText === 'string' ? data.resultText : undefined,
    timeControlSec: tcSec,
    whiteTimeMs: typeof data.whiteTimeMs === 'number' ? data.whiteTimeMs : defaultMs,
    blackTimeMs: typeof data.blackTimeMs === 'number' ? data.blackTimeMs : defaultMs,
    lastMoveAtMs: typeof data.lastMoveAtMs === 'number' ? data.lastMoveAtMs : Date.now(),
  };
}

export async function joinOnlineMatchById(
  matchId: string,
  uid: string,
  displayName: string
): Promise<OnlineGameMatchRecord> {
  const cleanId = matchId.trim().toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(cleanId)) {
    throw new Error('Invalid room code format');
  }
  const path = `gameMatches/${cleanId}`;
  const cleanName = (displayName.trim() || 'Player').slice(0, 40);

  try {
    const ref = doc(db, 'gameMatches', cleanId);
    const joined = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Room not found');
      }
      const data = snap.data() as Record<string, unknown>;
      const existingUids = Array.isArray(data.participantUids)
        ? data.participantUids.map((u) => String(u))
        : [];
      const existingNames = Array.isArray(data.playerNames)
        ? data.playerNames.map((n) => String(n))
        : [];
      const existingBots = Array.isArray(data.playerIsBot)
        ? data.playerIsBot.map((b) => Boolean(b))
        : [];
      const maxPlayers = Number(data.maxPlayers || 2);
      const gameType: OnlineGameType =
        data.gameType === 'chess' ? 'chess' : 'ludo';

      if (existingUids.includes(uid)) {
        return mapDocToGameMatch(cleanId, data);
      }

      if (data.status !== 'waiting') {
        throw new Error('Match already started or finished');
      }

      if (existingUids.length >= maxPlayers) {
        throw new Error('Room is full');
      }

      const nextUids = [...existingUids, uid];
      const nextNames = [...existingNames, cleanName];
      const nextBots = [...existingBots, false];
      const nextStatus: OnlineMatchStatus =
        nextUids.length >= maxPlayers ? 'playing' : 'waiting';
      const nextInstruction =
        nextStatus === 'playing'
          ? gameType === 'ludo'
            ? `${nextNames[0]}'s turn to roll.`
            : 'Match ready! White to move.'
          : `${cleanName} joined (${nextUids.length}/${maxPlayers}).`;

      tx.update(ref, {
        participantUids: nextUids,
        playerNames: nextNames,
        playerIsBot: nextBots,
        status: nextStatus,
        instruction: nextInstruction.slice(0, 200),
        lastMoveAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });

      return mapDocToGameMatch(cleanId, {
        ...data,
        participantUids: nextUids,
        playerNames: nextNames,
        playerIsBot: nextBots,
        status: nextStatus,
        instruction: nextInstruction.slice(0, 200),
        lastMoveAtMs: Date.now(),
      });
    });

    return joined;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Room not found' ||
        error.message === 'Match already started or finished' ||
        error.message === 'Room is full')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function findOrCreateOnlineMatch(params: {
  uid: string;
  displayName: string;
  gameType: OnlineGameType;
  maxPlayers?: 2 | 4;
  timeControlSec?: number;
}): Promise<OnlineGameMatchRecord> {
  const { uid, displayName, gameType } = params;
  const cleanName = (displayName.trim() || 'Player').slice(0, 40);
  const maxPlayers: 2 | 4 =
    gameType === 'chess' ? 2 : params.maxPlayers === 2 ? 2 : 4;
  const targetTcSec = Math.max(60, Math.min(3600, Math.trunc(params.timeControlSec || 300)));

  try {
    const q = query(
      collection(db, 'gameMatches'),
      where('gameType', '==', gameType),
      where('status', '==', 'waiting'),
      limit(15)
    );
    const snap = await getDocs(q);

    for (const candidate of snap.docs) {
      const data = candidate.data() as Record<string, unknown>;
      // Never auto-match strangers into private Friends rooms
      if (data.isPrivate === true || candidate.id.startsWith('FR_')) continue;
      // Only match rooms with the exact requested player count (2P vs 4P Ludo)
      const candMax = Number(data.maxPlayers || (gameType === 'chess' ? 2 : 4));
      if (candMax !== maxPlayers) continue;
      if (gameType === 'chess') {
        const candTc = typeof data.timeControlSec === 'number' ? data.timeControlSec : 300;
        if (candTc !== targetTcSec) continue;
      }
      const uids = Array.isArray(data.participantUids)
        ? data.participantUids.map((u) => String(u))
        : [];
      if (uids.includes(uid)) {
        return mapDocToGameMatch(candidate.id, data);
      }
      if (uids.length < maxPlayers) {
        try {
          return await joinOnlineMatchById(candidate.id, uid, cleanName);
        } catch {
          // Try next open waiting match if race occurred
        }
      }
    }
  } catch {
    // Fall through to creating a new waiting match room
  }

  const newMatchId = generateRoomId(gameType);
  const path = `gameMatches/${newMatchId}`;
  const clockMs = targetTcSec * 1000;
  try {
    const ref = doc(db, 'gameMatches', newMatchId);
    const basePayload = {
      matchId: newMatchId,
      gameType,
      status: 'waiting' as const,
      hostUid: uid,
      maxPlayers,
      isPrivate: false,
      participantUids: [uid],
      playerNames: [cleanName],
      playerIsBot: [false],
      instruction: `Waiting for players (1/${maxPlayers})...`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const fullPayload =
      gameType === 'ludo'
        ? {
            ...basePayload,
            turnIdx: 0,
            diceValue: 0,
            diceRolled: false,
            ludoTokens: [...INITIAL_LUDO_TOKENS_FLAT],
          }
        : {
            ...basePayload,
            board: [...INITIAL_CHESS_BOARD_FLAT],
            turn: 'w' as const,
            castling: { wK: true, wQ: true, bK: true, bQ: true },
            enPassantRow: -1,
            enPassantCol: -1,
            halfMoveClock: 0,
            history: [] as string[],
            timeControlSec: targetTcSec,
            whiteTimeMs: clockMs,
            blackTimeMs: clockMs,
            lastMoveAtMs: Date.now(),
          };

    await setDoc(ref, fullPayload);
    return mapDocToGameMatch(newMatchId, fullPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createPrivateFriendMatch(params: {
  uid: string;
  displayName: string;
  gameType: OnlineGameType;
  maxPlayers?: 2 | 4;
  timeControlSec?: number;
}): Promise<OnlineGameMatchRecord> {
  const { uid, displayName, gameType } = params;
  const cleanName = (displayName.trim() || 'Player').slice(0, 40);
  const maxPlayers: 2 | 4 =
    gameType === 'chess' ? 2 : params.maxPlayers === 4 ? 4 : 2;
  const targetTcSec = Math.max(60, Math.min(3600, Math.trunc(params.timeControlSec || 300)));
  const clockMs = targetTcSec * 1000;
  const newMatchId = `FR_${generateRoomId(gameType)}`;
  const path = `gameMatches/${newMatchId}`;

  try {
    const ref = doc(db, 'gameMatches', newMatchId);
    const basePayload = {
      matchId: newMatchId,
      gameType,
      status: 'waiting' as const,
      hostUid: uid,
      maxPlayers,
      isPrivate: true,
      participantUids: [uid],
      playerNames: [cleanName],
      playerIsBot: [false],
      instruction: `Invite friends! Waiting (1/${maxPlayers})...`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const fullPayload =
      gameType === 'ludo'
        ? {
            ...basePayload,
            turnIdx: 0,
            diceValue: 0,
            diceRolled: false,
            ludoTokens: [...INITIAL_LUDO_TOKENS_FLAT],
          }
        : {
            ...basePayload,
            board: [...INITIAL_CHESS_BOARD_FLAT],
            turn: 'w' as const,
            castling: { wK: true, wQ: true, bK: true, bQ: true },
            enPassantRow: -1,
            enPassantCol: -1,
            halfMoveClock: 0,
            history: [] as string[],
            timeControlSec: targetTcSec,
            whiteTimeMs: clockMs,
            blackTimeMs: clockMs,
            lastMoveAtMs: Date.now(),
          };

    await setDoc(ref, fullPayload);
    return mapDocToGameMatch(newMatchId, fullPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fillMatchWithBotsAndStart(
  matchId: string
): Promise<void> {
  const path = `gameMatches/${matchId}`;
  try {
    const ref = doc(db, 'gameMatches', matchId);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      if (data.status !== 'waiting') return;

      const maxPlayers = Number(data.maxPlayers || 2);
      const gameType = data.gameType === 'chess' ? 'chess' : 'ludo';
      const names = Array.isArray(data.playerNames)
        ? data.playerNames.map((n) => String(n))
        : [];
      const bots = Array.isArray(data.playerIsBot)
        ? data.playerIsBot.map((b) => Boolean(b))
        : [];

      let botIdx = 0;
      while (names.length < maxPlayers) {
        names.push(BOT_NAMES[botIdx % BOT_NAMES.length]);
        bots.push(true);
        botIdx += 1;
      }

      const instruction =
        gameType === 'ludo'
          ? `${names[0]}'s turn to roll. Roll 6 to enter Yard.`
          : 'Match started! White to move.';

      tx.update(ref, {
        playerNames: names,
        playerIsBot: bots,
        status: 'playing',
        instruction: instruction.slice(0, 200),
        lastMoveAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelWaitingMatch(matchId: string): Promise<void> {
  const path = `gameMatches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'gameMatches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToGameMatch(
  matchId: string,
  onMatch: (match: OnlineGameMatchRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `gameMatches/${matchId}`;
  return onSnapshot(
    doc(db, 'gameMatches', matchId),
    (snap) => {
      if (!snap.exists()) {
        onMatch(null);
        return;
      }
      onMatch(mapDocToGameMatch(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export type GameMatchStatePatch = Partial<
  Pick<
    OnlineGameMatchRecord,
    | 'status'
    | 'turnIdx'
    | 'diceValue'
    | 'diceRolled'
    | 'ludoTokens'
    | 'instruction'
    | 'winnerName'
    | 'board'
    | 'turn'
    | 'castling'
    | 'enPassantRow'
    | 'enPassantCol'
    | 'halfMoveClock'
    | 'history'
    | 'resultText'
    | 'whiteTimeMs'
    | 'blackTimeMs'
    | 'lastMoveAtMs'
  >
>;

export async function updateGameMatchState(
  matchId: string,
  patch: GameMatchStatePatch
): Promise<void> {
  const path = `gameMatches/${matchId}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.turnIdx !== undefined) cleanPatch.turnIdx = Math.trunc(patch.turnIdx);
  if (patch.diceValue !== undefined)
    cleanPatch.diceValue = Math.trunc(patch.diceValue);
  if (patch.diceRolled !== undefined) cleanPatch.diceRolled = patch.diceRolled;
  if (patch.ludoTokens !== undefined)
    cleanPatch.ludoTokens = patch.ludoTokens.map((n) => Math.trunc(n));
  if (patch.instruction !== undefined)
    cleanPatch.instruction = patch.instruction.slice(0, 200);
  if (patch.winnerName !== undefined)
    cleanPatch.winnerName = patch.winnerName.slice(0, 80);
  if (patch.board !== undefined) cleanPatch.board = patch.board;
  if (patch.turn !== undefined) cleanPatch.turn = patch.turn;
  if (patch.castling !== undefined) cleanPatch.castling = patch.castling;
  if (patch.enPassantRow !== undefined)
    cleanPatch.enPassantRow = Math.trunc(patch.enPassantRow);
  if (patch.enPassantCol !== undefined)
    cleanPatch.enPassantCol = Math.trunc(patch.enPassantCol);
  if (patch.halfMoveClock !== undefined)
    cleanPatch.halfMoveClock = Math.trunc(patch.halfMoveClock);
  if (patch.history !== undefined)
    cleanPatch.history = patch.history.slice(-250);
  if (patch.resultText !== undefined)
    cleanPatch.resultText = patch.resultText.slice(0, 120);
  if (patch.whiteTimeMs !== undefined)
    cleanPatch.whiteTimeMs = Math.max(0, Math.min(3600000, Math.trunc(patch.whiteTimeMs)));
  if (patch.blackTimeMs !== undefined)
    cleanPatch.blackTimeMs = Math.max(0, Math.min(3600000, Math.trunc(patch.blackTimeMs)));
  if (patch.lastMoveAtMs !== undefined)
    cleanPatch.lastMoveAtMs = Math.max(0, Math.trunc(patch.lastMoveAtMs));

  try {
    await updateDoc(doc(db, 'gameMatches', matchId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToMatchMessages(
  matchId: string,
  onMessages: (msgs: OnlineMatchMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `gameMatches/${matchId}/messages`;
  const q = query(
    collection(db, 'gameMatches', matchId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: OnlineMatchMessageRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'Player'),
          text: String(data.text || ''),
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onMessages(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendMatchMessage(params: {
  matchId: string;
  senderUid: string;
  senderName: string;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 160);
  if (!cleanText) return;
  const msgId = `msg_${params.senderUid.slice(0, 10)}_${Date.now()}`;
  const path = `gameMatches/${params.matchId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'gameMatches', params.matchId, 'messages', msgId), {
      senderUid: params.senderUid,
      senderName: (params.senderName.trim() || 'Player').slice(0, 80),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface GameAudioSignalRecord {
  signalId: string;
  fromUid: string;
  toUid: string;
  kind: 'offer' | 'answer' | 'ice' | 'hangup';
  sdpType?: string;
  sdp?: string;
  candidate?: string;
  sdpMid?: string;
  sdpMLineIndex?: number;
  createdAtMs: number;
}

export async function sendGameAudioSignal(params: {
  matchId: string;
  fromUid: string;
  toUid: string;
  kind: 'offer' | 'answer' | 'ice' | 'hangup';
  sdpType?: string | null;
  sdp?: string | null;
  candidate?: string | null;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
}): Promise<void> {
  const signalId = `sig_${params.fromUid.slice(0, 6)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
  const path = `gameMatches/${params.matchId}/audioSignals/${signalId}`;
  const payload: Record<string, unknown> = {
    signalId,
    fromUid: params.fromUid,
    toUid: params.toUid,
    kind: params.kind,
    createdAtMs: Date.now(),
    createdAt: serverTimestamp(),
  };
  if (typeof params.sdpType === 'string' && params.sdpType.length > 0) {
    payload.sdpType = params.sdpType.slice(0, 16);
  }
  if (typeof params.sdp === 'string' && params.sdp.length > 0) {
    payload.sdp = params.sdp.slice(0, 24000);
  }
  if (typeof params.candidate === 'string' && params.candidate.length > 0) {
    payload.candidate = params.candidate.slice(0, 2000);
  }
  if (typeof params.sdpMid === 'string' && params.sdpMid.length > 0) {
    payload.sdpMid = params.sdpMid.slice(0, 64);
  }
  if (
    typeof params.sdpMLineIndex === 'number' &&
    params.sdpMLineIndex >= -1 &&
    params.sdpMLineIndex <= 32
  ) {
    payload.sdpMLineIndex = Math.trunc(params.sdpMLineIndex);
  }

  try {
    await setDoc(doc(db, 'gameMatches', params.matchId, 'audioSignals', signalId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToIncomingGameAudioSignals(
  matchId: string,
  myUid: string,
  onSignals: (signals: GameAudioSignalRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `gameMatches/${matchId}/audioSignals`;
  const q = query(
    collection(db, 'gameMatches', matchId, 'audioSignals'),
    where('toUid', '==', myUid),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const records: GameAudioSignalRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            signalId: String(data.signalId || d.id),
            fromUid: String(data.fromUid || ''),
            toUid: String(data.toUid || ''),
            kind: (
              data.kind === 'offer' ||
              data.kind === 'answer' ||
              data.kind === 'ice' ||
              data.kind === 'hangup'
                ? data.kind
                : 'hangup'
            ) as GameAudioSignalRecord['kind'],
            sdpType: typeof data.sdpType === 'string' ? data.sdpType : undefined,
            sdp: typeof data.sdp === 'string' ? data.sdp : undefined,
            candidate: typeof data.candidate === 'string' ? data.candidate : undefined,
            sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : undefined,
            sdpMLineIndex:
              typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : undefined,
            createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : 0,
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onSignals(records);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function deleteGameAudioSignal(
  matchId: string,
  signalId: string
): Promise<void> {
  const path = `gameMatches/${matchId}/audioSignals/${signalId}`;
  try {
    await deleteDoc(doc(db, 'gameMatches', matchId, 'audioSignals', signalId));
  } catch {
    // Non-fatal cleanup
    void path;
  }
}

export async function setGamePresence(
  uid: string,
  gameMode: 'hub' | 'ludo' | 'greedy' | 'chess'
): Promise<void> {
  const path = `gamePresence/${uid}`;
  try {
    await setDoc(doc(db, 'gamePresence', uid), {
      uid,
      isOnline: true,
      gameMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeGamePresence(uid: string): Promise<void> {
  const path = `gamePresence/${uid}`;
  try {
    await deleteDoc(doc(db, 'gamePresence', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToLivePlayerCount(
  onCount: (count: number) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'gamePresence';
  const q = query(
    collection(db, path),
    where('isOnline', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const cutoff = Date.now() - 3 * 60 * 1000;
      let active = 0;
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.updatedAt as { toMillis?: () => number } | null | undefined;
        const ms = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
        if (ms >= cutoff) active += 1;
      });
      onCount(active);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToPublicLobbyChat(
  onMessages: (msgs: OnlineMatchMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'gameLobbyMessages';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: OnlineMatchMessageRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Player'),
            text: String(data.text || ''),
            createdAtMs:
              ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onMessages(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendPublicLobbyMessage(params: {
  senderUid: string;
  senderName: string;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 160);
  if (!cleanText) return;
  const revTs = String(Math.max(0, 9999999999999 - Date.now())).padStart(13, '0');
  const rand = Math.random().toString(36).slice(2, 6);
  const msgId = `${revTs}_${params.senderUid.slice(0, 8)}_${rand}`;
  const path = `gameLobbyMessages/${msgId}`;
  try {
    await setDoc(doc(db, 'gameLobbyMessages', msgId), {
      senderUid: params.senderUid,
      senderName: (params.senderName.trim() || 'Player').slice(0, 80),
      text: cleanText,
      isPublic: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =====================================================================
// MEEi DIRECT MESSENGER (1-ON-1 CHAT, VOICE NOTES, 1X MEDIA, WEBRTC CALLS)
// =====================================================================
export interface ChatDirectoryUserRecord {
  uid: string;
  displayName: string;
  photoURL: string;
  isOnline: boolean;
  videoCallSlot?: CreatorVideoCallSlotId;
  updatedAtMs: number;
}

export type DirectMessageType = 'text' | 'voice' | 'big-emoji' | 'attachment';
export type AttachmentKind = 'photo' | 'png' | 'gif' | 'video' | 'pdf' | 'file';

export type DirectThreadBoxType = 'inbox' | 'request';

export interface DirectThreadRecord {
  threadId: string;
  participantUids: string[];
  participantNames: string[];
  participantAvatars: string[];
  lastMessageText: string;
  lastMessageType: DirectMessageType;
  lastMessageSenderUid: string;
  boxType: DirectThreadBoxType;
  initiatorUid?: string;
  updatedAtMs: number;
}

export interface DirectMessageRecord {
  id: string;
  senderUid: string;
  senderName: string;
  type: DirectMessageType;
  text?: string;
  emoji?: string;
  duration?: string;
  seconds?: number;
  bars?: number[];
  audioDataUrl?: string;
  kind?: AttachmentKind;
  fileName?: string;
  meta?: string;
  mediaDataUrl?: string;
  simDurationSec?: number;
  oneView?: boolean;
  viewedBy?: string[];
  deleted?: boolean;
  createdAtMs: number;
}

export type CallType = 'voice' | 'video';
export type CallStatus = 'ringing' | 'accepted' | 'rejected' | 'ended';

export interface CallSdpPayload {
  type: string;
  sdp: string;
}

export interface CallSessionRecord {
  callId: string;
  threadId: string;
  callerUid: string;
  callerName: string;
  callerAvatar: string;
  calleeUid: string;
  calleeName: string;
  calleeAvatar: string;
  participantUids: string[];
  callType: CallType;
  status: CallStatus;
  offer?: CallSdpPayload;
  answer?: CallSdpPayload;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CallCandidateRecord {
  id: string;
  senderUid: string;
  candidate: string;
  sdpMid?: string;
  sdpMLineIndex?: number;
}

export function getDirectThreadId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export async function syncChatDirectoryUser(params: {
  uid: string;
  displayName: string | null;
  photoURL: string | null;
  isOnline: boolean;
  hideOnlineStatus?: boolean;
  videoCallSlot?: string | null;
}): Promise<void> {
  const path = `chatDirectory/${params.uid}`;
  try {
    const cleanSlot = normalizeCreatorVideoCallSlot(params.videoCallSlot);
    await setDoc(
      doc(db, 'chatDirectory', params.uid),
      {
        uid: params.uid,
        displayName: (params.displayName?.trim() || 'MEEi User').slice(0, 80),
        photoURL: (params.photoURL || '').slice(0, 500),
        isOnline: params.hideOnlineStatus ? false : params.isOnline,
        isDirectoryListed: true,
        ...(cleanSlot ? { videoCallSlot: cleanSlot } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToChatDirectory(
  onUsers: (users: ChatDirectoryUserRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'chatDirectory';
  const q = query(
    collection(db, path),
    where('isDirectoryListed', '==', true),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ChatDirectoryUserRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const ts = data.updatedAt as { toMillis?: () => number } | undefined;
          const cleanSlot = normalizeCreatorVideoCallSlot(
            typeof data.videoCallSlot === 'string' ? data.videoCallSlot : ''
          );
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'MEEi User'),
            photoURL: String(data.photoURL || ''),
            isOnline: Boolean(data.isOnline),
            ...(cleanSlot ? { videoCallSlot: cleanSlot } : {}),
            updatedAtMs:
              ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        })
        .sort((a, b) => Number(b.isOnline) - Number(a.isOnline) || b.updatedAtMs - a.updatedAtMs);
      onUsers(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function ensureDirectThread(params: {
  currentUser: { uid: string; displayName: string; photoURL: string };
  peerUser: { uid: string; displayName: string; photoURL: string };
  boxType?: DirectThreadBoxType;
  source?: 'profile' | 'gameplay' | 'im';
}): Promise<string> {
  const threadId = getDirectThreadId(params.currentUser.uid, params.peerUser.uid);
  const path = `directThreads/${threadId}`;
  const ref = doc(db, 'directThreads', threadId);

  // Privacy Rule #6: Gameplay connections NEVER route directly into Main Profile Inbox — force Stranger Messages ('request')
  const resolvedBoxType: DirectThreadBoxType =
    params.source === 'gameplay'
      ? 'request'
      : params.boxType === 'request'
        ? 'request'
        : 'inbox';

  try {
    const existingSnap = await getDocFromServer(ref).catch(() => null);
    if (existingSnap && existingSnap.exists()) {
      return threadId;
    }

    const sortedPair =
      params.currentUser.uid <= params.peerUser.uid
        ? [params.currentUser, params.peerUser]
        : [params.peerUser, params.currentUser];

    await setDoc(ref, {
      threadId,
      participantUids: [sortedPair[0].uid, sortedPair[1].uid],
      participantNames: [
        (sortedPair[0].displayName || 'MEEi User').slice(0, 80),
        (sortedPair[1].displayName || 'MEEi User').slice(0, 80),
      ],
      participantAvatars: [
        (sortedPair[0].photoURL || '').slice(0, 500),
        (sortedPair[1].photoURL || '').slice(0, 500),
      ],
      lastMessageText:
        params.source === 'gameplay'
          ? 'Sent from MEEi Games (Stranger Message)'
          : 'Say hello on MEEi 👋',
      lastMessageType: 'text',
      lastMessageSenderUid: params.currentUser.uid,
      boxType: resolvedBoxType,
      initiatorUid: params.currentUser.uid,
      updatedAtMs: Date.now(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function acceptMessageRequestThread(threadId: string): Promise<void> {
  const path = `directThreads/${threadId}`;
  try {
    await updateDoc(doc(db, 'directThreads', threadId), {
      boxType: 'inbox',
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToDirectThreads(
  uid: string,
  onThreads: (threads: DirectThreadRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'directThreads';
  const q = query(
    collection(db, path),
    where('participantUids', 'array-contains', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads: DirectThreadRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            threadId: String(data.threadId || d.id),
            participantUids: Array.isArray(data.participantUids)
              ? data.participantUids.map((u) => String(u))
              : [],
            participantNames: Array.isArray(data.participantNames)
              ? data.participantNames.map((n) => String(n))
              : [],
            participantAvatars: Array.isArray(data.participantAvatars)
              ? data.participantAvatars.map((a) => String(a))
              : [],
            lastMessageText: String(data.lastMessageText || ''),
            lastMessageType: (data.lastMessageType as DirectMessageType) || 'text',
            lastMessageSenderUid: String(data.lastMessageSenderUid || ''),
            boxType: (data.boxType === 'request' ? 'request' : 'inbox') as DirectThreadBoxType,
            initiatorUid:
              typeof data.initiatorUid === 'string' ? data.initiatorUid : undefined,
            updatedAtMs: Number(data.updatedAtMs || Date.now()),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onThreads(threads);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToDirectMessages(
  threadId: string,
  onMessages: (msgs: DirectMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `directThreads/${threadId}/messages`;
  const q = query(
    collection(db, 'directThreads', threadId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: DirectMessageRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'MEEi User'),
          type: (data.type as DirectMessageType) || 'text',
          text: typeof data.text === 'string' ? data.text : undefined,
          emoji: typeof data.emoji === 'string' ? data.emoji : undefined,
          duration: typeof data.duration === 'string' ? data.duration : undefined,
          seconds: typeof data.seconds === 'number' ? data.seconds : undefined,
          bars: Array.isArray(data.bars) ? data.bars.map((n) => Number(n)) : undefined,
          audioDataUrl:
            typeof data.audioDataUrl === 'string' && data.audioDataUrl.length > 0
              ? data.audioDataUrl
              : undefined,
          kind:
            typeof data.kind === 'string' ? (data.kind as AttachmentKind) : undefined,
          fileName: typeof data.fileName === 'string' ? data.fileName : undefined,
          meta: typeof data.meta === 'string' ? data.meta : undefined,
          mediaDataUrl:
            typeof data.mediaDataUrl === 'string' && data.mediaDataUrl.length > 0
              ? data.mediaDataUrl
              : undefined,
          simDurationSec:
            typeof data.simDurationSec === 'number' ? data.simDurationSec : undefined,
          oneView: Boolean(data.oneView),
          viewedBy: Array.isArray(data.viewedBy)
            ? data.viewedBy.map((u) => String(u))
            : [],
          deleted: Boolean(data.deleted),
          createdAtMs:
            ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onMessages(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendDirectMessage(params: {
  threadId: string;
  senderUid: string;
  senderName: string;
  type: DirectMessageType;
  text?: string;
  emoji?: string;
  duration?: string;
  seconds?: number;
  bars?: number[];
  audioDataUrl?: string;
  kind?: AttachmentKind;
  fileName?: string;
  meta?: string;
  mediaDataUrl?: string;
  simDurationSec?: number;
  oneView?: boolean;
}): Promise<string> {
  const msgId = `dm_${params.senderUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const path = `directThreads/${params.threadId}/messages/${msgId}`;
  const docData: Record<string, unknown> = {
    senderUid: params.senderUid,
    senderName: (params.senderName.trim() || 'MEEi User').slice(0, 80),
    type: params.type,
    createdAt: serverTimestamp(),
  };

  let preview = '';
  if (params.type === 'text') {
    const cleanText = (params.text || '').trim().slice(0, 1000);
    docData.text = cleanText;
    preview = cleanText.slice(0, 180);
  } else if (params.type === 'big-emoji') {
    const em = (params.emoji || '✨').slice(0, 32);
    docData.emoji = em;
    preview = `${em} Sent a big emoji`;
  } else if (params.type === 'voice') {
    const dur = (params.duration || '0:03').slice(0, 16);
    docData.duration = dur;
    docData.seconds = Math.max(1, Math.min(600, Math.trunc(params.seconds || 3)));
    docData.bars = (params.bars || [40, 70, 50, 85, 65, 90, 55, 75]).slice(0, 24);
    if (params.audioDataUrl && params.audioDataUrl.length <= 255000) {
      docData.audioDataUrl = params.audioDataUrl;
    }
    preview = `🎤 Voice message (${dur})`;
  } else if (params.type === 'attachment') {
    const kind = params.kind || 'file';
    const fName = (params.fileName || 'Attachment').slice(0, 140);
    docData.kind = kind;
    docData.fileName = fName;
    docData.meta = (params.meta || kind.toUpperCase()).slice(0, 80);
    if (params.mediaDataUrl && params.mediaDataUrl.length <= 255000) {
      docData.mediaDataUrl = params.mediaDataUrl;
    }
    if (params.simDurationSec !== undefined) {
      docData.simDurationSec = Math.max(1, Math.min(120, Math.trunc(params.simDurationSec)));
    }
    docData.oneView = Boolean(params.oneView);
    docData.viewedBy = [];
    docData.deleted = false;
    preview = params.oneView
      ? `👁️ 1x One View ${kind.toUpperCase()}`
      : `📎 ${fName}`;
  }

  try {
    await setDoc(
      doc(db, 'directThreads', params.threadId, 'messages', msgId),
      docData
    );
    await updateDoc(doc(db, 'directThreads', params.threadId), {
      lastMessageText: (preview || 'New message').slice(0, 200),
      lastMessageType: params.type,
      lastMessageSenderUid: params.senderUid,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function consumeOneViewMessage(params: {
  threadId: string;
  messageId: string;
  viewerUid: string;
  isVideo: boolean;
}): Promise<void> {
  const path = `directThreads/${params.threadId}/messages/${params.messageId}`;
  const ref = doc(db, 'directThreads', params.threadId, 'messages', params.messageId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const existingViewed = Array.isArray(data.viewedBy)
        ? data.viewedBy.map((u) => String(u))
        : [];
      const nextViewed = existingViewed.includes(params.viewerUid)
        ? existingViewed
        : [...existingViewed, params.viewerUid].slice(0, 2);

      tx.update(ref, {
        viewedBy: nextViewed,
        deleted: params.isVideo ? true : Boolean(data.deleted),
        mediaDataUrl: params.isVideo ? '' : String(data.mediaDataUrl || ''),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCallSession(params: {
  threadId: string;
  callerUid: string;
  callerName: string;
  callerAvatar: string;
  calleeUid: string;
  calleeName: string;
  calleeAvatar: string;
  callType: CallType;
  offer: CallSdpPayload;
}): Promise<string> {
  const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `calls/${callId}`;
  try {
    await setDoc(doc(db, 'calls', callId), {
      callId,
      threadId: params.threadId,
      callerUid: params.callerUid,
      callerName: (params.callerName || 'MEEi Caller').slice(0, 80),
      callerAvatar: (params.callerAvatar || '').slice(0, 500),
      calleeUid: params.calleeUid,
      calleeName: (params.calleeName || 'MEEi Peer').slice(0, 80),
      calleeAvatar: (params.calleeAvatar || '').slice(0, 500),
      participantUids: [params.callerUid, params.calleeUid],
      callType: params.callType,
      status: 'ringing',
      offer: {
        type: String(params.offer.type || 'offer').slice(0, 16),
        sdp: String(params.offer.sdp || '').slice(0, 23900),
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return callId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptCallSession(params: {
  callId: string;
  answer: CallSdpPayload;
}): Promise<void> {
  const path = `calls/${params.callId}`;
  try {
    await updateDoc(doc(db, 'calls', params.callId), {
      status: 'accepted',
      answer: {
        type: String(params.answer.type || 'answer').slice(0, 16),
        sdp: String(params.answer.sdp || '').slice(0, 23900),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCallStatus(params: {
  callId: string;
  status?: CallStatus;
  callType?: CallType;
}): Promise<void> {
  const path = `calls/${params.callId}`;
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (params.status) patch.status = params.status;
  if (params.callType) patch.callType = params.callType;

  try {
    await updateDoc(doc(db, 'calls', params.callId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addCallIceCandidate(params: {
  callId: string;
  senderUid: string;
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
}): Promise<void> {
  const candId = `ice_${params.senderUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const path = `calls/${params.callId}/candidates/${candId}`;
  const payload: Record<string, unknown> = {
    senderUid: params.senderUid,
    candidate: params.candidate.slice(0, 2000),
    createdAt: serverTimestamp(),
  };
  if (typeof params.sdpMid === 'string' && params.sdpMid.length > 0) {
    payload.sdpMid = params.sdpMid.slice(0, 64);
  }
  if (typeof params.sdpMLineIndex === 'number' && Number.isFinite(params.sdpMLineIndex)) {
    payload.sdpMLineIndex = Math.max(-1, Math.min(32, Math.trunc(params.sdpMLineIndex)));
  }

  try {
    await setDoc(doc(db, 'calls', params.callId, 'candidates', candId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapDocToCallSession(id: string, data: Record<string, unknown>): CallSessionRecord {
  const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedTs = data.updatedAt as { toMillis?: () => number } | undefined;
  const offerObj =
    data.offer && typeof data.offer === 'object'
      ? (data.offer as Record<string, unknown>)
      : null;
  const answerObj =
    data.answer && typeof data.answer === 'object'
      ? (data.answer as Record<string, unknown>)
      : null;

  return {
    callId: String(data.callId || id),
    threadId: String(data.threadId || ''),
    callerUid: String(data.callerUid || ''),
    callerName: String(data.callerName || 'MEEi Caller'),
    callerAvatar: String(data.callerAvatar || ''),
    calleeUid: String(data.calleeUid || ''),
    calleeName: String(data.calleeName || 'MEEi Peer'),
    calleeAvatar: String(data.calleeAvatar || ''),
    participantUids: Array.isArray(data.participantUids)
      ? data.participantUids.map((u) => String(u))
      : [],
    callType: data.callType === 'video' ? 'video' : 'voice',
    status:
      data.status === 'accepted' || data.status === 'rejected' || data.status === 'ended'
        ? data.status
        : 'ringing',
    offer:
      offerObj && typeof offerObj.sdp === 'string'
        ? { type: String(offerObj.type || 'offer'), sdp: offerObj.sdp }
        : undefined,
    answer:
      answerObj && typeof answerObj.sdp === 'string'
        ? { type: String(answerObj.type || 'answer'), sdp: answerObj.sdp }
        : undefined,
    createdAtMs:
      createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : Date.now(),
    updatedAtMs:
      updatedTs && typeof updatedTs.toMillis === 'function' ? updatedTs.toMillis() : Date.now(),
  };
}

export function subscribeToUserCalls(
  uid: string,
  onCalls: (calls: CallSessionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'calls';
  const q = query(
    collection(db, path),
    where('participantUids', 'array-contains', uid),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToCallSession(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onCalls(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToCallSession(
  callId: string,
  onCall: (session: CallSessionRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `calls/${callId}`;
  return onSnapshot(
    doc(db, 'calls', callId),
    (snap) => {
      if (!snap.exists()) {
        onCall(null);
        return;
      }
      onCall(mapDocToCallSession(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToCallCandidates(
  callId: string,
  onCandidates: (candidates: CallCandidateRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `calls/${callId}/candidates`;
  const q = query(
    collection(db, 'calls', callId, 'candidates'),
    orderBy('createdAt', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: CallCandidateRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          candidate: String(data.candidate || ''),
          sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : undefined,
          sdpMLineIndex:
            typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : undefined,
        };
      });
      onCandidates(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// =====================================================================
// MEEi CREATOR STUDIO — LIVE ROOMS, CHAT, SEAT REQUESTS & REAL-TIME PK
// =====================================================================
export type CreatorStudioMode =
  | 'live'
  | 'pk_1v1'
  | 'multi_pk'
  | 'punishment_pk'
  | 'audio_room'
  | 'private_room';

export interface LiveRoomRecord {
  roomId: string;
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  hostPublicId: string;
  title: string;
  category: string;
  mode: CreatorStudioMode;
  status: 'live' | 'ended';
  isPrivate: boolean;
  privateCodeHash?: string;
  viewerCount: number;
  cameraOn: boolean;
  micOn: boolean;
  filterId: string;
  countryCode: string;
  giftPool: number;
  updatedAtMs: number;
}

export interface LiveRoomMessageRecord {
  id: string;
  senderUid: string;
  senderName: string;
  senderPublicId: string;
  text: string;
  msgType: 'chat' | 'gift' | 'system';
  createdAtMs: number;
}

export interface LiveRoomJoinRequestRecord {
  id: string;
  requesterUid: string;
  requesterName: string;
  requesterPublicId: string;
  requestKind: 'guest_live' | 'audio_seat' | 'private_join';
  status: 'pending' | 'approved' | 'rejected';
}

export type PkInviteMode = 'normal_1v1' | 'official_1v1' | 'multi_pk' | 'punishment_pk';
export type PkInviteStatus = 'pending' | 'accepted' | 'declined' | 'ended';

export interface PkInviteRecord {
  inviteId: string;
  fromUid: string;
  fromName: string;
  fromAvatar: string;
  fromPublicId: string;
  toUid: string;
  toName: string;
  toPublicId: string;
  participantUids: string[];
  pkMode: PkInviteMode;
  durationMin: number;
  countryCode?: string;
  scheduledLabel?: string;
  punishmentRule?: string;
  status: PkInviteStatus;
  fromScore: number;
  toScore: number;
  expiresAtMs: number;
  updatedAtMs: number;
}

export function getMeeiPublicId(uidOrSeed?: string | null): string {
  const seed = (uidOrSeed || 'MEEI100001').trim();
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 900000;
  }
  const num = 100000 + Math.abs(hash);
  return String(num);
}

export async function hashPrivateRoomCode(code5: string): Promise<string> {
  const clean = code5.replace(/\D/g, '').slice(0, 5);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`meei_private_${clean}`);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `h_${clean}`;
}

function mapDocToLiveRoom(id: string, data: Record<string, unknown>): LiveRoomRecord {
  return {
    roomId: String(data.roomId || id),
    hostUid: String(data.hostUid || ''),
    hostName: String(data.hostName || 'MEEi Creator'),
    hostAvatar: String(data.hostAvatar || ''),
    hostPublicId: String(data.hostPublicId || 'MEEI-100001'),
    title: String(data.title || 'Live Broadcast'),
    category: String(data.category || 'Music'),
    mode: (data.mode as CreatorStudioMode) || 'live',
    status: data.status === 'ended' ? 'ended' : 'live',
    isPrivate: Boolean(data.isPrivate),
    privateCodeHash:
      typeof data.privateCodeHash === 'string' ? data.privateCodeHash : undefined,
    viewerCount: Math.max(0, Math.trunc(Number(data.viewerCount || 1))),
    cameraOn: data.cameraOn !== undefined ? Boolean(data.cameraOn) : true,
    micOn: data.micOn !== undefined ? Boolean(data.micOn) : true,
    filterId: String(data.filterId || 'auto_beauty'),
    countryCode: String(data.countryCode || OWN_COUNTRY_CODE).toUpperCase(),
    giftPool: Math.max(0, Math.trunc(Number(data.giftPool || 0))),
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function startLiveRoomSession(params: {
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  title: string;
  category: string;
  mode: CreatorStudioMode;
  isPrivate: boolean;
  privateCodeHash?: string;
  cameraOn: boolean;
  micOn: boolean;
  filterId: string;
  countryCode?: string;
}): Promise<LiveRoomRecord> {
  const roomId = `live_${params.hostUid.slice(0, 10)}_${Date.now()}`;
  const path = `liveRooms/${roomId}`;
  const hostPublicId = getMeeiPublicId(params.hostUid);
  const nowMs = Math.trunc(Date.now());

  const payload: Record<string, unknown> = {
    roomId,
    hostUid: params.hostUid,
    hostName: (params.hostName.trim() || 'MEEi Creator').slice(0, 80),
    hostAvatar: (params.hostAvatar || '').slice(0, 500),
    hostPublicId,
    title: (params.title.trim() || 'MEEi Live Stage').slice(0, 100),
    category: (params.category.trim() || 'Music').slice(0, 40),
    mode: params.mode,
    status: 'live',
    isPrivate: Boolean(params.isPrivate),
    viewerCount: 1,
    cameraOn: Boolean(params.cameraOn),
    micOn: Boolean(params.micOn),
    filterId: (params.filterId || 'auto_beauty').slice(0, 32),
    countryCode: (params.countryCode || OWN_COUNTRY_CODE).toUpperCase().slice(0, 8),
    giftPool: 0,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.privateCodeHash) {
    payload.privateCodeHash = params.privateCodeHash.slice(0, 80);
  }

  try {
    await setDoc(doc(db, 'liveRooms', roomId), payload);
    return mapDocToLiveRoom(roomId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLiveRoomSession(
  roomId: string,
  patch: Partial<{
    title: string;
    category: string;
    mode: CreatorStudioMode;
    status: 'live' | 'ended';
    isPrivate: boolean;
    privateCodeHash: string;
    viewerCount: number;
    cameraOn: boolean;
    micOn: boolean;
    filterId: string;
    giftPool: number;
  }>
): Promise<void> {
  const path = `liveRooms/${roomId}`;
  const cleanPatch: Record<string, unknown> = {
    updatedAtMs: Math.trunc(Date.now()),
    updatedAt: serverTimestamp(),
  };

  if (patch.title !== undefined) cleanPatch.title = patch.title.trim().slice(0, 100) || 'Live';
  if (patch.category !== undefined) cleanPatch.category = patch.category.trim().slice(0, 40) || 'Music';
  if (patch.mode !== undefined) cleanPatch.mode = patch.mode;
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.isPrivate !== undefined) cleanPatch.isPrivate = patch.isPrivate;
  if (patch.privateCodeHash !== undefined)
    cleanPatch.privateCodeHash = patch.privateCodeHash.slice(0, 80);
  if (patch.viewerCount !== undefined)
    cleanPatch.viewerCount = Math.max(0, Math.min(1000000, Math.trunc(patch.viewerCount)));
  if (patch.cameraOn !== undefined) cleanPatch.cameraOn = patch.cameraOn;
  if (patch.micOn !== undefined) cleanPatch.micOn = patch.micOn;
  if (patch.filterId !== undefined) cleanPatch.filterId = patch.filterId.slice(0, 32);
  if (patch.giftPool !== undefined)
    cleanPatch.giftPool = Math.max(0, Math.min(100000000, Math.trunc(patch.giftPool)));

  try {
    await updateDoc(doc(db, 'liveRooms', roomId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToPublicLiveRooms(
  onRooms: (rooms: LiveRoomRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'liveRooms';
  const q = query(
    collection(db, path),
    where('isPrivate', '==', false),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const activeCutoff = Date.now() - 12 * 60 * 60 * 1000;
      const rooms = snap.docs
        .map((d) => mapDocToLiveRoom(d.id, d.data() as Record<string, unknown>))
        .filter((r) => r.status === 'live' && r.updatedAtMs >= activeCutoff)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onRooms(rooms);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToLiveRoom(
  roomId: string,
  onRoom: (room: LiveRoomRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `liveRooms/${roomId}`;
  return onSnapshot(
    doc(db, 'liveRooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(mapDocToLiveRoom(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToLiveRoomMessages(
  roomId: string,
  onMsgs: (msgs: LiveRoomMessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `liveRooms/${roomId}/messages`;
  const q = query(
    collection(db, 'liveRooms', roomId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: LiveRoomMessageRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'Viewer'),
          senderPublicId: String(data.senderPublicId || 'MEEI-000000'),
          text: String(data.text || ''),
          msgType:
            data.msgType === 'gift' || data.msgType === 'system'
              ? data.msgType
              : 'chat',
          createdAtMs:
            ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onMsgs(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendLiveRoomMessage(params: {
  roomId: string;
  senderUid: string;
  senderName: string;
  text: string;
  msgType?: 'chat' | 'gift' | 'system';
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 240);
  if (!cleanText) return;
  const msgId = `lm_${params.senderUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const path = `liveRooms/${params.roomId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'liveRooms', params.roomId, 'messages', msgId), {
      senderUid: params.senderUid,
      senderName: (params.senderName.trim() || 'MEEi User').slice(0, 80),
      senderPublicId: getMeeiPublicId(params.senderUid),
      text: cleanText,
      msgType: params.msgType || 'chat',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function sendLiveRoomJoinRequest(params: {
  roomId: string;
  requesterUid: string;
  requesterName: string;
  requestKind: 'guest_live' | 'audio_seat' | 'private_join';
}): Promise<void> {
  const reqId = `req_${params.requesterUid.slice(0, 12)}_${params.requestKind}`;
  const path = `liveRooms/${params.roomId}/requests/${reqId}`;
  try {
    await setDoc(doc(db, 'liveRooms', params.roomId, 'requests', reqId), {
      requesterUid: params.requesterUid,
      requesterName: (params.requesterName.trim() || 'MEEi User').slice(0, 80),
      requesterPublicId: getMeeiPublicId(params.requesterUid),
      requestKind: params.requestKind,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToLiveRoomJoinRequests(
  roomId: string,
  onReqs: (reqs: LiveRoomJoinRequestRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `liveRooms/${roomId}/requests`;
  const q = query(collection(db, 'liveRooms', roomId, 'requests'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: LiveRoomJoinRequestRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          requesterUid: String(data.requesterUid || ''),
          requesterName: String(data.requesterName || 'Guest'),
          requesterPublicId: String(data.requesterPublicId || 'MEEI-000000'),
          requestKind:
            data.requestKind === 'audio_seat' || data.requestKind === 'private_join'
              ? data.requestKind
              : 'guest_live',
          status:
            data.status === 'approved' || data.status === 'rejected'
              ? data.status
              : 'pending',
        };
      });
      onReqs(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function respondLiveRoomJoinRequest(params: {
  roomId: string;
  requestId: string;
  status: 'approved' | 'rejected';
}): Promise<void> {
  const path = `liveRooms/${params.roomId}/requests/${params.requestId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', params.roomId, 'requests', params.requestId), {
      status: params.status,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapDocToPkInvite(id: string, data: Record<string, unknown>): PkInviteRecord {
  const ts = data.updatedAt as { toMillis?: () => number } | undefined;
  return {
    inviteId: String(data.inviteId || id),
    fromUid: String(data.fromUid || ''),
    fromName: String(data.fromName || 'Creator'),
    fromAvatar: String(data.fromAvatar || ''),
    fromPublicId: String(data.fromPublicId || 'MEEI-100001'),
    toUid: String(data.toUid || ''),
    toName: String(data.toName || 'Creator'),
    toPublicId: String(data.toPublicId || 'MEEI-100002'),
    participantUids: Array.isArray(data.participantUids)
      ? data.participantUids.map((u) => String(u))
      : [],
    pkMode: (data.pkMode as PkInviteMode) || 'normal_1v1',
    durationMin: Math.max(1, Math.trunc(Number(data.durationMin || 5))),
    countryCode: typeof data.countryCode === 'string' ? data.countryCode : undefined,
    scheduledLabel:
      typeof data.scheduledLabel === 'string' ? data.scheduledLabel : undefined,
    punishmentRule:
      typeof data.punishmentRule === 'string' ? data.punishmentRule : undefined,
    status: (data.status as PkInviteStatus) || 'pending',
    fromScore: Math.max(0, Math.trunc(Number(data.fromScore || 0))),
    toScore: Math.max(0, Math.trunc(Number(data.toScore || 0))),
    expiresAtMs: Math.trunc(Number(data.expiresAtMs || Date.now())),
    updatedAtMs:
      ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
  };
}

export async function sendPkInvite(params: {
  fromUid: string;
  fromName: string;
  fromAvatar: string;
  toUid: string;
  toName: string;
  toPublicId?: string;
  pkMode: PkInviteMode;
  durationMin: number;
  expirySec: number;
  countryCode?: string;
  scheduledLabel?: string;
  punishmentRule?: string;
}): Promise<PkInviteRecord> {
  const inviteId = `pk_${params.fromUid.slice(0, 8)}_${Date.now()}`;
  const path = `pkInvites/${inviteId}`;
  const fromPublicId = getMeeiPublicId(params.fromUid);
  const toPublicId = params.toPublicId || getMeeiPublicId(params.toUid);
  const expiresAtMs = Math.trunc(Date.now() + params.expirySec * 1000);

  const payload: Record<string, unknown> = {
    inviteId,
    fromUid: params.fromUid,
    fromName: (params.fromName.trim() || 'Creator').slice(0, 80),
    fromAvatar: (params.fromAvatar || '').slice(0, 500),
    fromPublicId,
    toUid: params.toUid,
    toName: (params.toName.trim() || 'Creator').slice(0, 80),
    toPublicId: toPublicId.slice(0, 32),
    participantUids: [params.fromUid, params.toUid],
    pkMode: params.pkMode,
    durationMin: Math.max(1, Math.min(120, Math.trunc(params.durationMin))),
    status: 'pending',
    fromScore: 0,
    toScore: 0,
    expiresAtMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.countryCode) payload.countryCode = params.countryCode.slice(0, 12);
  if (params.scheduledLabel) payload.scheduledLabel = params.scheduledLabel.slice(0, 64);
  if (params.punishmentRule) payload.punishmentRule = params.punishmentRule.slice(0, 200);

  try {
    await setDoc(doc(db, 'pkInvites', inviteId), payload);
    return mapDocToPkInvite(inviteId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserPkInvites(
  uid: string,
  onInvites: (invites: PkInviteRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'pkInvites';
  const q = query(
    collection(db, path),
    where('participantUids', 'array-contains', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToPkInvite(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onInvites(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function respondPkInvite(params: {
  inviteId: string;
  status: 'accepted' | 'declined' | 'ended';
  durationMin?: number;
}): Promise<void> {
  const path = `pkInvites/${params.inviteId}`;
  const patch: Record<string, unknown> = {
    status: params.status,
    updatedAt: serverTimestamp(),
  };
  if (params.status === 'accepted' && params.durationMin) {
    patch.expiresAtMs = Math.trunc(Date.now() + params.durationMin * 60 * 1000);
  }
  try {
    await updateDoc(doc(db, 'pkInvites', params.inviteId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function boostPkInviteScore(params: {
  inviteId: string;
  fromScore: number;
  toScore: number;
}): Promise<void> {
  const path = `pkInvites/${params.inviteId}`;
  try {
    await updateDoc(doc(db, 'pkInvites', params.inviteId), {
      fromScore: Math.max(0, Math.trunc(params.fromScore)),
      toScore: Math.max(0, Math.trunc(params.toScore)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface SvipCountryOption {
  code: string;
  label: string;
  flag: string;
  isHomeCountry?: boolean;
}

export const OWN_COUNTRY_CODE = 'IN';

export const SVIP_COUNTRY_OPTIONS: SvipCountryOption[] = [
  { code: 'IN', label: 'India (Own Country Only)', flag: '🇮🇳', isHomeCountry: true },
];

export const MONTHLY_VIP_ID_CHANGE_LIMIT = 1; // 1 Time / Month
export const MONTHLY_FREE_VIP_VIDEO_SECONDS = 1800; // 30 minutes per month
export const DAILY_FREE_VIP_VIDEO_SECONDS = MONTHLY_FREE_VIP_VIDEO_SECONDS; // Backward-compat alias
export const EXTRA_VIDEO_PACK_INR = 100; // ₹100
export const EXTRA_VIDEO_PACK_SECONDS = 1800; // 30 minutes

export interface VipMemberPerksRecord {
  uid: string;
  customMeeiId: string;
  countryCode: string;
  idChangeMonthKey: string;
  idChangesUsedThisMonth: number;
  videoCallDayKey: string;
  dailyVideoSecondsUsedToday: number;
  videoCallMonthKey: string;
  monthlyVideoSecondsUsedThisMonth: number;
  extraVideoSecondsBalance: number;
  totalTopUpInr: number;
  svipPoints?: number;
  svipTier?: number;
  mysteryAlias?: string;
  activePrivileges?: string[];
}

export function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

export function getMonthKeyDiff(earlierKey: string, laterKey: string): number {
  const m1 = /^(\d{4})-(\d{2})$/.exec((earlierKey || '').trim());
  const m2 = /^(\d{4})-(\d{2})$/.exec((laterKey || '').trim());
  if (!m1 || !m2) return 0;
  const y1 = Number(m1[1]);
  const mo1 = Number(m1[2]);
  const y2 = Number(m2[1]);
  const mo2 = Number(m2[2]);
  return Math.max(0, (y2 - y1) * 12 + (mo2 - mo1));
}

export function getUserIdChangeStatus(
  perks: VipMemberPerksRecord | null | undefined,
  isPrimeSubscriber: boolean
): {
  canChange: boolean;
  remainingChanges: number;
  cooldownMonths: number;
  monthsRemaining: number;
} {
  const curMonth = getCurrentMonthKey();
  const cooldownMonths = isPrimeSubscriber ? 1 : 6;
  const usedBefore = (perks?.idChangesUsedThisMonth || 0) >= 1;
  const monthsElapsed = perks?.idChangeMonthKey
    ? getMonthKeyDiff(perks.idChangeMonthKey, curMonth)
    : cooldownMonths;
  const inCooldown = usedBefore && monthsElapsed < cooldownMonths;
  const monthsRemaining = inCooldown ? Math.max(1, cooldownMonths - monthsElapsed) : 0;
  return {
    canChange: !inCooldown,
    remainingChanges: inCooldown ? 0 : 1,
    cooldownMonths,
    monthsRemaining,
  };
}

export function getCurrentDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultVipPerks(uid: string): VipMemberPerksRecord {
  return {
    uid,
    customMeeiId: getMeeiPublicId(uid),
    countryCode: 'IN',
    idChangeMonthKey: getCurrentMonthKey(),
    idChangesUsedThisMonth: 0,
    videoCallDayKey: getCurrentDayKey(),
    dailyVideoSecondsUsedToday: 0,
    videoCallMonthKey: getCurrentMonthKey(),
    monthlyVideoSecondsUsedThisMonth: 0,
    extraVideoSecondsBalance: 0,
    totalTopUpInr: 0,
    svipPoints: 124500,
    svipTier: 6,
    mysteryAlias: 'Shadow Sovereign #07',
    activePrivileges: [
      'mystery_man',
      'invisible_visitor',
      'mystery_gifter',
      'reset_id',
      'unban_b_class',
      'unban_a_class',
      'golden_entry_ride',
      'custom_nameplate',
      'anti_kick_mute_shield',
    ],
  };
}

function mapDocToVipPerks(uid: string, data: Record<string, unknown>): VipMemberPerksRecord {
  const curMonth = getCurrentMonthKey();
  const curDay = getCurrentDayKey();
  const savedMonth = String(data.idChangeMonthKey || curMonth);
  const savedVideoMonth = String(data.videoCallMonthKey || '');
  const monthlyUsedRaw =
    savedVideoMonth === curMonth
      ? Number(data.monthlyVideoSecondsUsedThisMonth || 0)
      : 0;
  const clampedMonthlyUsed = Math.max(
    0,
    Math.min(MONTHLY_FREE_VIP_VIDEO_SECONDS, Math.trunc(monthlyUsedRaw))
  );

  return {
    uid: String(data.uid || uid),
    customMeeiId: String(data.customMeeiId || getMeeiPublicId(uid)),
    countryCode: String(data.countryCode || 'IN'),
    idChangeMonthKey: savedMonth,
    idChangesUsedThisMonth: Math.max(
      0,
      Math.min(
        MONTHLY_VIP_ID_CHANGE_LIMIT,
        Math.trunc(Number(data.idChangesUsedThisMonth || 0))
      )
    ),
    videoCallDayKey: curDay,
    dailyVideoSecondsUsedToday: clampedMonthlyUsed,
    videoCallMonthKey: curMonth,
    monthlyVideoSecondsUsedThisMonth: clampedMonthlyUsed,
    extraVideoSecondsBalance: Math.max(
      0,
      Math.trunc(Number(data.extraVideoSecondsBalance || 0))
    ),
    totalTopUpInr: Math.max(0, Math.trunc(Number(data.totalTopUpInr || 0))),
    svipPoints:
      typeof data.svipPoints === 'number'
        ? Math.max(0, Math.trunc(data.svipPoints))
        : 124500,
    svipTier:
      typeof data.svipTier === 'number'
        ? Math.max(1, Math.min(7, Math.trunc(data.svipTier)))
        : 6,
    mysteryAlias:
      typeof data.mysteryAlias === 'string' && data.mysteryAlias.trim()
        ? data.mysteryAlias
        : 'Shadow Sovereign #07',
    activePrivileges: Array.isArray(data.activePrivileges)
      ? data.activePrivileges.map(String).slice(0, 16)
      : [
          'mystery_man',
          'invisible_visitor',
          'mystery_gifter',
          'reset_id',
          'unban_b_class',
          'unban_a_class',
          'golden_entry_ride',
          'custom_nameplate',
          'anti_kick_mute_shield',
        ],
  };
}

export function subscribeToVipPerks(
  uid: string,
  onPerks: (perks: VipMemberPerksRecord) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `vipPerks/${uid}`;
  return onSnapshot(
    doc(db, 'vipPerks', uid),
    (snap) => {
      if (!snap.exists()) {
        onPerks(createDefaultVipPerks(uid));
        return;
      }
      onPerks(mapDocToVipPerks(uid, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function ensureVipPerksDoc(uid: string): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${uid}`;
  const ref = doc(db, 'vipPerks', uid);
  try {
    const snap = await getDocFromServer(ref).catch(() => null);
    if (snap && snap.exists()) {
      return mapDocToVipPerks(uid, snap.data() as Record<string, unknown>);
    }
    const defaults = createDefaultVipPerks(uid);
    await setDoc(ref, {
      ...defaults,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function changeSvipUserId(params: {
  uid: string;
  countryCode: string;
  customSlug: string;
  isSubscribed?: boolean;
}): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${params.uid}`;
  const ref = doc(db, 'vipPerks', params.uid);
  const requestedCountry =
    params.countryCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) ||
    OWN_COUNTRY_CODE;
  const cleanId = params.customSlug.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

  if (!/^[A-Z0-9]{6}$/.test(cleanId)) {
    throw new Error('User ID must be exactly 6 letters or numbers (A-Z, 0-9)');
  }

  const curMonth = getCurrentMonthKey();
  const curDay = getCurrentDayKey();
  const isPrime = Boolean(params.isSubscribed);
  const cooldownMonths = isPrime ? 1 : 6;

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? mapDocToVipPerks(params.uid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.uid);

      const ownCountry = (base.countryCode || requestedCountry || OWN_COUNTRY_CODE).toUpperCase();
      const monthsElapsed = getMonthKeyDiff(base.idChangeMonthKey, curMonth);
      if (base.idChangesUsedThisMonth >= 1 && monthsElapsed < cooldownMonths) {
        const leftMonths = Math.max(1, cooldownMonths - monthsElapsed);
        throw new Error(
          isPrime
            ? 'Monthly limit reached (1/1 Prime User ID change used this month)'
            : `Normal users can change User ID once every 6 months (${leftMonths} month(s) remaining)`
        );
      }

      const nextRecord: VipMemberPerksRecord = {
        ...base,
        uid: params.uid,
        customMeeiId: cleanId,
        countryCode: ownCountry,
        idChangeMonthKey: curMonth,
        idChangesUsedThisMonth: 1,
        videoCallDayKey: curDay,
        videoCallMonthKey: curMonth,
        dailyVideoSecondsUsedToday: base.monthlyVideoSecondsUsedThisMonth,
      };

      if (snap.exists()) {
        tx.update(ref, {
          customMeeiId: nextRecord.customMeeiId,
          countryCode: nextRecord.countryCode,
          idChangeMonthKey: nextRecord.idChangeMonthKey,
          idChangesUsedThisMonth: nextRecord.idChangesUsedThisMonth,
          videoCallDayKey: nextRecord.videoCallDayKey,
          videoCallMonthKey: nextRecord.videoCallMonthKey,
          dailyVideoSecondsUsedToday: nextRecord.dailyVideoSecondsUsedToday,
          monthlyVideoSecondsUsedThisMonth: nextRecord.monthlyVideoSecondsUsedThisMonth,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          ...nextRecord,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return nextRecord;
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Monthly limit') ||
        error.message.includes('User ID must') ||
        error.message.includes('once every 6 months'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function consumeVipVideoCallSeconds(params: {
  uid: string;
  secondsUsed: number;
}): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${params.uid}`;
  const ref = doc(db, 'vipPerks', params.uid);
  const delta = Math.max(1, Math.trunc(params.secondsUsed));
  const curDay = getCurrentDayKey();
  const curMonth = getCurrentMonthKey();

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? mapDocToVipPerks(params.uid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.uid);

      const monthlyUsed =
        base.videoCallMonthKey === curMonth ? base.monthlyVideoSecondsUsedThisMonth : 0;
      const monthlyRemaining = Math.max(0, MONTHLY_FREE_VIP_VIDEO_SECONDS - monthlyUsed);
      const fromMonthly = Math.min(monthlyRemaining, delta);
      const overflow = delta - fromMonthly;
      const fromExtra = Math.min(base.extraVideoSecondsBalance, overflow);

      const nextMonthlyUsed = monthlyUsed + fromMonthly;
      const nextExtra = Math.max(0, base.extraVideoSecondsBalance - fromExtra);

      const nextRecord: VipMemberPerksRecord = {
        ...base,
        idChangesUsedThisMonth: Math.min(MONTHLY_VIP_ID_CHANGE_LIMIT, base.idChangesUsedThisMonth),
        videoCallDayKey: curDay,
        dailyVideoSecondsUsedToday: nextMonthlyUsed,
        videoCallMonthKey: curMonth,
        monthlyVideoSecondsUsedThisMonth: nextMonthlyUsed,
        extraVideoSecondsBalance: nextExtra,
      };

      if (snap.exists()) {
        tx.update(ref, {
          idChangesUsedThisMonth: nextRecord.idChangesUsedThisMonth,
          videoCallDayKey: curDay,
          dailyVideoSecondsUsedToday: nextMonthlyUsed,
          videoCallMonthKey: curMonth,
          monthlyVideoSecondsUsedThisMonth: nextMonthlyUsed,
          extraVideoSecondsBalance: nextExtra,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          ...nextRecord,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return nextRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function buyExtraVideoMinutesPack(params: {
  uid: string;
  packs?: number;
}): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${params.uid}`;
  const ref = doc(db, 'vipPerks', params.uid);
  const packCount = Math.max(1, Math.min(10, Math.trunc(params.packs || 1)));
  const addedSeconds = packCount * EXTRA_VIDEO_PACK_SECONDS;
  const addedInr = packCount * EXTRA_VIDEO_PACK_INR;
  const curDay = getCurrentDayKey();
  const curMonth = getCurrentMonthKey();

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? mapDocToVipPerks(params.uid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.uid);

      const nextExtra = Math.min(360000, base.extraVideoSecondsBalance + addedSeconds);
      const nextTotalInr = Math.min(1000000, base.totalTopUpInr + addedInr);
      const nextRecord: VipMemberPerksRecord = {
        ...base,
        idChangesUsedThisMonth: Math.min(MONTHLY_VIP_ID_CHANGE_LIMIT, base.idChangesUsedThisMonth),
        videoCallDayKey: curDay,
        videoCallMonthKey: curMonth,
        extraVideoSecondsBalance: nextExtra,
        totalTopUpInr: nextTotalInr,
      };

      if (snap.exists()) {
        tx.update(ref, {
          idChangesUsedThisMonth: nextRecord.idChangesUsedThisMonth,
          videoCallDayKey: curDay,
          videoCallMonthKey: curMonth,
          monthlyVideoSecondsUsedThisMonth: nextRecord.monthlyVideoSecondsUsedThisMonth,
          dailyVideoSecondsUsedToday: nextRecord.dailyVideoSecondsUsedToday,
          extraVideoSecondsBalance: nextExtra,
          totalTopUpInr: nextTotalInr,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          ...nextRecord,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return nextRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =====================================================================
// FOLLOW GRAPH & MEEi SYSTEM NOTIFICATION SERVICE
// =====================================================================
export function subscribeToUserFollows(
  uid: string,
  onFollowed: (followedUids: string[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `userFollows/${uid}`;
  return onSnapshot(
    doc(db, 'userFollows', uid),
    (snap) => {
      if (!snap.exists()) {
        onFollowed([]);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const list = Array.isArray(data.followedUids)
        ? data.followedUids.map((x) => String(x)).filter(Boolean)
        : [];
      onFollowed(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function toggleFollowTarget(params: {
  uid: string;
  targetUid: string;
  follow: boolean;
}): Promise<string[]> {
  const path = `userFollows/${params.uid}`;
  const ref = doc(db, 'userFollows', params.uid);
  const cleanTarget = params.targetUid.trim().slice(0, 128);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const existingList =
        snap.exists() && Array.isArray(snap.data().followedUids)
          ? (snap.data().followedUids as unknown[]).map((x) => String(x))
          : [];
      let nextList = existingList;
      if (params.follow && !existingList.includes(cleanTarget)) {
        nextList = [...existingList, cleanTarget].slice(0, 200);
      } else if (!params.follow) {
        nextList = existingList.filter((id) => id !== cleanTarget);
      }

      if (snap.exists()) {
        tx.update(ref, {
          followedUids: nextList,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          uid: params.uid,
          followedUids: nextList,
          updatedAt: serverTimestamp(),
        });
      }
      return nextList;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type SystemNotificationCategory =
  | 'service'
  | 'vip'
  | 'id_change'
  | 'video_pack'
  | 'pk'
  | 'live'
  | 'message_route'
  | 'ad_promotion'
  | 'opening_ad'
  | 'svip_action'
  | 'sa_credit'
  | 'sa_moderation'
  | 'job_status'
  | 'grievance'
  | 'privacy';

export interface SystemNotificationRecord {
  notifId: string;
  recipientUid: string;
  category: SystemNotificationCategory;
  title: string;
  body: string;
  read: boolean;
  createdAtMs: number;
}

export async function createSystemNotification(params: {
  recipientUid: string;
  category: SystemNotificationCategory;
  title: string;
  body: string;
}): Promise<SystemNotificationRecord> {
  const notifId = `sys_${params.recipientUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const path = `systemNotifications/${notifId}`;
  const createdAtMs = Date.now();
  const payload = {
    notifId,
    recipientUid: params.recipientUid,
    category: params.category,
    title: (params.title.trim() || 'MEEi System Notice').slice(0, 100),
    body: (params.body.trim() || 'Update from MEEi Official Service.').slice(0, 320),
    read: false,
    createdAtMs,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'systemNotifications', notifId), payload);
    return {
      notifId,
      recipientUid: params.recipientUid,
      category: params.category,
      title: payload.title,
      body: payload.body,
      read: false,
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToSystemNotifications(
  uid: string,
  onNotifs: (notifs: SystemNotificationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'systemNotifications';
  const q = query(
    collection(db, path),
    where('recipientUid', '==', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SystemNotificationRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            notifId: String(data.notifId || d.id),
            recipientUid: String(data.recipientUid || uid),
            category: (data.category as SystemNotificationCategory) || 'service',
            title: String(data.title || 'MEEi System'),
            body: String(data.body || ''),
            read: Boolean(data.read),
            createdAtMs: Number(data.createdAtMs || Date.now()),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onNotifs(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function markSystemNotificationRead(notifId: string): Promise<void> {
  const path = `systemNotifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'systemNotifications', notifId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =============================================================================
// SINGLE MAIN ADMIN LOCK & COUNTRY ADMIN ROLE HIERARCHY
// =============================================================================
// CHANGE MAIN ADMIN EMAIL OR UID ALLOWLIST HERE (must also match firestore.rules lines 36-44)
export const MAIN_ADMIN_EMAIL = 'ashiamdutta1@gmail.com';
export const ADMIN_EMAIL = MAIN_ADMIN_EMAIL;
export const MAIN_ADMIN_UIDS: readonly string[] = [];
export const DEFAULT_PROFILE_PRIVILEGE_ID = 'creator_profile';

export function isMainAdminUser(user?: User | null): boolean {
  if (!user) return false;
  const emailMatch =
    (user.email || '').toLowerCase() === MAIN_ADMIN_EMAIL && Boolean(user.emailVerified);
  const uidMatch = MAIN_ADMIN_UIDS.includes(user.uid);
  return emailMatch || uidMatch;
}

// Backwards-compatible alias kept strict to Main Admin
export function isMeeiAdminUser(user?: User | null): boolean {
  return isMainAdminUser(user);
}

export interface UserAdminRoleInfo {
  isMainAdmin: boolean;
  isCountryAdmin: boolean;
  assignedCountry: string | null;
  hasAnyAdminAccess: boolean;
}

export function getUserAdminRoleInfo(
  user: User | null | undefined,
  saRoles: SaRoleAssignmentRecord[],
  disabledCountries: string[]
): UserAdminRoleInfo {
  if (isMainAdminUser(user)) {
    return {
      isMainAdmin: true,
      isCountryAdmin: false,
      assignedCountry: null,
      hasAnyAdminAccess: true,
    };
  }
  if (!user) {
    return {
      isMainAdmin: false,
      isCountryAdmin: false,
      assignedCountry: null,
      hasAnyAdminAccess: false,
    };
  }
  const publicId = getMeeiPublicId(user.uid).toUpperCase();
  const matchRole = saRoles.find(
    (r) =>
      r.active &&
      r.role === 'COUNTRY_ADMIN' &&
      r.country !== 'GLOBAL' &&
      (r.userId === user.uid || r.userId.toUpperCase() === publicId)
  );
  if (!matchRole) {
    return {
      isMainAdmin: false,
      isCountryAdmin: false,
      assignedCountry: null,
      hasAnyAdminAccess: false,
    };
  }
  const isDisabled = disabledCountries.includes(matchRole.country.toUpperCase());
  return {
    isMainAdmin: false,
    isCountryAdmin: !isDisabled,
    assignedCountry: matchRole.country.toUpperCase(),
    hasAnyAdminAccess: !isDisabled,
  };
}

export interface AdminBannerConfigRecord {
  bannerId: string;
  presetKey: string;
  tag: string;
  title: string;
  scheduleText: string;
  imageUrl?: string;
  active: boolean;
  updatedByEmail: string;
  updatedAtMs: number;
}

export const DEFAULT_ADMIN_BANNER: AdminBannerConfigRecord = {
  bannerId: 'eventBanner',
  presetKey: 'star_creator',
  tag: 'GLOBAL GALA',
  title: 'Golden Star Creator Awards',
  scheduleText: 'TONIGHT · 20:00 UTC · 500K COINS',
  imageUrl: '/src/assets/images/creator_hero_banner_1796811089979.jpg',
  active: true,
  updatedByEmail: ADMIN_EMAIL,
  updatedAtMs: 0,
};

export function subscribeToAdminBanner(
  onBanner: (banner: AdminBannerConfigRecord) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'liveConfig/eventBanner';
  return onSnapshot(
    doc(db, 'liveConfig', 'eventBanner'),
    (snap) => {
      if (!snap.exists()) {
        onBanner(DEFAULT_ADMIN_BANNER);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onBanner({
        bannerId: 'eventBanner',
        presetKey: String(data.presetKey || 'star_creator'),
        tag: String(data.tag || 'GLOBAL GALA'),
        title: String(data.title || 'Golden Star Creator Awards'),
        scheduleText: String(data.scheduleText || 'TONIGHT · 20:00 UTC · 500K COINS'),
        imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : DEFAULT_ADMIN_BANNER.imageUrl,
        active: data.active !== undefined ? Boolean(data.active) : true,
        updatedByEmail: String(data.updatedByEmail || ADMIN_EMAIL),
        updatedAtMs: Number(data.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveAdminBannerByAdmin(
  user: User,
  input: {
    presetKey: string;
    tag: string;
    title: string;
    scheduleText: string;
    imageUrl?: string;
    active: boolean;
  }
): Promise<void> {
  if (!isMeeiAdminUser(user)) {
    throw new Error('Only verified MEEi Admin can update the event banner.');
  }
  const path = 'liveConfig/eventBanner';
  const payload: Record<string, unknown> = {
    bannerId: 'eventBanner',
    presetKey: (input.presetKey || 'custom').slice(0, 40),
    tag: (input.tag.trim() || 'GLOBAL GALA').slice(0, 40),
    title: (input.title.trim() || 'Golden Star Creator Awards').slice(0, 100),
    scheduleText: (input.scheduleText.trim() || 'LIVE TONIGHT').slice(0, 80),
    active: Boolean(input.active),
    updatedByEmail: user.email || ADMIN_EMAIL,
    updatedAtMs: Math.trunc(Date.now()),
    updatedAt: serverTimestamp(),
  };
  if (input.imageUrl && input.imageUrl.trim()) {
    payload.imageUrl = input.imageUrl.trim().slice(0, 500);
  }
  try {
    await setDoc(doc(db, 'liveConfig', 'eventBanner'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function uploadLiveEventBannerImage(
  adminUser: User,
  file: File
): Promise<{ downloadUrl: string; storagePath: string }> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi Admin can upload the live event banner.');
  }
  const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const storagePath = `live_event_banners/banner_${Date.now()}_${cleanFileName}`;
  const fileRef = storageRef(storage, storagePath);
  const contentType = file.type || 'image/jpeg';
  await uploadBytes(fileRef, file, { contentType });
  const downloadUrl = await getDownloadURL(fileRef);
  return { downloadUrl, storagePath };
}

export interface ProfilePrivilegeRecord {
  targetUid: string;
  verified: boolean;
  goldenBadgeEnabled: boolean;
  subscriptionEnabled: boolean;
  subscriptionLabel: string;
  subscriptionMonthlyPrice: number;
  updatedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToProfilePrivileges(
  targetUid: string,
  onPrivilege: (privilege: ProfilePrivilegeRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeUid = (targetUid || DEFAULT_PROFILE_PRIVILEGE_ID).replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `profilePrivileges/${safeUid}`;
  return onSnapshot(
    doc(db, 'profilePrivileges', safeUid),
    (snap) => {
      if (!snap.exists()) {
        onPrivilege(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onPrivilege({
        targetUid: safeUid,
        verified: Boolean(data.verified),
        goldenBadgeEnabled: Boolean(data.goldenBadgeEnabled),
        subscriptionEnabled: Boolean(data.subscriptionEnabled),
        subscriptionLabel: String(data.subscriptionLabel || 'Prime Host VIP'),
        subscriptionMonthlyPrice: Number(data.subscriptionMonthlyPrice || 600),
        updatedByEmail: String(data.updatedByEmail || ADMIN_EMAIL),
        updatedAtMs: Number(data.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveProfilePrivilegesByAdmin(
  adminUser: User,
  targetUid: string,
  input: {
    verified: boolean;
    goldenBadgeEnabled: boolean;
    subscriptionEnabled: boolean;
    subscriptionLabel: string;
    subscriptionMonthlyPrice: number;
  }
): Promise<void> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi Admin can modify verify ticks, VIP prices, or Golden Badges.');
  }
  const safeUid = (targetUid || DEFAULT_PROFILE_PRIVILEGE_ID).replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `profilePrivileges/${safeUid}`;
  const price = Math.max(1, Math.min(999, Number(input.subscriptionMonthlyPrice) || 600));
  const payload = {
    targetUid: safeUid,
    verified: Boolean(input.verified),
    goldenBadgeEnabled: Boolean(input.goldenBadgeEnabled),
    subscriptionEnabled: Boolean(input.subscriptionEnabled),
    subscriptionLabel: (input.subscriptionLabel.trim() || 'Prime Host VIP').slice(0, 40),
    subscriptionMonthlyPrice: Math.round(price * 100) / 100,
    updatedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: Math.trunc(Date.now()),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'profilePrivileges', safeUid), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type AdScopeType = 'own_country' | 'specific_cities' | 'global';
export type AdPromotionStatus = 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED';
export type AdPostMediaType = 'reel' | 'long_video' | 'post';

export interface AdPromotionRecord {
  promoId: string;
  ownerUid: string;
  ownerName: string;
  postId: string;
  postTitle: string;
  postMediaType: AdPostMediaType;
  postThumbnail?: string;
  scopeType: AdScopeType;
  countries: string[];
  cities: string[];
  ageMin: number;
  ageMax: number;
  genders: string[];
  startAtIso: string;
  endAtIso: string;
  budgetInr: number;
  baseInr?: number;
  gstInr?: number;
  estimatedReach: number;
  paymentStatus: 'paid';
  paymentRef: string;
  status: AdPromotionStatus;
  adminNote?: string;
  reviewedByEmail?: string;
  updatedAtMs: number;
}

function mapDocToAdPromotion(id: string, data: Record<string, unknown>): AdPromotionRecord {
  const rawScope = String(data.scopeType || 'own_country');
  const scopeType: AdScopeType =
    rawScope === 'specific_cities' || rawScope === 'global' ? rawScope : 'own_country';
  const rawMedia = String(data.postMediaType || 'post');
  const postMediaType: AdPostMediaType =
    rawMedia === 'reel' || rawMedia === 'long_video' ? rawMedia : 'post';
  const rawStatus = String(data.status || 'PENDING_ADMIN_APPROVAL');
  const status: AdPromotionStatus =
    rawStatus === 'APPROVED' || rawStatus === 'REJECTED' ? rawStatus : 'PENDING_ADMIN_APPROVAL';

  const total = Math.max(10, Number(data.budgetInr || 499));
  const baseInr =
    typeof data.baseInr === 'number' ? data.baseInr : Math.round((total / 1.18) * 100) / 100;
  const gstInr =
    typeof data.gstInr === 'number' ? data.gstInr : Math.round((total - baseInr) * 100) / 100;

  return {
    promoId: String(data.promoId || id),
    ownerUid: String(data.ownerUid || ''),
    ownerName: String(data.ownerName || 'MEEi Creator'),
    postId: String(data.postId || ''),
    postTitle: String(data.postTitle || 'Promoted Post'),
    postMediaType,
    postThumbnail: typeof data.postThumbnail === 'string' ? data.postThumbnail : undefined,
    scopeType,
    countries: Array.isArray(data.countries) ? data.countries.map(String) : ['India'],
    cities: Array.isArray(data.cities) ? data.cities.map(String) : [],
    ageMin: Math.max(13, Math.trunc(Number(data.ageMin || 18))),
    ageMax: Math.min(99, Math.trunc(Number(data.ageMax || 45))),
    genders: Array.isArray(data.genders) ? data.genders.map(String) : ['All'],
    startAtIso: String(data.startAtIso || ''),
    endAtIso: String(data.endAtIso || ''),
    budgetInr: total,
    baseInr,
    gstInr,
    estimatedReach: Math.max(100, Math.trunc(Number(data.estimatedReach || 5000))),
    paymentStatus: 'paid',
    paymentRef: String(data.paymentRef || 'PAY-MEEI'),
    status,
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    reviewedByEmail: typeof data.reviewedByEmail === 'string' ? data.reviewedByEmail : undefined,
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function submitAdPromotion(params: {
  ownerUid: string;
  ownerName: string;
  postId: string;
  postTitle: string;
  postMediaType: AdPostMediaType;
  postThumbnail?: string;
  scopeType: AdScopeType;
  countries: string[];
  cities: string[];
  ageMin: number;
  ageMax: number;
  genders: string[];
  startAtIso: string;
  endAtIso: string;
  budgetInr: number;
  baseInr?: number;
  gstInr?: number;
  estimatedReach: number;
}): Promise<AdPromotionRecord> {
  const promoId = `ad_${params.ownerUid.slice(0, 8)}_${Date.now()}`;
  const path = `adPromotions/${promoId}`;
  const nowMs = Math.trunc(Date.now());
  const cleanCountries = (params.countries.length > 0 ? params.countries : ['India'])
    .map((c) => c.trim().slice(0, 48))
    .filter(Boolean)
    .slice(0, 30);
  const cleanCities = params.cities
    .map((c) => c.trim().slice(0, 48))
    .filter(Boolean)
    .slice(0, 40);
  const cleanGenders = (params.genders.length > 0 ? params.genders : ['All'])
    .map((g) => g.trim().slice(0, 20))
    .filter(Boolean)
    .slice(0, 5);
  const ageMin = Math.max(13, Math.min(80, Math.trunc(params.ageMin || 18)));
  const ageMax = Math.max(ageMin, Math.min(99, Math.trunc(params.ageMax || 45)));
  const budgetInr = Math.max(10, Math.min(5000000, Math.round(Number(params.budgetInr) || 499)));
  const baseInr =
    params.baseInr !== undefined
      ? Math.max(1, Math.round(params.baseInr * 100) / 100)
      : Math.round((budgetInr / 1.18) * 100) / 100;
  const gstInr =
    params.gstInr !== undefined
      ? Math.max(0, Math.round(params.gstInr * 100) / 100)
      : Math.round((budgetInr - baseInr) * 100) / 100;
  const estimatedReach = Math.max(100, Math.min(50000000, Math.trunc(params.estimatedReach || 5000)));
  const paymentRef = `MEEI_AD_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const payload: Record<string, unknown> = {
    promoId,
    ownerUid: params.ownerUid,
    ownerName: (params.ownerName.trim() || 'MEEi Creator').slice(0, 80),
    postId: (params.postId || 'post_1').slice(0, 128),
    postTitle: (params.postTitle.trim() || 'MEEi Promoted Post').slice(0, 140),
    postMediaType: params.postMediaType,
    scopeType: params.scopeType,
    countries: cleanCountries,
    cities: cleanCities,
    ageMin,
    ageMax,
    genders: cleanGenders,
    startAtIso: (params.startAtIso || new Date().toISOString()).slice(0, 40),
    endAtIso: (params.endAtIso || new Date(Date.now() + 86400000 * 3).toISOString()).slice(0, 40),
    budgetInr,
    baseInr,
    gstInr,
    estimatedReach,
    paymentStatus: 'paid',
    paymentRef,
    status: 'PENDING_ADMIN_APPROVAL',
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.postThumbnail && params.postThumbnail.trim() && !params.postThumbnail.startsWith('data:')) {
    payload.postThumbnail = params.postThumbnail.trim().slice(0, 500);
  }

  try {
    await setDoc(doc(db, 'adPromotions', promoId), payload);
    return mapDocToAdPromotion(promoId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserAdPromotions(
  uid: string,
  onAds: (ads: AdPromotionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'adPromotions';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToAdPromotion(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onAds(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToApprovedAdPromotions(
  onAds: (ads: AdPromotionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'adPromotions';
  const q = query(collection(db, path), where('status', '==', 'APPROVED'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToAdPromotion(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onAds(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllAdPromotionsForAdmin(
  adminUser: User | null | undefined,
  onAds: (ads: AdPromotionRecord[]) => void,
  onError?: (err: Error) => void,
  allowCountryAdmin = false
): Unsubscribe {
  if (!isMainAdminUser(adminUser) && !allowCountryAdmin) {
    onAds([]);
    return () => {};
  }
  const path = 'adPromotions';
  const q = query(collection(db, path), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToAdPromotion(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onAds(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function reviewAdPromotionByAdmin(params: {
  adminUser: User;
  promo: AdPromotionRecord;
  decision: 'APPROVED' | 'REJECTED';
  adminNote?: string;
  allowCountryAdmin?: boolean;
}): Promise<void> {
  if (!isMainAdminUser(params.adminUser) && !params.allowCountryAdmin) {
    throw new Error('Only authorized MEEi Admin can approve or reject paid post promotions.');
  }
  const path = `adPromotions/${params.promo.promoId}`;
  const note = (params.adminNote || '').trim().slice(0, 240);
  const nowMs = Math.trunc(Date.now());

  try {
    await updateDoc(doc(db, 'adPromotions', params.promo.promoId), {
      status: params.decision,
      adminNote: note || (params.decision === 'APPROVED' ? 'Approved for MEEi Ad Delivery' : 'Needs policy adjustment'),
      reviewedByEmail: params.adminUser.email || ADMIN_EMAIL,
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  // Send system notification to post owner
  try {
    await createSystemNotification({
      recipientUid: params.promo.ownerUid,
      category: 'ad_promotion',
      title:
        params.decision === 'APPROVED'
          ? 'Ad Boost Approved & Live'
          : 'Ad Boost Needs Review',
      body:
        params.decision === 'APPROVED'
          ? `Your promoted post "${params.promo.postTitle}" (₹${params.promo.budgetInr} incl. GST) was approved and is delivering to ${params.promo.countries.join(', ')}.`
          : `Your promoted post "${params.promo.postTitle}" was declined.${note ? ` Reason: ${note}` : ''}`,
    });
  } catch {
    // Non-blocking notification failure
  }
}

// =============================================================================
// APP OPENING ADS, SHARED GIFT BOX, SVIP ACTIONS & SA MASTER ADMIN CONTROLS
// =============================================================================

export type OpeningAdScopeType = 'own_country' | 'countries' | 'global';
export type OpeningAdStatus = 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED';
export type OpeningAdDestinationType = 'profile' | 'website';

export interface OpeningAdRecord {
  adId: string;
  ownerUid: string;
  ownerName: string;
  title: string;
  mediaKind: 'photo' | 'video';
  mediaFileName: string;
  mediaSizeBytes: number;
  mediaDurationSec: number;
  mediaKey: string;
  mediaUrl?: string;
  mediaStoragePath?: string;
  aspectRatio?: '9:16';
  isActive?: boolean;
  previewDataUrl?: string;
  scopeType: OpeningAdScopeType;
  countries: string[];
  budgetInr: number;
  baseInr?: number;
  gstInr?: number;
  durationDays?: number;
  destinationType?: OpeningAdDestinationType;
  targetProfileUid?: string;
  targetProfilePublicId?: string;
  targetWebsiteUrl?: string;
  slotNumber?: number;
  isAdminDirectBanner?: boolean;
  paymentStatus: 'paid';
  paymentRef: string;
  status: OpeningAdStatus;
  adminNote?: string;
  reviewedByEmail?: string;
  updatedAtMs: number;
}

function mapDocToOpeningAd(id: string, data: Record<string, unknown>): OpeningAdRecord {
  const rawScope = String(data.scopeType || 'own_country');
  const scopeType: OpeningAdScopeType =
    rawScope === 'countries' || rawScope === 'global' ? rawScope : 'own_country';
  const rawStatus = String(data.status || 'PENDING_ADMIN_APPROVAL');
  const status: OpeningAdStatus =
    rawStatus === 'APPROVED' || rawStatus === 'REJECTED' ? rawStatus : 'PENDING_ADMIN_APPROVAL';
  const total = Math.max(0, Number(data.budgetInr ?? 999));
  const baseInr =
    typeof data.baseInr === 'number' ? data.baseInr : Math.round((total / 1.18) * 100) / 100;
  const gstInr =
    typeof data.gstInr === 'number' ? data.gstInr : Math.round((total - baseInr) * 100) / 100;
  const rawDest = data.destinationType === 'website' ? 'website' : 'profile';
  const slotNum =
    typeof data.slotNumber === 'number' ? Math.max(0, Math.min(4, Math.trunc(data.slotNumber))) : 1;

  return {
    adId: String(data.adId || id),
    ownerUid: String(data.ownerUid || ''),
    ownerName: String(data.ownerName || 'MEEi Advertiser'),
    title: String(data.title || 'MEEi Opening Ad'),
    mediaKind: data.mediaKind === 'video' ? 'video' : 'photo',
    mediaFileName: String(data.mediaFileName || 'opening-ad.jpg'),
    mediaSizeBytes: Math.max(1, Number(data.mediaSizeBytes || 0)),
    mediaDurationSec: Math.max(0, Number(data.mediaDurationSec || 0)),
    mediaKey: String(data.mediaKey || id),
    mediaUrl: typeof data.mediaUrl === 'string' && data.mediaUrl ? data.mediaUrl : undefined,
    mediaStoragePath:
      typeof data.mediaStoragePath === 'string' && data.mediaStoragePath
        ? data.mediaStoragePath
        : undefined,
    aspectRatio: '9:16',
    isActive: data.isActive !== false,
    previewDataUrl: typeof data.previewDataUrl === 'string' ? data.previewDataUrl : undefined,
    scopeType,
    countries: Array.isArray(data.countries) ? data.countries.map(String) : ['IN'],
    budgetInr: total,
    baseInr,
    gstInr,
    durationDays: typeof data.durationDays === 'number' ? data.durationDays : 1,
    destinationType: rawDest,
    targetProfileUid: typeof data.targetProfileUid === 'string' ? data.targetProfileUid : String(data.ownerUid || ''),
    targetProfilePublicId:
      typeof data.targetProfilePublicId === 'string' ? data.targetProfilePublicId : undefined,
    targetWebsiteUrl: typeof data.targetWebsiteUrl === 'string' ? data.targetWebsiteUrl : undefined,
    slotNumber: slotNum,
    isAdminDirectBanner: Boolean(data.isAdminDirectBanner),
    paymentStatus: 'paid',
    paymentRef: String(data.paymentRef || 'MEEI_OPEN'),
    status,
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    reviewedByEmail: typeof data.reviewedByEmail === 'string' ? data.reviewedByEmail : undefined,
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function uploadOpeningBannerAsset(params: {
  adminUser: User;
  adId: string;
  file: File;
}): Promise<{ downloadUrl: string; storagePath: string }> {
  const { adminUser, adId, file } = params;
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can upload App Opening 9:16 video or poster assets.');
  }
  const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const storagePath = `opening_banners/${adId}/${Date.now()}_${cleanFileName}`;
  const fileRef = storageRef(storage, storagePath);
  const lower = cleanFileName.toLowerCase();
  const contentType =
    file.type ||
    (lower.endsWith('.mp4')
      ? 'video/mp4'
      : lower.endsWith('.webm')
      ? 'video/webm'
      : lower.endsWith('.mov')
      ? 'video/quicktime'
      : lower.endsWith('.webp')
      ? 'image/webp'
      : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
      ? 'image/jpeg'
      : 'image/png');
  await uploadBytes(fileRef, file, { contentType });
  const downloadUrl = await getDownloadURL(fileRef);
  return { downloadUrl, storagePath };
}

export async function submitOpeningAd(params: {
  ownerUid: string;
  ownerName: string;
  title: string;
  mediaKind: 'photo' | 'video';
  mediaFileName: string;
  mediaSizeBytes: number;
  mediaDurationSec: number;
  mediaKey: string;
  previewDataUrl?: string;
  scopeType: OpeningAdScopeType;
  countries: string[];
  budgetInr: number;
  baseInr?: number;
  gstInr?: number;
  durationDays?: number;
  destinationType: OpeningAdDestinationType;
  targetProfileUid?: string;
  targetProfilePublicId?: string;
  targetWebsiteUrl?: string;
}): Promise<OpeningAdRecord> {
  const adId = `opad_${params.ownerUid.slice(0, 8)}_${Date.now()}`;
  const path = `openingAds/${adId}`;
  const nowMs = Math.trunc(Date.now());
  const cleanCountries = (params.countries.length > 0 ? params.countries : ['IN'])
    .map((c) => c.trim().toUpperCase().slice(0, 12))
    .filter(Boolean)
    .slice(0, 198);
  const paymentRef = `MEEI_OPAD_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const total = Math.max(0, Math.min(5000000, Math.round(params.budgetInr || 999)));
  const baseInr =
    params.baseInr !== undefined
      ? Math.max(0, Math.round(params.baseInr * 100) / 100)
      : Math.round((total / 1.18) * 100) / 100;
  const gstInr =
    params.gstInr !== undefined
      ? Math.max(0, Math.round(params.gstInr * 100) / 100)
      : Math.round((total - baseInr) * 100) / 100;

  const payload: Record<string, unknown> = {
    adId,
    ownerUid: params.ownerUid,
    ownerName: (params.ownerName.trim() || 'MEEi Advertiser').slice(0, 80),
    title: (params.title.trim() || 'MEEi Opening Banner Ad').slice(0, 120),
    mediaKind: params.mediaKind,
    mediaFileName: (params.mediaFileName || 'banner.jpg').slice(0, 140),
    mediaSizeBytes: Math.min(31457280, Math.max(1, Math.trunc(params.mediaSizeBytes))),
    mediaDurationSec: Math.min(30, Math.max(0, Number(params.mediaDurationSec || 0))),
    mediaKey: params.mediaKey.slice(0, 140),
    aspectRatio: '9:16',
    isActive: true,
    scopeType: params.scopeType,
    countries: cleanCountries,
    budgetInr: total,
    baseInr,
    gstInr,
    durationDays: Math.max(1, Math.min(30, Math.trunc(params.durationDays || 1))),
    destinationType: params.destinationType,
    targetProfileUid: (params.targetProfileUid || params.ownerUid).slice(0, 128),
    targetProfilePublicId: (
      params.targetProfilePublicId || getMeeiPublicId(params.ownerUid)
    ).slice(0, 40),
    slotNumber: 0,
    isAdminDirectBanner: false,
    paymentStatus: 'paid',
    paymentRef,
    status: 'PENDING_ADMIN_APPROVAL',
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.destinationType === 'website' && params.targetWebsiteUrl) {
    payload.targetWebsiteUrl = params.targetWebsiteUrl.trim().slice(0, 500);
  }
  if (params.previewDataUrl && params.previewDataUrl.length <= 440000) {
    payload.previewDataUrl = params.previewDataUrl;
  }

  try {
    await setDoc(doc(db, 'openingAds', adId), payload);
    return mapDocToOpeningAd(adId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function publishAdminDirectOpeningAd(params: {
  adminUser: User;
  adId?: string;
  title: string;
  mediaKind: 'photo' | 'video';
  mediaFileName: string;
  mediaSizeBytes: number;
  mediaDurationSec: number;
  mediaKey: string;
  mediaUrl?: string;
  mediaStoragePath?: string;
  previewDataUrl?: string;
  scopeType: OpeningAdScopeType;
  countries: string[];
  slotNumber: number;
  destinationType: OpeningAdDestinationType;
  targetProfileUid?: string;
  targetProfilePublicId?: string;
  targetWebsiteUrl?: string;
  isActive?: boolean;
}): Promise<OpeningAdRecord> {
  if (!isMainAdminUser(params.adminUser)) {
    throw new Error('Only Main Admin can publish direct full-size App Opening Banners.');
  }
  const cleanSlot = Math.max(1, Math.min(4, Math.trunc(params.slotNumber || 1)));
  const adId = (params.adId || `opad_admin_slot_${cleanSlot}_${Date.now()}`).replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );
  const nowMs = Math.trunc(Date.now());
  const cleanCountries = (params.countries.length > 0 ? params.countries : ['GLOBAL'])
    .map((c) => c.trim().toUpperCase().slice(0, 12))
    .filter(Boolean)
    .slice(0, 198);

  const payload: Record<string, unknown> = {
    adId,
    ownerUid: params.adminUser.uid,
    ownerName: 'MEEi Official',
    title: (params.title.trim() || 'MEEi Official Opening Spotlight').slice(0, 120),
    mediaKind: params.mediaKind,
    mediaFileName: (params.mediaFileName || 'official-banner.jpg').slice(0, 140),
    mediaSizeBytes: Math.min(31457280, Math.max(1024, Math.trunc(params.mediaSizeBytes || 2048))),
    mediaDurationSec: Math.min(30, Math.max(0, Number(params.mediaDurationSec || 0))),
    mediaKey: params.mediaKey.slice(0, 140),
    aspectRatio: '9:16',
    isActive: params.isActive !== false,
    scopeType: params.scopeType,
    countries: cleanCountries,
    budgetInr: 0,
    baseInr: 0,
    gstInr: 0,
    durationDays: 30,
    destinationType: params.destinationType,
    targetProfileUid: (params.targetProfileUid || params.adminUser.uid).slice(0, 128),
    targetProfilePublicId: (
      params.targetProfilePublicId || getMeeiPublicId(params.adminUser.uid)
    ).slice(0, 40),
    slotNumber: cleanSlot,
    isAdminDirectBanner: true,
    paymentStatus: 'paid',
    paymentRef: 'ADMIN_DIRECT',
    status: 'APPROVED',
    adminNote: `Published directly into Slot #${cleanSlot} by Main Admin`,
    reviewedByEmail: params.adminUser.email || MAIN_ADMIN_EMAIL,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.mediaUrl && params.mediaUrl.trim()) {
    payload.mediaUrl = params.mediaUrl.trim().slice(0, 1500);
  }
  if (params.mediaStoragePath && params.mediaStoragePath.trim()) {
    payload.mediaStoragePath = params.mediaStoragePath.trim().slice(0, 500);
  }
  if (params.destinationType === 'website' && params.targetWebsiteUrl) {
    payload.targetWebsiteUrl = params.targetWebsiteUrl.trim().slice(0, 500);
  }
  if (params.previewDataUrl && params.previewDataUrl.length <= 440000) {
    payload.previewDataUrl = params.previewDataUrl;
  }

  try {
    await setDoc(doc(db, 'openingAds', adId), payload);
    return mapDocToOpeningAd(adId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `openingAds/${adId}`);
  }
}

export async function toggleOpeningAdActiveByAdmin(
  adminUser: User,
  ad: OpeningAdRecord
): Promise<void> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can toggle App Opening media state.');
  }
  const path = `openingAds/${ad.adId}`;
  try {
    await updateDoc(doc(db, 'openingAds', ad.adId), {
      isActive: ad.isActive === false,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToUserOpeningAds(
  uid: string,
  onAds: (ads: OpeningAdRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'openingAds';
  const q = query(collection(db, path), where('ownerUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onAds(
        snap.docs
          .map((d) => mapDocToOpeningAd(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToApprovedOpeningAds(
  onAds: (ads: OpeningAdRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'openingAds';
  const q = query(collection(db, path), where('status', '==', 'APPROVED'), limit(24));
  return onSnapshot(
    q,
    (snap) => {
      onAds(
        snap.docs
          .map((d) => mapDocToOpeningAd(d.id, d.data() as Record<string, unknown>))
          .filter((ad) => ad.isActive !== false)
          .sort((a, b) => (a.slotNumber || 9) - (b.slotNumber || 9) || b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllOpeningAdsForAdmin(
  adminUser: User | null | undefined,
  onAds: (ads: OpeningAdRecord[]) => void,
  onError?: (err: Error) => void,
  allowCountryAdmin = false
): Unsubscribe {
  if (!isMainAdminUser(adminUser) && !allowCountryAdmin) {
    onAds([]);
    return () => {};
  }
  const path = 'openingAds';
  const q = query(collection(db, path), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onAds(
        snap.docs
          .map((d) => mapDocToOpeningAd(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function reviewOpeningAdByAdmin(params: {
  adminUser: User;
  ad: OpeningAdRecord;
  decision: 'APPROVED' | 'REJECTED';
  slotNumber?: number;
  adminNote?: string;
  allowCountryAdmin?: boolean;
}): Promise<void> {
  if (!isMainAdminUser(params.adminUser) && !params.allowCountryAdmin) {
    throw new Error('Only authorized MEEi Admin can review App Opening Ads.');
  }
  const path = `openingAds/${params.ad.adId}`;
  const note = (params.adminNote || '').trim().slice(0, 240);
  const nowMs = Math.trunc(Date.now());
  const cleanSlot =
    params.decision === 'APPROVED'
      ? Math.max(1, Math.min(4, Math.trunc(params.slotNumber || params.ad.slotNumber || 1)))
      : 0;

  try {
    await updateDoc(doc(db, 'openingAds', params.ad.adId), {
      status: params.decision,
      slotNumber: cleanSlot,
      adminNote:
        note ||
        (params.decision === 'APPROVED'
          ? `Approved into Opening Ad Slot #${cleanSlot}`
          : 'Rejected by Admin'),
      reviewedByEmail: params.adminUser.email || ADMIN_EMAIL,
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  try {
    await createSystemNotification({
      recipientUid: params.ad.ownerUid,
      category: 'opening_ad',
      title: params.decision === 'APPROVED' ? `Opening Ad Approved (Slot #${cleanSlot})` : 'Opening Ad Rejected',
      body:
        params.decision === 'APPROVED'
          ? `Your App Opening Ad "${params.ad.title}" is now rotating in Slot #${cleanSlot} across ${params.ad.countries.join(', ')}.`
          : `Your App Opening Ad "${params.ad.title}" was declined.${note ? ` Note: ${note}` : ''}`,
    });
  } catch {
    // Non-blocking
  }
}

export async function deleteOpeningAdByAdmin(
  adminUser: User,
  adId: string,
  mediaStoragePath?: string
): Promise<void> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can delete App Opening Ads.');
  }
  if (mediaStoragePath) {
    try {
      await deleteObject(storageRef(storage, mediaStoragePath));
    } catch {
      // Ignore missing storage asset
    }
  }
  try {
    await deleteDoc(doc(db, 'openingAds', adId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `openingAds/${adId}`);
  }
}

// ---------- BIG-SCREEN & SMALL VIRTUAL GIFT MANAGER, WALLET & ATOMIC GIFT TRANSACTIONS ----------
function mapDocToVirtualGift(id: string, data: Record<string, unknown>): VirtualGiftRecord {
  const rawCat = String(data.category || 'Big Screen') as VirtualGiftCategory;
  const category: VirtualGiftCategory = ['Big Screen', 'Luxury', 'SVIP', 'Event'].includes(rawCat)
    ? rawCat
    : 'Big Screen';
  const rawAnim = String(data.animationType || 'none') as VirtualGiftAnimationType;
  const animationType: VirtualGiftAnimationType = ['lottie', 'mp4', 'webp', 'gif', 'none'].includes(
    rawAnim
  )
    ? rawAnim
    : 'none';
  const giftSize: VirtualGiftSize =
    data.giftSize === 'small'
      ? 'small'
      : data.giftSize === 'big'
      ? 'big'
      : category === 'Big Screen'
      ? 'big'
      : Number(data.diamondPrice ?? 100) < 300
      ? 'small'
      : 'big';

  return {
    giftId: String(data.giftId || id),
    name: String(data.name || 'Royal Gift'),
    category,
    giftSize,
    diamondPrice: Math.max(0, Math.round(Number(data.diamondPrice ?? 100))),
    beansReward: Math.max(0, Math.round(Number(data.beansReward ?? 50))),
    thumbnailUrl: String(data.thumbnailUrl || ''),
    thumbnailPath: typeof data.thumbnailPath === 'string' ? data.thumbnailPath : undefined,
    animationUrl: typeof data.animationUrl === 'string' ? data.animationUrl : undefined,
    animationPath: typeof data.animationPath === 'string' ? data.animationPath : undefined,
    animationType,
    durationSeconds: Math.max(2, Math.min(20, Math.round(Number(data.durationSeconds ?? 5)))),
    isActive: data.isActive !== false,
    sortOrder: Math.max(0, Math.round(Number(data.sortOrder ?? 100))),
    createdByEmail: String(data.createdByEmail || MAIN_ADMIN_EMAIL),
    createdAtMs: Math.trunc(Number(data.createdAtMs || Date.now())),
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function uploadVirtualGiftAsset(params: {
  adminUser: User;
  giftId: string;
  slot: 'thumbnail' | 'animation';
  file: File;
}): Promise<{ downloadUrl: string; storagePath: string }> {
  const { adminUser, giftId, slot, file } = params;
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only verified Main Admin can upload virtual gift assets.');
  }
  const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const storagePath = `virtual_gifts/${giftId}/${slot}_${Date.now()}_${cleanFileName}`;
  const fileRef = storageRef(storage, storagePath);
  const lower = cleanFileName.toLowerCase();
  const contentType =
    file.type ||
    (lower.endsWith('.json')
      ? 'application/json'
      : lower.endsWith('.mp4')
      ? 'video/mp4'
      : lower.endsWith('.webm')
      ? 'video/webm'
      : lower.endsWith('.mov')
      ? 'video/quicktime'
      : lower.endsWith('.gif')
      ? 'image/gif'
      : lower.endsWith('.webp')
      ? 'image/webp'
      : lower.endsWith('.svg')
      ? 'image/svg+xml'
      : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
      ? 'image/jpeg'
      : 'image/png');
  await uploadBytes(fileRef, file, { contentType });
  const downloadUrl = await getDownloadURL(fileRef);
  return { downloadUrl, storagePath };
}

export function subscribeToVirtualGifts(
  options: { activeOnly?: boolean },
  onGifts: (gifts: VirtualGiftRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'virtual_gifts';
  const q = query(collection(db, path), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs
        .map((d) => mapDocToVirtualGift(d.id, d.data() as Record<string, unknown>))
        .filter((g) => (options.activeOnly ? g.isActive : true))
        .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAtMs - a.updatedAtMs);
      onGifts(mapped);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveVirtualGiftByAdmin(
  adminUser: User,
  input: {
    giftId?: string;
    name: string;
    category: VirtualGiftCategory;
    giftSize?: VirtualGiftSize;
    diamondPrice: number;
    beansReward: number;
    thumbnailUrl: string;
    thumbnailPath?: string;
    animationUrl?: string;
    animationPath?: string;
    animationType: VirtualGiftAnimationType;
    durationSeconds: number;
    isActive: boolean;
    sortOrder: number;
    createdAtMs?: number;
  }
): Promise<VirtualGiftRecord> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only verified Main Admin can create or edit virtual gifts.');
  }
  const giftId = (
    input.giftId || `vgift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  ).replace(/[^a-zA-Z0-9_-]/g, '_');
  const path = `virtual_gifts/${giftId}`;
  const nowMs = Math.trunc(Date.now());
  const cleanPrice = Math.max(0, Math.min(1000000, Math.round(Number(input.diamondPrice) || 0)));
  const cleanBeans = Math.max(0, Math.min(2000000, Math.round(Number(input.beansReward) || 0)));
  const cleanDuration = Math.max(2, Math.min(20, Math.round(Number(input.durationSeconds) || 5)));
  const cleanSortOrder = Math.max(0, Math.min(9999, Math.round(Number(input.sortOrder) || 10)));
  const cleanSize: VirtualGiftSize = input.giftSize === 'small' ? 'small' : 'big';

  const payload: Record<string, unknown> = {
    giftId,
    name: (input.name.trim() || 'Royal Gift').slice(0, 80),
    category: input.category,
    giftSize: cleanSize,
    diamondPrice: cleanPrice,
    beansReward: cleanBeans,
    thumbnailUrl: input.thumbnailUrl.trim().slice(0, 1500),
    animationType: input.animationType,
    durationSeconds: cleanDuration,
    isActive: Boolean(input.isActive),
    sortOrder: cleanSortOrder,
    createdByEmail: adminUser.email || MAIN_ADMIN_EMAIL,
    createdAtMs: Math.trunc(Number(input.createdAtMs || nowMs)),
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.thumbnailPath?.trim()) {
    payload.thumbnailPath = input.thumbnailPath.trim().slice(0, 500);
  }
  if (input.animationUrl?.trim()) {
    payload.animationUrl = input.animationUrl.trim().slice(0, 1500);
  }
  if (input.animationPath?.trim()) {
    payload.animationPath = input.animationPath.trim().slice(0, 500);
  }

  try {
    const existingSnap = await getDocFromServer(doc(db, 'virtual_gifts', giftId)).catch(() => null);
    if (existingSnap && existingSnap.exists()) {
      const prevData = existingSnap.data();
      if (prevData?.createdAt) {
        payload.createdAt = prevData.createdAt;
      }
      if (typeof prevData?.createdAtMs === 'number') {
        payload.createdAtMs = prevData.createdAtMs;
      }
    }
    await setDoc(doc(db, 'virtual_gifts', giftId), payload);
    return mapDocToVirtualGift(giftId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleVirtualGiftActiveByAdmin(
  adminUser: User,
  gift: VirtualGiftRecord
): Promise<void> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only verified Main Admin can toggle virtual gift visibility.');
  }
  const path = `virtual_gifts/${gift.giftId}`;
  try {
    await updateDoc(doc(db, 'virtual_gifts', gift.giftId), {
      isActive: !gift.isActive,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVirtualGiftByAdmin(
  adminUser: User,
  gift: VirtualGiftRecord
): Promise<void> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only verified Main Admin can permanently delete virtual gifts.');
  }
  const deleteStorageIfPresent = async (storagePath?: string) => {
    if (!storagePath) return;
    try {
      await deleteObject(storageRef(storage, storagePath));
    } catch {
      // Ignore if file already removed or external asset URL
    }
  };
  await Promise.all([
    deleteStorageIfPresent(gift.thumbnailPath),
    deleteStorageIfPresent(gift.animationPath),
  ]);
  const path = `virtual_gifts/${gift.giftId}`;
  try {
    await deleteDoc(doc(db, 'virtual_gifts', gift.giftId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToUserWallet(
  uid: string,
  onWallet: (wallet: UserWalletRecord) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `wallets/${uid}`;
  return onSnapshot(
    doc(db, 'wallets', uid),
    (snap) => {
      if (!snap.exists()) {
        onWallet({
          uid,
          diamondBalance: 2500,
          beansBalance: 0,
          updatedAtMs: Date.now(),
        });
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onWallet({
        uid,
        diamondBalance: Math.max(0, Math.round(Number(d.diamondBalance ?? 0))),
        beansBalance: Math.max(0, Math.round(Number(d.beansBalance ?? 0))),
        updatedAtMs: Math.trunc(Number(d.updatedAtMs || Date.now())),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function creditWalletDiamonds(uid: string, diamondsDelta: number): Promise<UserWalletRecord> {
  const path = `wallets/${uid}`;
  const cleanDelta = Math.max(0, Math.round(Number(diamondsDelta) || 0));
  const nowMs = Math.trunc(Date.now());
  try {
    return await runTransaction(db, async (tx) => {
      const wRef = doc(db, 'wallets', uid);
      const snap = await tx.get(wRef);
      const prevDiamonds = snap.exists() ? Math.max(0, Math.round(Number(snap.data().diamondBalance ?? 0))) : 2500;
      const prevBeans = snap.exists() ? Math.max(0, Math.round(Number(snap.data().beansBalance ?? 0))) : 0;
      const nextDiamonds = prevDiamonds + cleanDelta;
      tx.set(wRef, {
        uid,
        diamondBalance: nextDiamonds,
        beansBalance: prevBeans,
        updatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });
      return {
        uid,
        diamondBalance: nextDiamonds,
        beansBalance: prevBeans,
        updatedAtMs: nowMs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendVirtualGiftTransaction(params: {
  senderUid: string;
  senderName: string;
  hostUid: string;
  hostName: string;
  gift: VirtualGiftRecord;
  qty: number;
  roomId: string;
  roomType: 'live_house' | 'creator_studio';
}): Promise<{ tx: GiftTransactionRecord; event: RoomGiftEventRecord }> {
  const { senderUid, senderName, hostUid, hostName, gift, qty, roomId, roomType } = params;
  const cleanQty = Math.max(1, Math.min(999, Math.round(Number(qty) || 1)));
  const cleanRoomId = (roomId || 'global_live_house').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const safeHostUid = (hostUid || 'host_stage_default').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const txId = `gtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const eventId = `gevt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowMs = Math.trunc(Date.now());

  try {
    return await runTransaction(db, async (tx) => {
      const giftRef = doc(db, 'virtual_gifts', gift.giftId);
      const giftSnap = await tx.get(giftRef);
      const liveGift = giftSnap.exists()
        ? mapDocToVirtualGift(gift.giftId, giftSnap.data() as Record<string, unknown>)
        : gift;
      if (!liveGift.isActive) {
        throw new Error('This gift is currently disabled by Main Admin.');
      }

      const diamondsSpent = liveGift.diamondPrice * cleanQty;
      const beansEarned = liveGift.beansReward * cleanQty;

      const senderWalletRef = doc(db, 'wallets', senderUid);
      const senderWalletSnap = await tx.get(senderWalletRef);
      const senderDiamonds = senderWalletSnap.exists()
        ? Math.max(0, Math.round(Number(senderWalletSnap.data().diamondBalance ?? 0)))
        : 2500;
      const senderBeans = senderWalletSnap.exists()
        ? Math.max(0, Math.round(Number(senderWalletSnap.data().beansBalance ?? 0)))
        : 0;

      if (senderDiamonds < diamondsSpent) {
        throw new Error(
          `Insufficient Diamonds. Need ${diamondsSpent.toLocaleString()} 💎, balance is ${senderDiamonds.toLocaleString()} 💎.`
        );
      }

      const sameOwner = safeHostUid === senderUid;
      let hostDiamonds = senderDiamonds - diamondsSpent;
      let hostBeans = senderBeans;
      const hostWalletRef = doc(db, 'wallets', safeHostUid);
      if (!sameOwner) {
        const hostSnap = await tx.get(hostWalletRef);
        hostDiamonds = hostSnap.exists()
          ? Math.max(0, Math.round(Number(hostSnap.data().diamondBalance ?? 0)))
          : 2500;
        hostBeans = hostSnap.exists()
          ? Math.max(0, Math.round(Number(hostSnap.data().beansBalance ?? 0)))
          : 0;
      }

      if (sameOwner) {
        tx.set(senderWalletRef, {
          uid: senderUid,
          diamondBalance: senderDiamonds - diamondsSpent,
          beansBalance: senderBeans + beansEarned,
          updatedAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(senderWalletRef, {
          uid: senderUid,
          diamondBalance: senderDiamonds - diamondsSpent,
          beansBalance: senderBeans,
          updatedAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
        tx.set(hostWalletRef, {
          uid: safeHostUid,
          diamondBalance: hostDiamonds,
          beansBalance: hostBeans + beansEarned,
          updatedAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
      }

      const txRecord: GiftTransactionRecord = {
        txId,
        senderUid,
        senderName: (senderName || 'MEEi Member').slice(0, 80),
        hostUid: safeHostUid,
        hostName: (hostName || 'Live Host').slice(0, 80),
        giftId: liveGift.giftId,
        giftName: liveGift.name,
        giftSize: liveGift.giftSize || 'big',
        thumbnailUrl: liveGift.thumbnailUrl,
        animationUrl: liveGift.animationUrl,
        animationType: liveGift.animationType,
        durationSeconds: liveGift.durationSeconds,
        diamondPrice: liveGift.diamondPrice,
        diamondsSpent,
        beansReward: liveGift.beansReward,
        beansEarned,
        qty: cleanQty,
        roomId: cleanRoomId,
        roomType,
        createdAtMs: nowMs,
      };

      const eventRecord: RoomGiftEventRecord = {
        eventId,
        roomId: cleanRoomId,
        roomType,
        senderUid,
        senderName: txRecord.senderName,
        hostUid: safeHostUid,
        hostName: txRecord.hostName,
        giftId: liveGift.giftId,
        giftName: liveGift.name,
        giftSize: liveGift.giftSize || 'big',
        thumbnailUrl: liveGift.thumbnailUrl,
        animationUrl: liveGift.animationUrl,
        animationType: liveGift.animationType,
        durationSeconds: liveGift.durationSeconds,
        qty: cleanQty,
        diamondsSpent,
        beansEarned,
        createdAtMs: nowMs,
      };

      tx.set(doc(db, 'gift_transactions', txId), {
        ...txRecord,
        createdAt: serverTimestamp(),
      });
      tx.set(doc(db, 'roomGiftEvents', eventId), {
        ...eventRecord,
        createdAt: serverTimestamp(),
      });

      return { tx: txRecord, event: eventRecord };
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Insufficient Diamonds')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `gift_transactions/${txId}`);
  }
}

export function subscribeToRoomGiftEvents(
  roomId: string,
  onEvents: (events: RoomGiftEventRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanRoomId = (roomId || 'global_live_house').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = 'roomGiftEvents';
  let innerUnsub: Unsubscribe | null = null;
  let disposed = false;

  const attachListener = () => {
    if (disposed || innerUnsub) return;
    const q = query(collection(db, path), where('roomId', '==', cleanRoomId), limit(30));
    innerUnsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              eventId: String(data.eventId || d.id),
              roomId: String(data.roomId || cleanRoomId),
              roomType: data.roomType === 'creator_studio' ? 'creator_studio' : 'live_house',
              senderUid: String(data.senderUid || ''),
              senderName: String(data.senderName || 'MEEi Member'),
              hostUid: String(data.hostUid || ''),
              hostName: String(data.hostName || 'Host'),
              giftId: String(data.giftId || ''),
              giftName: String(data.giftName || 'Gift'),
              giftSize: data.giftSize === 'small' ? 'small' : 'big',
              thumbnailUrl: String(data.thumbnailUrl || ''),
              animationUrl: typeof data.animationUrl === 'string' ? data.animationUrl : undefined,
              animationType: (['lottie', 'mp4', 'webp', 'gif', 'none'].includes(String(data.animationType))
                ? String(data.animationType)
                : 'none') as VirtualGiftAnimationType,
              durationSeconds: Math.max(2, Math.min(20, Math.round(Number(data.durationSeconds ?? 5)))),
              qty: Math.max(1, Math.round(Number(data.qty ?? 1))),
              diamondsSpent: Math.max(0, Math.round(Number(data.diamondsSpent ?? 0))),
              beansEarned: Math.max(0, Math.round(Number(data.beansEarned ?? 0))),
              createdAtMs: Math.trunc(Number(data.createdAtMs || Date.now())),
            } satisfies RoomGiftEventRecord;
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs);
        onEvents(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  };

  const authUnsub = onAuthStateChanged(auth, (currentUser) => {
    if (disposed) return;
    if (currentUser) {
      attachListener();
    } else {
      innerUnsub?.();
      innerUnsub = null;
      onEvents([]);
    }
  });

  return () => {
    disposed = true;
    authUnsub();
    innerUnsub?.();
    innerUnsub = null;
  };
}

// ---------- SVIP PANEL & ADMIN APPROVAL / REFUND QUEUE ----------
export type SvipActionKind = 'APPLY_PRIVILEGE' | 'ID_BAN' | 'ID_UNBAN';
export type SvipActionStatus = 'PENDING_ADMIN' | 'APPROVED' | 'REJECTED_REFUNDED';

export interface SvipActionRequestRecord {
  reqId: string;
  requesterUid: string;
  requesterName: string;
  requesterPublicId: string;
  targetUserId: string;
  actionId: string;
  actionTitle: string;
  kind: SvipActionKind;
  pointsSpent: number;
  countryCode: string;
  reason: string;
  status: SvipActionStatus;
  adminNote?: string;
  reviewedByEmail?: string;
  updatedAtMs: number;
}

function mapDocToSvipAction(id: string, data: Record<string, unknown>): SvipActionRequestRecord {
  const k = String(data.kind || 'APPLY_PRIVILEGE');
  const kind: SvipActionKind = k === 'ID_BAN' || k === 'ID_UNBAN' ? k : 'APPLY_PRIVILEGE';
  const s = String(data.status || 'PENDING_ADMIN');
  const status: SvipActionStatus =
    s === 'APPROVED' || s === 'REJECTED_REFUNDED' ? s : 'PENDING_ADMIN';
  return {
    reqId: String(data.reqId || id),
    requesterUid: String(data.requesterUid || ''),
    requesterName: String(data.requesterName || 'SVIP Member'),
    requesterPublicId: String(data.requesterPublicId || 'MEEI-SVIP'),
    targetUserId: String(data.targetUserId || ''),
    actionId: String(data.actionId || ''),
    actionTitle: String(data.actionTitle || ''),
    kind,
    pointsSpent: Math.max(0, Math.trunc(Number(data.pointsSpent || 0))),
    countryCode: String(data.countryCode || 'IN'),
    reason: String(data.reason || 'Submitted from SVIP Panel'),
    status,
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    reviewedByEmail: typeof data.reviewedByEmail === 'string' ? data.reviewedByEmail : undefined,
    updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
  };
}

export async function updateVipPerksSvipState(params: {
  uid: string;
  svipPoints?: number;
  svipTier?: number;
  mysteryAlias?: string;
  activePrivileges?: string[];
}): Promise<VipMemberPerksRecord> {
  const path = `vipPerks/${params.uid}`;
  const ref = doc(db, 'vipPerks', params.uid);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const base = snap.exists()
        ? mapDocToVipPerks(params.uid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.uid);

      const next: VipMemberPerksRecord = {
        ...base,
        svipPoints:
          params.svipPoints !== undefined
            ? Math.max(0, Math.min(10000000, Math.trunc(params.svipPoints)))
            : base.svipPoints,
        svipTier:
          params.svipTier !== undefined
            ? Math.max(1, Math.min(7, Math.trunc(params.svipTier)))
            : base.svipTier,
        mysteryAlias:
          params.mysteryAlias !== undefined
            ? params.mysteryAlias.trim().slice(0, 60) || 'Shadow Sovereign #07'
            : base.mysteryAlias,
        activePrivileges:
          params.activePrivileges !== undefined
            ? params.activePrivileges.slice(0, 16)
            : base.activePrivileges,
      };

      if (snap.exists()) {
        tx.update(ref, {
          svipPoints: next.svipPoints,
          svipTier: next.svipTier,
          mysteryAlias: next.mysteryAlias,
          activePrivileges: next.activePrivileges,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(ref, {
          ...next,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return next;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitSvipActionRequest(params: {
  requesterUid: string;
  requesterName: string;
  requesterPublicId: string;
  targetUserId: string;
  actionId: string;
  actionTitle: string;
  kind: SvipActionKind;
  pointsSpent: number;
  countryCode: string;
  reason: string;
}): Promise<SvipActionRequestRecord> {
  const reqId = `svreq_${params.requesterUid.slice(0, 8)}_${Date.now()}`;
  const path = `svipActionRequests/${reqId}`;
  const nowMs = Math.trunc(Date.now());
  const payload = {
    reqId,
    requesterUid: params.requesterUid,
    requesterName: (params.requesterName.trim() || 'SVIP Member').slice(0, 80),
    requesterPublicId: (params.requesterPublicId.trim() || 'MEEI-SVIP').slice(0, 40),
    targetUserId: params.targetUserId.trim().slice(0, 40),
    actionId: params.actionId.trim().slice(0, 48),
    actionTitle: params.actionTitle.trim().slice(0, 100),
    kind: params.kind,
    pointsSpent: Math.max(0, Math.trunc(params.pointsSpent)),
    countryCode: (params.countryCode.trim().toUpperCase() || 'GLOBAL').slice(0, 12),
    reason: (params.reason.trim() || 'Submitted from SVIP Panel').slice(0, 240),
    status: 'PENDING_ADMIN',
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    // Deduct points atomically in vipPerks if available, then store request
    const perksRef = doc(db, 'vipPerks', params.requesterUid);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(perksRef);
      const base = snap.exists()
        ? mapDocToVipPerks(params.requesterUid, snap.data() as Record<string, unknown>)
        : createDefaultVipPerks(params.requesterUid);
      const currentPts = base.svipPoints ?? 124500;
      if (currentPts < payload.pointsSpent) {
        throw new Error(`Insufficient SVIP Points (Need ${payload.pointsSpent.toLocaleString()} PTS)`);
      }
      const nextPts = currentPts - payload.pointsSpent;
      if (snap.exists()) {
        tx.update(perksRef, {
          svipPoints: nextPts,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(perksRef, {
          ...base,
          svipPoints: nextPts,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      tx.set(doc(db, 'svipActionRequests', reqId), payload);
    });
    return mapDocToSvipAction(reqId, payload);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient SVIP Points')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserSvipRequests(
  uid: string,
  onReqs: (reqs: SvipActionRequestRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'svipActionRequests';
  const q = query(collection(db, path), where('requesterUid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onReqs(
        snap.docs
          .map((d) => mapDocToSvipAction(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllSvipRequestsForAdmin(
  adminUser: User | null | undefined,
  onReqs: (reqs: SvipActionRequestRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isMeeiAdminUser(adminUser)) {
    onReqs([]);
    return () => {};
  }
  const path = 'svipActionRequests';
  const q = query(collection(db, path), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onReqs(
        snap.docs
          .map((d) => mapDocToSvipAction(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function reviewSvipActionRequestByAdmin(params: {
  adminUser: User;
  req: SvipActionRequestRecord;
  decision: 'APPROVED' | 'REJECTED_REFUNDED';
  adminNote?: string;
}): Promise<void> {
  if (!isMeeiAdminUser(params.adminUser)) {
    throw new Error('Only verified MEEi SA Admin can approve or reject SVIP requests.');
  }
  const path = `svipActionRequests/${params.req.reqId}`;
  const nowMs = Math.trunc(Date.now());
  const note = (params.adminNote || '').trim().slice(0, 240);

  try {
    await runTransaction(db, async (tx) => {
      const reqRef = doc(db, 'svipActionRequests', params.req.reqId);
      const perksRef = doc(db, 'vipPerks', params.req.requesterUid);
      const perksSnap = await tx.get(perksRef);

      tx.update(reqRef, {
        status: params.decision,
        adminNote:
          note ||
          (params.decision === 'APPROVED'
            ? 'Approved by MEEi SA Admin'
            : 'Rejected & SVIP points refunded'),
        reviewedByEmail: params.adminUser.email || ADMIN_EMAIL,
        updatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });

      if (params.decision === 'REJECTED_REFUNDED' && perksSnap.exists()) {
        const current = mapDocToVipPerks(
          params.req.requesterUid,
          perksSnap.data() as Record<string, unknown>
        );
        tx.update(perksRef, {
          svipPoints: Math.min(10000000, (current.svipPoints ?? 0) + params.req.pointsSpent),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  try {
    await createSystemNotification({
      recipientUid: params.req.requesterUid,
      category: 'svip_action',
      title:
        params.decision === 'APPROVED'
          ? 'SVIP Request Approved'
          : 'SVIP Request Rejected · Points Refunded',
      body:
        params.decision === 'APPROVED'
          ? `Your SVIP action "${params.req.actionTitle}" for ID ${params.req.targetUserId} was approved.`
          : `Your SVIP action "${params.req.actionTitle}" was declined & ${params.req.pointsSpent.toLocaleString()} PTS refunded.`,
    });
  } catch {
    // Non-blocking
  }
}

// ---------- SA GLOBAL CONTROLS (DUAL MARQUEES, PRICING, COUNTRY POWER, ROLES, SVIP GRANTS, COUNTRY MESSAGING) ----------

export interface SaMarqueeConfig {
  text: string;
  scopeCountry: string;
  active: boolean;
  updatedAtMs: number;
}

export const DEFAULT_LIVE_HOUSE_MARQUEE: SaMarqueeConfig = {
  text: 'MEEi Live House · Global Star Gala & Royal Gift Rain Happening Now!',
  scopeCountry: 'GLOBAL',
  active: true,
  updatedAtMs: 0,
};

export const DEFAULT_STREAM_POPUP_MARQUEE: SaMarqueeConfig = {
  text: 'Creator Live Broadcast · Send Gifts & Join PK Arena!',
  scopeCountry: 'GLOBAL',
  active: true,
  updatedAtMs: 0,
};

export const DEFAULT_SA_MARQUEE = DEFAULT_LIVE_HOUSE_MARQUEE;

export function subscribeToLiveHouseMarquee(
  onMarquee: (m: SaMarqueeConfig) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saControl/liveHouseMarquee';
  return onSnapshot(
    doc(db, 'saControl', 'liveHouseMarquee'),
    (snap) => {
      if (!snap.exists()) {
        onMarquee(DEFAULT_LIVE_HOUSE_MARQUEE);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onMarquee({
        text: String(d.text || DEFAULT_LIVE_HOUSE_MARQUEE.text),
        scopeCountry: String(d.scopeCountry || 'GLOBAL'),
        active: d.active !== false,
        updatedAtMs: Number(d.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveLiveHouseMarqueeByAdmin(
  adminUser: User,
  input: { text: string; scopeCountry: string; active: boolean }
): Promise<void> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can update the Live House Marquee.');
  }
  const path = 'saControl/liveHouseMarquee';
  try {
    await setDoc(doc(db, 'saControl', 'liveHouseMarquee'), {
      docId: 'liveHouseMarquee',
      kind: 'liveHouseMarquee',
      text: (input.text.trim() || DEFAULT_LIVE_HOUSE_MARQUEE.text).slice(0, 240),
      scopeCountry: (input.scopeCountry.trim().toUpperCase() || 'GLOBAL').slice(0, 12),
      active: Boolean(input.active),
      updatedByEmail: adminUser.email || ADMIN_EMAIL,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToStreamPopupMarquee(
  onMarquee: (m: SaMarqueeConfig) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saControl/streamPopupMarquee';
  return onSnapshot(
    doc(db, 'saControl', 'streamPopupMarquee'),
    (snap) => {
      if (!snap.exists()) {
        onMarquee(DEFAULT_STREAM_POPUP_MARQUEE);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onMarquee({
        text: String(d.text || DEFAULT_STREAM_POPUP_MARQUEE.text),
        scopeCountry: String(d.scopeCountry || 'GLOBAL'),
        active: d.active !== false,
        updatedAtMs: Number(d.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveStreamPopupMarqueeByAdmin(
  adminUser: User,
  input: { text: string; scopeCountry: string; active: boolean }
): Promise<void> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can update the Stream Pop-up Marquee.');
  }
  const path = 'saControl/streamPopupMarquee';
  try {
    await setDoc(doc(db, 'saControl', 'streamPopupMarquee'), {
      docId: 'streamPopupMarquee',
      kind: 'streamPopupMarquee',
      text: (input.text.trim() || DEFAULT_STREAM_POPUP_MARQUEE.text).slice(0, 240),
      scopeCountry: (input.scopeCountry.trim().toUpperCase() || 'GLOBAL').slice(0, 12),
      active: Boolean(input.active),
      updatedByEmail: adminUser.email || ADMIN_EMAIL,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Backwards alias for liveHouseMarquee
export const subscribeToSaMarquee = subscribeToLiveHouseMarquee;
export const saveSaMarqueeByAdmin = saveLiveHouseMarqueeByAdmin;

export interface SaPricingConfig {
  campaignCostPer1kReachInr: number;
  openingAdBaseDailyInr: number;
  updatedByEmail: string;
  updatedAtMs: number;
}

export const DEFAULT_SA_PRICING: SaPricingConfig = {
  campaignCostPer1kReachInr: 45,
  openingAdBaseDailyInr: 799,
  updatedByEmail: MAIN_ADMIN_EMAIL,
  updatedAtMs: 0,
};

export function subscribeToSaPricing(
  onPricing: (p: SaPricingConfig) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saControl/pricing';
  return onSnapshot(
    doc(db, 'saControl', 'pricing'),
    (snap) => {
      if (!snap.exists()) {
        onPricing(DEFAULT_SA_PRICING);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onPricing({
        campaignCostPer1kReachInr: Math.max(
          1,
          Number(d.campaignCostPer1kReachInr || DEFAULT_SA_PRICING.campaignCostPer1kReachInr)
        ),
        openingAdBaseDailyInr: Math.max(
          10,
          Number(d.openingAdBaseDailyInr || DEFAULT_SA_PRICING.openingAdBaseDailyInr)
        ),
        updatedByEmail: String(d.updatedByEmail || MAIN_ADMIN_EMAIL),
        updatedAtMs: Number(d.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveSaPricingByAdmin(
  adminUser: User,
  input: { campaignCostPer1kReachInr: number; openingAdBaseDailyInr: number }
): Promise<void> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can update Campaign Ad & Opening Ad pricing.');
  }
  const cRate = Math.max(1, Math.min(50000, Math.round(Number(input.campaignCostPer1kReachInr) || 45)));
  const oRate = Math.max(10, Math.min(500000, Math.round(Number(input.openingAdBaseDailyInr) || 799)));
  const path = 'saControl/pricing';
  try {
    await setDoc(doc(db, 'saControl', 'pricing'), {
      docId: 'pricing',
      kind: 'pricing',
      campaignCostPer1kReachInr: cRate,
      openingAdBaseDailyInr: oRate,
      updatedByEmail: adminUser.email || MAIN_ADMIN_EMAIL,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToCountryPower(
  onDisabled: (disabledCountries: string[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saControl/countryPower';
  return onSnapshot(
    doc(db, 'saControl', 'countryPower'),
    (snap) => {
      if (!snap.exists()) {
        onDisabled([]);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onDisabled(Array.isArray(d.disabledCountries) ? d.disabledCountries.map(String) : []);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function toggleCountryPowerByAdmin(
  adminUser: User,
  countryCode: string,
  enable: boolean
): Promise<string[]> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can toggle Country Admin Power.');
  }
  const code = countryCode.trim().toUpperCase().slice(0, 12);
  const path = 'saControl/countryPower';
  const ref = doc(db, 'saControl', 'countryPower');
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const existingList =
        snap.exists() && Array.isArray(snap.data().disabledCountries)
          ? (snap.data().disabledCountries as unknown[]).map(String)
          : [];
      const nextDisabled = enable
        ? existingList.filter((c) => c !== code)
        : Array.from(new Set([...existingList, code])).slice(0, 198);

      tx.set(ref, {
        docId: 'countryPower',
        kind: 'countryPower',
        disabledCountries: nextDisabled,
        updatedByEmail: adminUser.email || ADMIN_EMAIL,
        updatedAtMs: Math.trunc(Date.now()),
        updatedAt: serverTimestamp(),
      });
      return nextDisabled;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type SaRoleType = 'COUNTRY_ADMIN' | 'SALARY_ADMIN' | 'BAN_MODERATOR' | 'BANNER_REVIEWER';

export interface SaRoleAssignmentRecord {
  roleId: string;
  userId: string;
  role: SaRoleType;
  country: string;
  active: boolean;
  assignedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToSaRoles(
  onRoles: (roles: SaRoleAssignmentRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saRoles';
  return onSnapshot(
    query(collection(db, path), limit(60)),
    (snap) => {
      onRoles(
        snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              roleId: String(data.roleId || d.id),
              userId: String(data.userId || ''),
              role: (data.role as SaRoleType) || 'COUNTRY_ADMIN',
              country: String(data.country || 'IN'),
              active: data.active !== false,
              assignedByEmail: String(data.assignedByEmail || ADMIN_EMAIL),
              updatedAtMs: Number(data.updatedAtMs || Date.now()),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function assignSaRoleByAdmin(
  adminUser: User,
  input: { userId: string; role: SaRoleType; country: string }
): Promise<SaRoleAssignmentRecord> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can assign Country Admins or operator roles.');
  }
  const cleanUser = input.userId.trim().slice(0, 40);
  if (!cleanUser) throw new Error('Enter a MEEi User ID or Auth UID first.');
  const safeUser = cleanUser.replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanCountry = (input.country.trim().toUpperCase() || 'IN').slice(0, 12);
  if (input.role === 'COUNTRY_ADMIN' && cleanCountry === 'GLOBAL') {
    throw new Error('Country Admins must be scoped to a specific country (not GLOBAL).');
  }
  // Key COUNTRY_ADMIN deterministically so Firestore security rules can verify ca_<uid>
  const roleId =
    input.role === 'COUNTRY_ADMIN'
      ? `ca_${safeUser}`.slice(0, 128)
      : `role_${safeUser}_${Date.now()}`.slice(0, 128);
  const nowMs = Math.trunc(Date.now());
  const payload = {
    roleId,
    userId: cleanUser,
    role: input.role,
    country: cleanCountry,
    active: true,
    assignedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'saRoles', roleId), payload);
    return {
      roleId,
      userId: cleanUser,
      role: input.role,
      country: cleanCountry,
      active: true,
      assignedByEmail: payload.assignedByEmail,
      updatedAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `saRoles/${roleId}`);
  }
}

export async function deleteSaRoleByAdmin(adminUser: User, roleId: string): Promise<void> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can revoke roles.');
  }
  try {
    await deleteDoc(doc(db, 'saRoles', roleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `saRoles/${roleId}`);
  }
}

export interface SaSvipGrantRecord {
  targetId: string;
  countryCode: string;
  enabledPrivilegeIds: string[];
  updatedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToSaSvipGrants(
  onGrants: (grants: SaSvipGrantRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saSvipGrants';
  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      onGrants(
        snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              targetId: String(data.targetId || d.id),
              countryCode: String(data.countryCode || 'IN'),
              enabledPrivilegeIds: Array.isArray(data.enabledPrivilegeIds)
                ? data.enabledPrivilegeIds.map(String)
                : [],
              updatedByEmail: String(data.updatedByEmail || MAIN_ADMIN_EMAIL),
              updatedAtMs: Number(data.updatedAtMs || Date.now()),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveSvipGrantsByAdmin(
  adminUser: User,
  input: {
    targetId: string;
    countryCode: string;
    enabledPrivilegeIds: string[];
  }
): Promise<SaSvipGrantRecord> {
  if (!isMainAdminUser(adminUser)) {
    throw new Error('Only Main Admin can toggle SVIP privileges for users.');
  }
  const safeId = input.targetId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!safeId) throw new Error('Enter a valid User ID or Auth UID.');
  const cleanCountry = (input.countryCode.trim().toUpperCase() || 'IN').slice(0, 12);
  const cleanPrivs = Array.from(new Set(input.enabledPrivilegeIds.map(String))).slice(0, 16);
  const nowMs = Math.trunc(Date.now());
  const payload = {
    targetId: safeId,
    countryCode: cleanCountry,
    enabledPrivilegeIds: cleanPrivs,
    updatedByEmail: adminUser.email || MAIN_ADMIN_EMAIL,
    updatedAtMs: nowMs,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'saSvipGrants', safeId), payload);
    // Also mirror into vipPerks if targetId is an existing UID
    try {
      const perksRef = doc(db, 'vipPerks', safeId);
      const snap = await getDocFromServer(perksRef).catch(() => null);
      if (snap && snap.exists()) {
        await updateDoc(perksRef, {
          activePrivileges: cleanPrivs,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking mirror
    }
    return {
      targetId: safeId,
      countryCode: cleanCountry,
      enabledPrivilegeIds: cleanPrivs,
      updatedByEmail: payload.updatedByEmail,
      updatedAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `saSvipGrants/${safeId}`);
  }
}

export interface CountryAdminMessageRecord {
  msgId: string;
  countryCode: string;
  senderUid: string;
  senderName: string;
  senderRole: 'MAIN_ADMIN' | 'COUNTRY_ADMIN';
  text: string;
  createdAtMs: number;
}

export function subscribeToCountryAdminMessages(
  onMsgs: (msgs: CountryAdminMessageRecord[]) => void,
  onError?: (err: Error) => void,
  countryFilter?: string | null
): Unsubscribe {
  const path = 'countryAdminMessages';
  const q = countryFilter
    ? query(
        collection(db, path),
        where('countryCode', '==', countryFilter.toUpperCase()),
        limit(80)
      )
    : query(collection(db, path), limit(100));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            msgId: String(data.msgId || d.id),
            countryCode: String(data.countryCode || 'IN'),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Admin'),
            senderRole:
              data.senderRole === 'MAIN_ADMIN'
                ? ('MAIN_ADMIN' as const)
                : ('COUNTRY_ADMIN' as const),
            text: String(data.text || ''),
            createdAtMs: Number(data.createdAtMs || Date.now()),
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onMsgs(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function sendCountryAdminMessage(params: {
  senderUser: User;
  countryCode: string;
  senderRole: 'MAIN_ADMIN' | 'COUNTRY_ADMIN';
  text: string;
}): Promise<CountryAdminMessageRecord> {
  const cleanText = params.text.trim().slice(0, 500);
  if (!cleanText) throw new Error('Enter a message first.');
  const cleanCountry = (params.countryCode.trim().toUpperCase() || 'IN').slice(0, 12);
  const msgId = `cam_${cleanCountry}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  const nowMs = Math.trunc(Date.now());
  const payload = {
    msgId,
    countryCode: cleanCountry,
    senderUid: params.senderUser.uid,
    senderName: (params.senderUser.displayName || (params.senderRole === 'MAIN_ADMIN' ? 'Main Admin' : `${cleanCountry} Admin`)).slice(0, 80),
    senderRole: params.senderRole,
    text: cleanText,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'countryAdminMessages', msgId), payload);
    return {
      msgId,
      countryCode: cleanCountry,
      senderUid: payload.senderUid,
      senderName: payload.senderName,
      senderRole: params.senderRole,
      text: cleanText,
      createdAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `countryAdminMessages/${msgId}`);
  }
}

export type SaWalletCreditKind =
  | 'BEANS_SALARY'
  | 'DIAMONDS'
  | 'REFERRAL_COMMISSION'
  | 'SALARY_APPROVAL';

export interface SaWalletCreditRecord {
  creditId: string;
  targetUserId: string;
  creditKind: SaWalletCreditKind;
  amount: number;
  countryCode: string;
  note?: string;
  issuedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToSaWalletCredits(
  onCredits: (credits: SaWalletCreditRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saWalletCredits';
  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      onCredits(
        snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              creditId: String(data.creditId || d.id),
              targetUserId: String(data.targetUserId || ''),
              creditKind: (data.creditKind as SaWalletCreditKind) || 'BEANS_SALARY',
              amount: Number(data.amount || 0),
              countryCode: String(data.countryCode || 'IN'),
              note: typeof data.note === 'string' ? data.note : undefined,
              issuedByEmail: String(data.issuedByEmail || ADMIN_EMAIL),
              updatedAtMs: Number(data.updatedAtMs || Date.now()),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function issueSaWalletCreditByAdmin(
  adminUser: User,
  input: {
    targetUserId: string;
    creditKind: SaWalletCreditKind;
    amount: number;
    countryCode: string;
    note?: string;
  }
): Promise<SaWalletCreditRecord> {
  if (!isMeeiAdminUser(adminUser)) {
    throw new Error('Only verified MEEi SA Admin can issue wallet or salary credits.');
  }
  const cleanUser = input.targetUserId.trim().slice(0, 40);
  const amt = Math.max(1, Math.min(10000000, Math.round(Number(input.amount) || 0)));
  if (!cleanUser || amt <= 0) {
    throw new Error('Enter valid User ID and positive credit amount.');
  }
  const creditId = `crd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  const nowMs = Math.trunc(Date.now());
  const payload: Record<string, unknown> = {
    creditId,
    targetUserId: cleanUser,
    creditKind: input.creditKind,
    amount: amt,
    countryCode: (input.countryCode.trim().toUpperCase() || 'IN').slice(0, 12),
    issuedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
  };
  if (input.note && input.note.trim()) {
    payload.note = input.note.trim().slice(0, 180);
  }
  try {
    await setDoc(doc(db, 'saWalletCredits', creditId), payload);
    return {
      creditId,
      targetUserId: cleanUser,
      creditKind: input.creditKind,
      amount: amt,
      countryCode: String(payload.countryCode),
      note: typeof payload.note === 'string' ? payload.note : undefined,
      issuedByEmail: String(payload.issuedByEmail),
      updatedAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `saWalletCredits/${creditId}`);
  }
}

export type SaBanStatus = 'ACTIVE' | 'A_CLASS_BAN' | 'B_CLASS_BAN' | 'GLOBAL_BAN';

export interface SaModerationRecord {
  targetId: string;
  banStatus: SaBanStatus;
  countryCode: string;
  warningText?: string;
  warningAtMs?: number;
  mutedRoom?: boolean;
  updatedByEmail: string;
  updatedAtMs: number;
}

export function subscribeToSaModerations(
  onMods: (mods: SaModerationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'saModerations';
  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      onMods(
        snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            const rawStatus = String(data.banStatus || 'ACTIVE');
            const banStatus: SaBanStatus =
              rawStatus === 'A_CLASS_BAN' || rawStatus === 'B_CLASS_BAN' || rawStatus === 'GLOBAL_BAN'
                ? rawStatus
                : 'ACTIVE';
            return {
              targetId: String(data.targetId || d.id),
              banStatus,
              countryCode: String(data.countryCode || 'IN'),
              warningText: typeof data.warningText === 'string' ? data.warningText : undefined,
              warningAtMs: typeof data.warningAtMs === 'number' ? data.warningAtMs : undefined,
              mutedRoom: Boolean(data.mutedRoom),
              updatedByEmail: String(data.updatedByEmail || ADMIN_EMAIL),
              updatedAtMs: Number(data.updatedAtMs || Date.now()),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function applySaModerationByAdmin(
  adminUser: User,
  input: {
    targetId: string;
    banStatus: SaBanStatus;
    countryCode: string;
    warningText?: string;
    mutedRoom?: boolean;
    allowCountryAdmin?: boolean;
  }
): Promise<SaModerationRecord> {
  if (!isMainAdminUser(adminUser) && !input.allowCountryAdmin) {
    throw new Error('Only authorized MEEi Admin can issue bans, unbans, or host warnings.');
  }
  const safeId = input.targetId.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!safeId) throw new Error('Enter a valid Target User or Room ID.');
  const nowMs = Math.trunc(Date.now());
  const payload: Record<string, unknown> = {
    targetId: safeId,
    banStatus: input.banStatus,
    countryCode: (input.countryCode.trim().toUpperCase() || 'IN').slice(0, 12),
    mutedRoom: Boolean(input.mutedRoom),
    updatedByEmail: adminUser.email || ADMIN_EMAIL,
    updatedAtMs: nowMs,
    updatedAt: serverTimestamp(),
  };
  if (input.warningText && input.warningText.trim()) {
    payload.warningText = input.warningText.trim().slice(0, 240);
    payload.warningAtMs = nowMs;
  }
  try {
    await setDoc(doc(db, 'saModerations', safeId), payload);
    return {
      targetId: safeId,
      banStatus: input.banStatus,
      countryCode: String(payload.countryCode),
      warningText: typeof payload.warningText === 'string' ? payload.warningText : undefined,
      warningAtMs: typeof payload.warningAtMs === 'number' ? payload.warningAtMs : undefined,
      mutedRoom: Boolean(payload.mutedRoom),
      updatedByEmail: String(payload.updatedByEmail),
      updatedAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `saModerations/${safeId}`);
  }
}

export async function moderateLiveRoomByAdmin(params: {
  adminUser: User;
  roomId: string;
  action: 'mute' | 'unmute' | 'cut_live';
  allowCountryAdmin?: boolean;
}): Promise<void> {
  if (!isMainAdminUser(params.adminUser) && !params.allowCountryAdmin) {
    throw new Error('Only authorized MEEi Admin can mute or cut live rooms.');
  }
  const path = `liveRooms/${params.roomId}`;
  try {
    await updateDoc(doc(db, 'liveRooms', params.roomId), {
      ...(params.action === 'cut_live' ? { status: 'ended' } : {}),
      ...(params.action === 'mute' ? { micOn: false } : {}),
      ...(params.action === 'unmute' ? { micOn: true } : {}),
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToAllPremiumApplicationsForAdmin(
  adminUser: User | null | undefined,
  onApps: (apps: Array<PremiumApplicationRecord & { appId: string }>) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isMeeiAdminUser(adminUser)) {
    onApps([]);
    return () => {};
  }
  const path = 'premiumApplications';
  return onSnapshot(
    query(collection(db, path), limit(60)),
    (snap) => {
      onApps(
        snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          const cleanSlot = normalizeCreatorVideoCallSlot(
            typeof data.videoCallSlot === 'string' ? data.videoCallSlot : ''
          );
          return {
            appId: d.id,
            id: d.id,
            applicantUid: String(data.applicantUid || ''),
            creatorName: String(data.creatorName || ''),
            category: String(data.category || ''),
            ...(cleanSlot ? { videoCallSlot: cleanSlot } : {}),
            note: typeof data.note === 'string' ? data.note : '',
            status: (data.status as PremiumApplicationRecord['status']) || 'PENDING_ADMIN_APPROVAL',
            createdAt: data.createdAt,
          };
        })
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function reviewPremiumApplicationByAdmin(params: {
  adminUser: User;
  appId: string;
  status: 'APPROVED' | 'REJECTED';
}): Promise<void> {
  if (!isMeeiAdminUser(params.adminUser)) {
    throw new Error('Only verified MEEi SA Admin can approve Creator Center applications.');
  }
  try {
    await updateDoc(doc(db, 'premiumApplications', params.appId), {
      status: params.status,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `premiumApplications/${params.appId}`);
  }
}

// =============================================================================
// MEEi PRIVACY SETTINGS, AGE GATE, NOTIFICATIONS, BLOCKS, POLICIES & JOBS
// =============================================================================

export function getDefaultUserPrivacySettings(uid = ''): UserPrivacySettings {
  return {
    uid,
    hideLocation: false,
    hideOnlineStatus: false,
    hideDeviceModel: false,
    hideRecentActiveTime: false,
    hideRealmatchModule: false,
    hideTestingGameplayInProfile: false,
    hideMyStreamTime: false,
    doNotDisturbFromStrangers: false,
    strangerMessagesCollapse: true,
    doNotAcceptStrangerPkInvites: false,
    liveRecording: true,
    closeProfileScreenshots: false,
    verifiedAge: null,
    age18Confirmed: false,
    updatedAtMs: Date.now(),
  };
}

function mapDocToUserPrivacy(uid: string, data: Record<string, unknown>): UserPrivacySettings {
  const verifiedAgeRaw =
    typeof data.verifiedAge === 'number' && Number.isFinite(data.verifiedAge)
      ? Math.trunc(data.verifiedAge)
      : null;
  return {
    uid: String(data.uid || uid),
    hideLocation: Boolean(data.hideLocation),
    hideOnlineStatus: Boolean(data.hideOnlineStatus),
    hideDeviceModel: Boolean(data.hideDeviceModel),
    hideRecentActiveTime: Boolean(data.hideRecentActiveTime),
    hideRealmatchModule: Boolean(data.hideRealmatchModule),
    hideTestingGameplayInProfile: Boolean(data.hideTestingGameplayInProfile),
    hideMyStreamTime: Boolean(data.hideMyStreamTime),
    doNotDisturbFromStrangers: Boolean(data.doNotDisturbFromStrangers),
    strangerMessagesCollapse:
      typeof data.strangerMessagesCollapse === 'boolean'
        ? data.strangerMessagesCollapse
        : true,
    doNotAcceptStrangerPkInvites: Boolean(data.doNotAcceptStrangerPkInvites),
    liveRecording: typeof data.liveRecording === 'boolean' ? data.liveRecording : true,
    closeProfileScreenshots: Boolean(data.closeProfileScreenshots),
    verifiedAge: verifiedAgeRaw,
    age18Confirmed: Boolean(data.age18Confirmed) && (verifiedAgeRaw ?? 0) >= 18,
    updatedAtMs: Number(data.updatedAtMs || Date.now()),
  };
}

export function subscribeToUserPrivacySettings(
  uid: string,
  onPrivacy: (settings: UserPrivacySettings) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `userPrivacy/${uid}`;
  return onSnapshot(
    doc(db, 'userPrivacy', uid),
    (snap) => {
      if (!snap.exists()) {
        onPrivacy(getDefaultUserPrivacySettings(uid));
        return;
      }
      onPrivacy(mapDocToUserPrivacy(uid, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveUserPrivacySettings(
  uid: string,
  settings: UserPrivacySettings
): Promise<void> {
  const path = `userPrivacy/${uid}`;
  const cleanAge =
    typeof settings.verifiedAge === 'number' && Number.isFinite(settings.verifiedAge)
      ? Math.max(13, Math.min(120, Math.trunc(settings.verifiedAge)))
      : null;

  try {
    const existingSnap = await getDocFromServer(doc(db, 'userPrivacy', uid)).catch(() => null);
    const existingAge =
      existingSnap && existingSnap.exists() && typeof existingSnap.data()?.verifiedAge === 'number'
        ? Math.trunc(existingSnap.data().verifiedAge)
        : null;
    const lockedAge = existingAge !== null ? existingAge : cleanAge;
    const lockedAdult =
      existingSnap && existingSnap.exists() && existingAge !== null
        ? Boolean(existingSnap.data()?.age18Confirmed)
        : Boolean(lockedAge !== null && lockedAge >= 18);

    await setDoc(doc(db, 'userPrivacy', uid), {
      uid,
      hideLocation: Boolean(settings.hideLocation),
      hideOnlineStatus: Boolean(settings.hideOnlineStatus),
      hideDeviceModel: Boolean(settings.hideDeviceModel),
      hideRecentActiveTime: Boolean(settings.hideRecentActiveTime),
      hideRealmatchModule: Boolean(settings.hideRealmatchModule),
      hideTestingGameplayInProfile: Boolean(settings.hideTestingGameplayInProfile),
      hideMyStreamTime: Boolean(settings.hideMyStreamTime),
      doNotDisturbFromStrangers: Boolean(settings.doNotDisturbFromStrangers),
      strangerMessagesCollapse: Boolean(settings.strangerMessagesCollapse),
      doNotAcceptStrangerPkInvites: Boolean(settings.doNotAcceptStrangerPkInvites),
      liveRecording: Boolean(settings.liveRecording),
      closeProfileScreenshots: Boolean(settings.closeProfileScreenshots),
      verifiedAge: lockedAge,
      age18Confirmed: lockedAdult,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function confirmUserAgeVerification(
  uid: string,
  currentSettings: UserPrivacySettings,
  ageYears: number
): Promise<UserPrivacySettings> {
  const cleanAge = Math.max(13, Math.min(120, Math.trunc(ageYears)));
  const updated: UserPrivacySettings = {
    ...currentSettings,
    uid,
    verifiedAge: cleanAge,
    age18Confirmed: cleanAge >= 18,
    updatedAtMs: Math.trunc(Date.now()),
  };
  await saveUserPrivacySettings(uid, updated);
  return updated;
}

export function getDefaultMessageNotificationPrefs(uid = ''): MessageNotificationSettings {
  return {
    uid,
    directInboxAlerts: true,
    strangerRequestAlerts: true,
    soundAndVibration: true,
    pkAndLiveInviteAlerts: true,
    jobsAndSystemAlerts: true,
    updatedAtMs: Date.now(),
  };
}

export function subscribeToMessageNotificationPrefs(
  uid: string,
  onPrefs: (prefs: MessageNotificationSettings) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `userNotificationPrefs/${uid}`;
  return onSnapshot(
    doc(db, 'userNotificationPrefs', uid),
    (snap) => {
      if (!snap.exists()) {
        onPrefs(getDefaultMessageNotificationPrefs(uid));
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onPrefs({
        uid,
        directInboxAlerts:
          typeof data.directInboxAlerts === 'boolean' ? data.directInboxAlerts : true,
        strangerRequestAlerts:
          typeof data.strangerRequestAlerts === 'boolean' ? data.strangerRequestAlerts : true,
        soundAndVibration:
          typeof data.soundAndVibration === 'boolean' ? data.soundAndVibration : true,
        pkAndLiveInviteAlerts:
          typeof data.pkAndLiveInviteAlerts === 'boolean' ? data.pkAndLiveInviteAlerts : true,
        jobsAndSystemAlerts:
          typeof data.jobsAndSystemAlerts === 'boolean' ? data.jobsAndSystemAlerts : true,
        updatedAtMs: Number(data.updatedAtMs || Date.now()),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveMessageNotificationPrefs(
  uid: string,
  prefs: MessageNotificationSettings
): Promise<void> {
  const path = `userNotificationPrefs/${uid}`;
  try {
    await setDoc(doc(db, 'userNotificationPrefs', uid), {
      uid,
      directInboxAlerts: Boolean(prefs.directInboxAlerts),
      strangerRequestAlerts: Boolean(prefs.strangerRequestAlerts),
      soundAndVibration: Boolean(prefs.soundAndVibration),
      pkAndLiveInviteAlerts: Boolean(prefs.pkAndLiveInviteAlerts),
      jobsAndSystemAlerts: Boolean(prefs.jobsAndSystemAlerts),
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToBlockedAccounts(
  ownerUid: string,
  onBlocked: (list: BlockedAccountRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'blockedAccounts';
  const q = query(
    collection(db, path),
    where('ownerUid', '==', ownerUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: BlockedAccountRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            blockId: String(data.blockId || d.id),
            ownerUid: String(data.ownerUid || ownerUid),
            blockedUid: String(data.blockedUid || ''),
            blockedName: String(data.blockedName || 'User'),
            blockedPublicId:
              typeof data.blockedPublicId === 'string' ? data.blockedPublicId : undefined,
            blockedAvatar:
              typeof data.blockedAvatar === 'string' ? data.blockedAvatar : undefined,
            reason: typeof data.reason === 'string' ? data.reason : undefined,
            createdAtMs: Number(data.createdAtMs || Date.now()),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onBlocked(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function blockUserAccount(params: {
  ownerUid: string;
  blockedUid: string;
  blockedName: string;
  blockedPublicId?: string;
  blockedAvatar?: string;
  reason?: string;
}): Promise<BlockedAccountRecord> {
  const cleanBlockedUid = params.blockedUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
  const blockId = `blk_${params.ownerUid.slice(0, 14)}_${cleanBlockedUid.slice(0, 28)}`;
  const path = `blockedAccounts/${blockId}`;
  const createdAtMs = Math.trunc(Date.now());
  const payload: Record<string, unknown> = {
    blockId,
    ownerUid: params.ownerUid,
    blockedUid: cleanBlockedUid,
    blockedName: (params.blockedName.trim() || 'MEEi User').slice(0, 80),
    createdAtMs,
    createdAt: serverTimestamp(),
  };
  if (params.blockedPublicId) {
    payload.blockedPublicId = params.blockedPublicId.slice(0, 40);
  }
  if (params.blockedAvatar) {
    payload.blockedAvatar = params.blockedAvatar.slice(0, 500);
  }
  if (params.reason) {
    payload.reason = params.reason.trim().slice(0, 180);
  }
  try {
    await setDoc(doc(db, 'blockedAccounts', blockId), payload);
    return {
      blockId,
      ownerUid: params.ownerUid,
      blockedUid: cleanBlockedUid,
      blockedName: String(payload.blockedName),
      blockedPublicId: params.blockedPublicId,
      blockedAvatar: params.blockedAvatar,
      reason: params.reason,
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unblockUserAccount(blockId: string): Promise<void> {
  const path = `blockedAccounts/${blockId}`;
  try {
    await deleteDoc(doc(db, 'blockedAccounts', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export const DEFAULT_LEGAL_POLICIES: LegalPolicySection[] = [
  {
    policyId: 'policy_01_terms',
    orderIndex: 1,
    title: '1. Terms & Conditions',
    summary: 'Eligibility (minimum age 13), accurate account details, and platform responsibilities.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      'Welcome to MEEi. By creating or using a MEEi account, you agree to provide accurate and truthful registration information and keep your credentials secure.\n\n' +
      '• Minimum Age: You must be at least 13 years old to register or use MEEi general features (feeds, posts, profile, and games). Users aged 13–17 may use permitted general features only and remain strictly blocked from accessing MEEi Live rooms, Live House, and broadcasting features.\n' +
      '• Account Integrity: Impersonation of creators, administrators, or third parties, automated scraping, or attempts to bypass security rules, rate limits, or country locks are strictly prohibited.\n' +
      '• Platform Responsibilities: MEEi provides social media, messaging, games, creator monetization, and career portals on an as-available basis and reserves the right to enforce moderation policies to protect community safety.',
  },
  {
    policyId: 'policy_02_privacy',
    orderIndex: 2,
    title: '2. Privacy Policy',
    summary: 'How MEEi collects, stores, and isolates profile, message, privacy toggle, and job application data.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      'MEEi processes only the information necessary to run your account, preferences, messaging, and requested services.\n\n' +
      '• Data Isolation: Your saved Privacy settings, Message Notification preferences, Blocked Accounts list, and MEEi Jobs applications/resumes are isolated to your authenticated UID.\n' +
      '• Granular Privacy Controls: You can hide your location, online status, device model, recent active time, Realmatch visibility, gameplay profile activity, and stream duration directly inside Profile → Settings → Privacy.\n' +
      '• Resumes & PII: Job resumes and personal contact fields submitted through MEEi Jobs are strictly restricted to you and the authorized Main Admin reviewer.',
  },
  {
    policyId: 'policy_03_community',
    orderIndex: 3,
    title: '3. Community Guidelines',
    summary: 'Respectful conduct, anti-harassment, spam prevention, and safety across feeds, chat, and games.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      'MEEi fosters an inclusive, respectful, and creative community.\n\n' +
      '• Zero Tolerance for Abuse: Harassment, hate speech, threats, non-consensual sharing of private media, or coordinated brigading will result in immediate moderation action.\n' +
      '• Authentic Engagement: Artificial engagement manipulation, unsolicited scam links, or bypassing Stranger Message Request controls is prohibited.\n' +
      '• Fair Gameplay: Exploits, collusion, or abusive language inside MEEi Games (Ludo & Chess) lobby or match chats may lead to account restrictions.',
  },
  {
    policyId: 'policy_04_live_rules',
    orderIndex: 4,
    title: '4. Live Streaming & Chat Rules',
    summary: 'Strict 18+ requirement for MEEi Live access, broadcasting conduct, PK fairness, and recording rules.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      '• Strict 18+ Live Access Gate: Access to the Live page, Live House, Live streaming, PK battles, and Live chat rooms is strictly restricted to age-verified users aged 18 and above. Users aged 13–17 are permitted on general non-Live features but are strictly blocked from the Live page and all broadcasting tools.\n' +
      '• Age Verification Enforcement: Age eligibility is verified and enforced through server-side security rules alongside client gating.\n' +
      '• Broadcast Conduct: Hosts must refrain from explicit adult content, dangerous stunts, illegal activities, or misleading gift promises. Live Recording toggles apply to creator highlight capture where enabled.',
  },
  {
    policyId: 'policy_05_copyright',
    orderIndex: 5,
    title: '5. User Content & Copyright Policy',
    summary: 'Ownership of creator uploads, licensing to display on MEEi, and copyright takedown procedure.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      'Creators retain ownership of the Reels, Long Videos, Posts, and audio they upload to MEEi. By publishing content on MEEi, you grant MEEi a non-exclusive license to host, display, and deliver that content within the app.\n\n' +
      '• Original Rights Only: Upload only content you created or hold explicit distribution rights for.\n' +
      '• Takedown & Repeat Violations: Verified copyright complaints submitted via our Complaints & Grievance Support portal are reviewed promptly. Confirmed infringing uploads are removed, and repeat copyright violations result in permanent account termination.',
  },
  {
    policyId: 'policy_06_payments',
    orderIndex: 6,
    title: '6. Diamonds, Gifts & Payment Rules',
    summary: 'Transparent pre-purchase pricing (+18% GST), balance preservation, and honest ledger integrity.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      '• Transparent Pre-Purchase Pricing: Full service rates, estimated reach pricing, and applicable 18% GST are clearly shown prior to every Diamond recharge, Boost Post, App Opening Ad, Extra Video Minutes pack, or Golden VIP purchase.\n' +
      '• Balance Preservation Guarantee: Previously purchased Diamond balances, active VIP entitlements, and unlocked privileges remain preserved in full even if future package prices change.\n' +
      '• Payment Failures & Disputes: Unconfirmed or failed transactions do not grant fake or unbacked balances. Verified transaction records reconcile balances transparently.',
  },
  {
    policyId: 'policy_07_refund_chargeback',
    orderIndex: 7,
    title: '7. Refund & Chargeback Policy',
    summary: 'Fair dispute review without automatic bans for genuine claims; permanent ban + device ban for proven fraud.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      '• Fair Dispute Investigation: Genuine payment disputes, duplicate charges, or undelivered packs are investigated thoroughly.\n' +
      '• Protection for Genuine Disputes: Raising a genuine payment inquiry or bank dispute does NOT trigger an automatic ban.\n' +
      '• Proven Fraudulent Chargebacks: Accounts proven to engage in intentional friendly-fraud chargebacks after consuming digital Diamonds, Gifts, or promoted Ad impressions are subject to permanent account ban and linked device ban.\n' +
      '• Appeal Process: Any moderation or billing action may be appealed directly through Section 10 (Complaints & Grievance Support).',
  },
  {
    policyId: 'policy_08_payouts',
    orderIndex: 8,
    title: '8. Creator Earnings & Payout Rules',
    summary: 'Verified creator payouts, Beans/commission accounting, tax compliance, and no fabricated earnings.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      'Creator Center wallet balances reflect verified virtual gifts, approved agency/salary distributions, and genuine referral commissions.\n\n' +
      '• Verification & Payouts: Payout requests undergo identity and compliance review prior to settlement.\n' +
      '• Commissions & Taxes: Applicable platform fees, statutory taxes, and GST rules are applied transparently as disclosed.\n' +
      '• Zero Fake Earnings: Artificially inflated metrics, self-gifting rings, or fabricated payout claims are void and subject to forfeiture.',
  },
  {
    policyId: 'policy_09_suspension',
    orderIndex: 9,
    title: '9. Account Suspension & Deletion Policy',
    summary: 'Temporary vs permanent enforcement, appeal process, deletion requests, and data retention.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      '• Enforcement Tiers: Policy violations may lead to warnings, temporary feature restrictions (A-Class / B-Class bans), or permanent Global Ban depending on severity.\n' +
      '• Right to Appeal: Suspended users may submit a formal Suspension Appeal ticket through Complaints & Grievance Support with supporting context.\n' +
      '• Account Deletion & Retention: Users may request account deletion via MEEi Support. Upon verification, personal profile data is scheduled for removal while mandatory fraud-prevention and financial ledger records are retained as legally required.',
  },
  {
    policyId: 'policy_10_grievance',
    orderIndex: 10,
    title: '10. Complaints & Grievance Support',
    summary: 'Official in-app grievance intake for Privacy, Payment, Copyright, Harassment, Appeals & General support.',
    version: 'v2.4',
    updatedAtMs: 1765411200000,
    updatedByEmail: MAIN_ADMIN_EMAIL,
    body:
      'Submit official grievances or moderation appeals using the verified MEEi Grievance & Support Form below. Every ticket is logged directly in MEEi System Support for Main Admin review:\n\n' +
      '• Supported Categories: Privacy Concerns, Payment & Billing Disputes, Copyright Infringement Notices, Harassment / Safety Reports, Suspension Appeals, and General Inquiries.\n' +
      `• Verified MEEi Admin Contact: ${MAIN_ADMIN_EMAIL} (Official System Support Desk inside MEEi).\n` +
      '• Response Tracking: Submitted tickets appear immediately below with live status updates (OPEN → UNDER_REVIEW → RESOLVED).',
  },
];

export function subscribeToLegalPolicies(
  onPolicies: (policies: LegalPolicySection[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'legalPolicies';
  const q = query(collection(db, path), orderBy('orderIndex', 'asc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const fromDb = new Map<string, LegalPolicySection>();
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        fromDb.set(d.id, {
          policyId: String(data.policyId || d.id),
          orderIndex: Number(data.orderIndex || 99),
          title: String(data.title || 'Policy'),
          summary: String(data.summary || ''),
          body: String(data.body || ''),
          version: String(data.version || 'v2.4'),
          updatedAtMs: Number(data.updatedAtMs || Date.now()),
          updatedByEmail: String(data.updatedByEmail || MAIN_ADMIN_EMAIL),
        });
      });

      const merged = DEFAULT_LEGAL_POLICIES.map((def) => fromDb.get(def.policyId) || def);
      fromDb.forEach((val, key) => {
        if (!DEFAULT_LEGAL_POLICIES.some((d) => d.policyId === key)) {
          merged.push(val);
        }
      });
      merged.sort((a, b) => a.orderIndex - b.orderIndex);
      onPolicies(merged);
    },
    (error) => {
      onPolicies(DEFAULT_LEGAL_POLICIES);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveLegalPolicyByAdmin(params: {
  adminUser: User;
  policy: LegalPolicySection;
}): Promise<void> {
  if (!isMainAdminUser(params.adminUser)) {
    throw new Error('Only Main Admin can edit MEEi Legal Policies.');
  }
  const path = `legalPolicies/${params.policy.policyId}`;
  try {
    await setDoc(doc(db, 'legalPolicies', params.policy.policyId), {
      policyId: params.policy.policyId,
      orderIndex: Math.max(1, Math.min(50, Math.trunc(params.policy.orderIndex))),
      title: params.policy.title.trim().slice(0, 120),
      summary: params.policy.summary.trim().slice(0, 260),
      body: params.policy.body.trim().slice(0, 12000),
      version: params.policy.version.trim().slice(0, 32) || 'v2.5',
      updatedByEmail: params.adminUser.email || MAIN_ADMIN_EMAIL,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitGrievanceTicket(params: {
  user: User;
  ownerName: string;
  category: GrievanceCategory;
  subject: string;
  details: string;
}): Promise<GrievanceTicketRecord> {
  const ticketId = `grv_${params.user.uid.slice(0, 10)}_${Date.now()}`;
  const path = `grievanceTickets/${ticketId}`;
  const nowMs = Math.trunc(Date.now());
  const payload = {
    ticketId,
    ownerUid: params.user.uid,
    ownerName: (params.ownerName.trim() || params.user.displayName || 'MEEi Member').slice(0, 80),
    ownerEmail: (params.user.email || 'member@gmail.com').slice(0, 180),
    category: params.category,
    subject: params.subject.trim().slice(0, 140),
    details: params.details.trim().slice(0, 2000),
    status: 'OPEN' as const,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'grievanceTickets', ticketId), payload);
    return {
      ...payload,
      status: 'OPEN',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToGrievanceTickets(
  uid: string,
  isMainAdmin: boolean,
  onTickets: (tickets: GrievanceTicketRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'grievanceTickets';
  const q = isMainAdmin
    ? query(collection(db, path), limit(50))
    : query(collection(db, path), where('ownerUid', '==', uid), limit(30));

  return onSnapshot(
    q,
    (snap) => {
      const list: GrievanceTicketRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            ticketId: String(data.ticketId || d.id),
            ownerUid: String(data.ownerUid || ''),
            ownerName: String(data.ownerName || 'Member'),
            ownerEmail: String(data.ownerEmail || ''),
            category: (data.category as GrievanceCategory) || 'General',
            subject: String(data.subject || ''),
            details: String(data.details || ''),
            status: (
              data.status === 'UNDER_REVIEW' || data.status === 'RESOLVED'
                ? data.status
                : 'OPEN'
            ) as GrievanceTicketRecord['status'],
            adminResponse:
              typeof data.adminResponse === 'string' ? data.adminResponse : undefined,
            createdAtMs: Number(data.createdAtMs || Date.now()),
            updatedAtMs: Number(data.updatedAtMs || Date.now()),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onTickets(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateGrievanceTicketByAdmin(params: {
  adminUser: User;
  ticketId: string;
  recipientUid: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED';
  adminResponse: string;
}): Promise<void> {
  if (!isMainAdminUser(params.adminUser)) {
    throw new Error('Only Main Admin can respond to Grievance tickets.');
  }
  const path = `grievanceTickets/${params.ticketId}`;
  try {
    await updateDoc(doc(db, 'grievanceTickets', params.ticketId), {
      status: params.status,
      adminResponse: params.adminResponse.trim().slice(0, 1000),
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
    await createSystemNotification({
      recipientUid: params.recipientUid,
      category: 'grievance',
      title: `Support Ticket Updated (${params.status})`,
      body:
        params.adminResponse.trim().slice(0, 260) ||
        `Your grievance ticket status changed to ${params.status}.`,
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =============================================================================
// MEEi JOBS — PUBLISHED VACANCIES, PRIVATE APPLICATIONS & MAIN ADMIN MANAGEMENT
// =============================================================================

function mapDocToJobPosting(id: string, data: Record<string, unknown>): JobPostingRecord {
  return {
    jobId: String(data.jobId || id),
    title: String(data.title || ''),
    department: String(data.department || ''),
    description: String(data.description || ''),
    responsibilities: String(data.responsibilities || ''),
    requiredSkills: String(data.requiredSkills || ''),
    experience: String(data.experience || ''),
    jobType: (data.jobType as JobType) || 'Full-time',
    workLocation: (data.workLocation as JobWorkLocation) || 'Remote',
    salaryRange: typeof data.salaryRange === 'string' ? data.salaryRange : '',
    deadlineIso: String(data.deadlineIso || ''),
    status: data.status === 'Closed' ? 'Closed' : 'Open',
    published: Boolean(data.published),
    createdByEmail: String(data.createdByEmail || MAIN_ADMIN_EMAIL),
    createdAtMs: Number(data.createdAtMs || Date.now()),
    updatedAtMs: Number(data.updatedAtMs || Date.now()),
  };
}

export function subscribeToPublishedJobs(
  onJobs: (jobs: JobPostingRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'jobPostings';
  const q = query(collection(db, path), where('published', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToJobPosting(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onJobs(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllJobsForAdmin(
  adminUser: User | null,
  onJobs: (jobs: JobPostingRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isMainAdminUser(adminUser)) {
    onJobs([]);
    return () => {};
  }
  const path = 'jobPostings';
  const q = query(collection(db, path), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToJobPosting(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onJobs(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveJobPostingByAdmin(params: {
  adminUser: User;
  job: Omit<JobPostingRecord, 'createdByEmail' | 'createdAtMs' | 'updatedAtMs'> & {
    createdAtMs?: number;
  };
}): Promise<JobPostingRecord> {
  if (!isMainAdminUser(params.adminUser)) {
    throw new Error('Only Main Admin can create or edit MEEi Jobs.');
  }
  const jobId =
    params.job.jobId && /^[a-zA-Z0-9_-]+$/.test(params.job.jobId)
      ? params.job.jobId
      : `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `jobPostings/${jobId}`;
  const nowMs = Math.trunc(Date.now());
  const existingSnap = await getDocFromServer(doc(db, 'jobPostings', jobId)).catch(() => null);
  const createdAtMs =
    existingSnap && existingSnap.exists()
      ? Number(existingSnap.data()?.createdAtMs || nowMs)
      : params.job.createdAtMs || nowMs;

  const payload: Record<string, unknown> = {
    jobId,
    title: params.job.title.trim().slice(0, 120),
    department: params.job.department.trim().slice(0, 80),
    description: params.job.description.trim().slice(0, 4000),
    responsibilities: params.job.responsibilities.trim().slice(0, 4000),
    requiredSkills: params.job.requiredSkills.trim().slice(0, 1500),
    experience: params.job.experience.trim().slice(0, 160),
    jobType: params.job.jobType,
    workLocation: params.job.workLocation,
    deadlineIso: params.job.deadlineIso.trim().slice(0, 32),
    status: params.job.status,
    published: Boolean(params.job.published),
    createdByEmail: params.adminUser.email || MAIN_ADMIN_EMAIL,
    createdAtMs,
    updatedAtMs: nowMs,
    createdAt:
      existingSnap && existingSnap.exists() && existingSnap.data()?.createdAt
        ? existingSnap.data().createdAt
        : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.job.salaryRange && params.job.salaryRange.trim()) {
    payload.salaryRange = params.job.salaryRange.trim().slice(0, 120);
  }

  try {
    await setDoc(doc(db, 'jobPostings', jobId), payload);
    return mapDocToJobPosting(jobId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteJobPostingByAdmin(params: {
  adminUser: User;
  jobId: string;
}): Promise<void> {
  if (!isMainAdminUser(params.adminUser)) {
    throw new Error('Only Main Admin can delete MEEi Jobs.');
  }
  const path = `jobPostings/${params.jobId}`;
  try {
    await deleteDoc(doc(db, 'jobPostings', params.jobId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapDocToJobApplication(id: string, data: Record<string, unknown>): JobApplicationRecord {
  const rawHist = Array.isArray(data.statusHistory) ? data.statusHistory : [];
  const statusHistory: JobApplicationStatusHistoryItem[] = rawHist.map((item) => {
    const rec = (item || {}) as Record<string, unknown>;
    return {
      status: (rec.status as JobApplicationStatus) || 'Submitted',
      note: String(rec.note || ''),
      changedByEmail: String(rec.changedByEmail || MAIN_ADMIN_EMAIL),
      changedAtMs: Number(rec.changedAtMs || Date.now()),
    };
  });
  return {
    appId: String(data.appId || id),
    jobId: String(data.jobId || ''),
    jobTitle: String(data.jobTitle || ''),
    applicantUid: String(data.applicantUid || ''),
    fullName: String(data.fullName || ''),
    meeiUsername: String(data.meeiUsername || ''),
    meeiPublicId: String(data.meeiPublicId || ''),
    email: String(data.email || ''),
    mobileNumber: String(data.mobileNumber || ''),
    country: String(data.country || ''),
    city: String(data.city || ''),
    skills: String(data.skills || ''),
    workExperience: String(data.workExperience || ''),
    education: String(data.education || ''),
    resumeFileName: String(data.resumeFileName || 'resume.pdf'),
    resumeSizeBytes: Number(data.resumeSizeBytes || 0),
    portfolioUrl: typeof data.portfolioUrl === 'string' ? data.portfolioUrl : undefined,
    coverLetter: String(data.coverLetter || ''),
    status: (data.status as JobApplicationStatus) || 'Submitted',
    adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : undefined,
    allowResubmission: Boolean(data.allowResubmission),
    statusHistory,
    createdAtMs: Number(data.createdAtMs || Date.now()),
    updatedAtMs: Number(data.updatedAtMs || Date.now()),
  };
}

export async function submitJobApplication(params: {
  user: User;
  job: JobPostingRecord;
  fullName: string;
  meeiUsername: string;
  meeiPublicId: string;
  email: string;
  mobileNumber: string;
  country: string;
  city: string;
  skills: string;
  workExperience: string;
  education: string;
  resumeFileName: string;
  resumeSizeBytes: number;
  resumePdfBase64: string;
  portfolioUrl?: string;
  coverLetter: string;
  existingAppId?: string;
}): Promise<JobApplicationRecord> {
  if (!params.resumePdfBase64 || params.resumeSizeBytes <= 0 || params.resumeSizeBytes > 600000) {
    throw new Error('Please upload a valid PDF resume under 600 KB.');
  }
  const nowMs = Math.trunc(Date.now());
  const appId =
    params.existingAppId ||
    `japp_${params.user.uid.slice(0, 10)}_${params.job.jobId.slice(0, 14)}_${nowMs}`;
  const path = `jobApplications/${appId}`;

  const historyEntry: JobApplicationStatusHistoryItem = {
    status: 'Submitted',
    note: params.existingAppId ? 'Application resubmitted by candidate' : 'Application submitted by candidate',
    changedByEmail: params.user.email || params.email,
    changedAtMs: nowMs,
  };

  const payload: Record<string, unknown> = {
    appId,
    jobId: params.job.jobId,
    jobTitle: params.job.title.slice(0, 120),
    applicantUid: params.user.uid,
    fullName: params.fullName.trim().slice(0, 100),
    meeiUsername: params.meeiUsername.trim().slice(0, 80),
    meeiPublicId: params.meeiPublicId.trim().slice(0, 40),
    email: params.email.trim().slice(0, 180),
    mobileNumber: params.mobileNumber.trim().slice(0, 32),
    country: params.country.trim().slice(0, 80),
    city: params.city.trim().slice(0, 80),
    skills: params.skills.trim().slice(0, 1000),
    workExperience: params.workExperience.trim().slice(0, 1500),
    education: params.education.trim().slice(0, 500),
    resumeFileName: params.resumeFileName.trim().slice(0, 140),
    resumeSizeBytes: Math.trunc(params.resumeSizeBytes),
    coverLetter: params.coverLetter.trim().slice(0, 4000),
    status: 'Submitted',
    allowResubmission: false,
    statusHistory: [historyEntry],
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.portfolioUrl && params.portfolioUrl.trim()) {
    payload.portfolioUrl = params.portfolioUrl.trim().slice(0, 400);
  }

  try {
    if (params.existingAppId) {
      const existingSnap = await getDocFromServer(doc(db, 'jobApplications', appId)).catch(() => null);
      const prevHist =
        existingSnap && existingSnap.exists() && Array.isArray(existingSnap.data()?.statusHistory)
          ? (existingSnap.data().statusHistory as JobApplicationStatusHistoryItem[])
          : [];
      const createdTs =
        existingSnap && existingSnap.exists() && existingSnap.data()?.createdAt
          ? existingSnap.data().createdAt
          : serverTimestamp();
      const createdMs =
        existingSnap && existingSnap.exists()
          ? Number(existingSnap.data()?.createdAtMs || nowMs)
          : nowMs;

      await setDoc(doc(db, 'jobApplications', appId), {
        ...payload,
        createdAtMs: createdMs,
        createdAt: createdTs,
        statusHistory: [...prevHist.slice(-28), historyEntry],
      });
    } else {
      await setDoc(doc(db, 'jobApplications', appId), payload);
    }

    await setDoc(doc(db, 'jobApplications', appId, 'privateResume', 'resume'), {
      applicantUid: params.user.uid,
      fileName: params.resumeFileName.trim().slice(0, 140),
      mimeType: 'application/pdf',
      sizeBytes: Math.trunc(params.resumeSizeBytes),
      pdfBase64: params.resumePdfBase64.slice(0, 850000),
      updatedAt: serverTimestamp(),
    });

    return mapDocToJobApplication(appId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function withdrawJobApplication(params: {
  user: User;
  application: JobApplicationRecord;
}): Promise<void> {
  const path = `jobApplications/${params.application.appId}`;
  const nowMs = Math.trunc(Date.now());
  const nextHist = [
    ...params.application.statusHistory.slice(-28),
    {
      status: 'Withdrawn' as JobApplicationStatus,
      note: 'Withdrawn by candidate',
      changedByEmail: params.user.email || params.application.email,
      changedAtMs: nowMs,
    },
  ];
  try {
    await updateDoc(doc(db, 'jobApplications', params.application.appId), {
      status: 'Withdrawn',
      statusHistory: nextHist,
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToUserJobApplications(
  uid: string,
  onApps: (apps: JobApplicationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'jobApplications';
  const q = query(collection(db, path), where('applicantUid', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToJobApplication(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onApps(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToAllJobApplicationsForAdmin(
  adminUser: User | null,
  onApps: (apps: JobApplicationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isMainAdminUser(adminUser)) {
    onApps([]);
    return () => {};
  }
  const path = 'jobApplications';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToJobApplication(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onApps(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchPrivateJobResume(appId: string): Promise<{
  fileName: string;
  sizeBytes: number;
  pdfBase64: string;
} | null> {
  const path = `jobApplications/${appId}/privateResume/resume`;
  try {
    const snap = await getDocFromServer(
      doc(db, 'jobApplications', appId, 'privateResume', 'resume')
    );
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      fileName: String(data.fileName || 'resume.pdf'),
      sizeBytes: Number(data.sizeBytes || 0),
      pdfBase64: String(data.pdfBase64 || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateJobApplicationStatusByAdmin(params: {
  adminUser: User;
  application: JobApplicationRecord;
  nextStatus: JobApplicationStatus;
  adminNotes: string;
  allowResubmission: boolean;
}): Promise<void> {
  if (!isMainAdminUser(params.adminUser)) {
    throw new Error('Only Main Admin can update MEEi Job application status.');
  }
  const path = `jobApplications/${params.application.appId}`;
  const nowMs = Math.trunc(Date.now());
  const nextHist: JobApplicationStatusHistoryItem[] = [
    ...params.application.statusHistory.slice(-28),
    {
      status: params.nextStatus,
      note:
        params.adminNotes.trim().slice(0, 300) ||
        `Status updated to ${params.nextStatus}`,
      changedByEmail: params.adminUser.email || MAIN_ADMIN_EMAIL,
      changedAtMs: nowMs,
    },
  ];
  try {
    await updateDoc(doc(db, 'jobApplications', params.application.appId), {
      status: params.nextStatus,
      adminNotes: params.adminNotes.trim().slice(0, 1000),
      allowResubmission: Boolean(params.allowResubmission),
      statusHistory: nextHist,
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
    await createSystemNotification({
      recipientUid: params.application.applicantUid,
      category: 'job_status',
      title: `MEEi Jobs: ${params.nextStatus}`,
      body: `Your application for "${params.application.jobTitle}" is now ${params.nextStatus}.${
        params.adminNotes.trim() ? ` Note: ${params.adminNotes.trim().slice(0, 140)}` : ''
      }`,
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapDocToUserPost(id: string, data: Record<string, unknown>): UserPostRecord {
  const kindRaw = String(data.kind || 'post');
  const kind: UserPostKind =
    kindRaw === 'reel' || kindRaw === 'long_video' || kindRaw === 'post' ? kindRaw : 'post';
  return {
    postId: String(data.postId || id),
    authorUid: String(data.authorUid || ''),
    authorName: String(data.authorName || 'MEEi Creator'),
    authorPublicId: String(data.authorPublicId || 'MEEi00000'),
    authorAvatar: typeof data.authorAvatar === 'string' && data.authorAvatar ? data.authorAvatar : undefined,
    kind,
    title: String(data.title || 'New Post'),
    caption: String(data.caption || ''),
    mediaUrl: String(data.mediaUrl || ''),
    posterUrl: typeof data.posterUrl === 'string' && data.posterUrl ? data.posterUrl : undefined,
    storagePath: typeof data.storagePath === 'string' && data.storagePath ? data.storagePath : undefined,
    isVideo: Boolean(data.isVideo),
    duration: typeof data.duration === 'string' && data.duration ? data.duration : undefined,
    visibility: 'public',
    likesCount: Math.max(0, Math.trunc(Number(data.likesCount || 0))),
    viewsCount: Math.max(0, Math.trunc(Number(data.viewsCount || 0))),
    createdAtMs: Math.max(0, Math.trunc(Number(data.createdAtMs || Date.now()))),
    updatedAtMs: Math.max(0, Math.trunc(Number(data.updatedAtMs || Date.now()))),
  };
}

export async function uploadPostMediaFile(params: {
  uid: string;
  postId: string;
  file: File;
}): Promise<{ downloadUrl: string; storagePath: string }> {
  const cleanFileName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64) || 'media';
  const safeUid = params.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const storagePath = `user_posts/${safeUid}/${params.postId}_${cleanFileName}`;
  const fileRef = storageRef(storage, storagePath);
  const contentType =
    params.file.type ||
    (cleanFileName.endsWith('.mp4')
      ? 'video/mp4'
      : cleanFileName.endsWith('.webm')
      ? 'video/webm'
      : 'image/jpeg');
  await uploadBytes(fileRef, params.file, { contentType });
  const downloadUrl = await getDownloadURL(fileRef);
  return { downloadUrl, storagePath };
}

export async function publishUserPost(params: {
  user: User;
  postId: string;
  authorName: string;
  authorPublicId: string;
  authorAvatar?: string;
  kind: UserPostKind;
  title: string;
  caption: string;
  mediaUrl: string;
  posterUrl?: string;
  storagePath?: string;
  isVideo: boolean;
  duration?: string;
}): Promise<UserPostRecord> {
  const safePostId = params.postId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `userPosts/${safePostId}`;
  const nowMs = Math.trunc(Date.now());
  const cleanMediaUrl = params.mediaUrl.trim().slice(0, 350000);
  if (!cleanMediaUrl) {
    throw new Error('Post media URL is required.');
  }

  const safeAvatar =
    params.authorAvatar && !params.authorAvatar.startsWith('data:') && params.authorAvatar.length <= 500
      ? params.authorAvatar.trim()
      : params.user.photoURL && params.user.photoURL.length <= 500
      ? params.user.photoURL
      : '';

  const payload: Record<string, unknown> = {
    postId: safePostId,
    authorUid: params.user.uid,
    authorName: (params.authorName || params.user.displayName || 'MEEi Creator').trim().slice(0, 100) || 'MEEi Creator',
    authorPublicId: (params.authorPublicId || getMeeiPublicId(params.user.uid)).trim().slice(0, 40),
    kind: params.kind,
    title: (params.title || 'New Post').trim().slice(0, 140) || 'New Post',
    caption: (params.caption || '').trim().slice(0, 1200),
    mediaUrl: cleanMediaUrl,
    isVideo: Boolean(params.isVideo),
    visibility: 'public',
    likesCount: 0,
    viewsCount: 0,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (safeAvatar) {
    payload.authorAvatar = safeAvatar;
  }
  if (params.posterUrl && params.posterUrl.trim() && params.posterUrl.length <= 200000) {
    payload.posterUrl = params.posterUrl.trim();
  }
  if (params.storagePath && params.storagePath.trim() && params.storagePath.length <= 300) {
    payload.storagePath = params.storagePath.trim();
  }
  if (params.duration && params.duration.trim()) {
    payload.duration = params.duration.trim().slice(0, 24);
  }

  try {
    await setDoc(doc(db, 'userPosts', safePostId), payload);
    return mapDocToUserPost(safePostId, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToPublicUserPosts(
  onPosts: (posts: UserPostRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'userPosts';
  const q = query(collection(db, path), where('visibility', '==', 'public'), limit(160));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToUserPost(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onPosts(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function toggleUserPostLikeCount(params: {
  postId: string;
  like: boolean;
}): Promise<number> {
  const safePostId = params.postId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `userPosts/${safePostId}`;
  try {
    return await runTransaction(db, async (tx) => {
      const ref = doc(db, 'userPosts', safePostId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return 0;
      const current = Math.max(0, Math.trunc(Number(snap.data()?.likesCount || 0)));
      const next = params.like ? current + 1 : Math.max(0, current - 1);
      if (next === current) return current;
      tx.update(ref, {
        likesCount: next,
        updatedAtMs: Math.trunc(Date.now()),
        updatedAt: serverTimestamp(),
      });
      return next;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserPost(params: {
  postId: string;
  storagePath?: string;
}): Promise<void> {
  const safePostId = params.postId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `userPosts/${safePostId}`;
  try {
    await deleteDoc(doc(db, 'userPosts', safePostId));
    if (params.storagePath) {
      await deleteObject(storageRef(storage, params.storagePath)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}











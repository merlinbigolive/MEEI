import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  getMeeiPublicId,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  RoomGiftEventRecord,
  UserWalletRecord,
  VirtualGiftAnimationType,
  VirtualGiftRecord,
  VirtualGiftSize,
} from '../types/creator';

export const STARTER_DIAMOND_ALLOCATION = 2500;
export const PRESENCE_STALE_MS = 75_000;

export interface CreatorStudioGiftTransactionRecord {
  txId: string;
  senderUid: string;
  senderName: string;
  hostUid: string;
  hostName: string;
  giftId: string;
  giftName: string;
  giftSize?: VirtualGiftSize;
  thumbnailUrl: string;
  animationUrl?: string;
  animationType: VirtualGiftAnimationType;
  durationSeconds: number;
  diamondPrice: number;
  diamondsSpent: number;
  beansReward: number;
  beansEarned: number;
  qty: number;
  roomId: string;
  pkInviteId?: string;
  pkSide?: 'left' | 'right';
  createdAtMs: number;
}

export interface CreatorStudioRoomGiftEventRecord {
  eventId: string;
  txId: string;
  roomId: string;
  isPrivateRoom: boolean;
  senderUid: string;
  senderName: string;
  hostUid: string;
  hostName: string;
  giftId: string;
  giftName: string;
  giftSize?: VirtualGiftSize;
  thumbnailUrl: string;
  animationUrl?: string;
  animationType: VirtualGiftAnimationType;
  durationSeconds: number;
  qty: number;
  diamondsSpent: number;
  beansEarned: number;
  pkInviteId?: string;
  pkSide?: 'left' | 'right';
  createdAtMs: number;
}

export interface LiveRoomPresenceRecord {
  uid: string;
  displayName: string;
  publicId: string;
  avatar?: string;
  role: 'host' | 'viewer' | 'guest';
  updatedAtMs: number;
}

export interface LiveRoomSeatRecord {
  seatIndex: number;
  isHost: boolean;
  locked: boolean;
  micOn: boolean;
  cameraOn?: boolean;
  cameraFacing?: 'user' | 'environment';
  occupantUid: string;
  occupantName?: string;
  occupantPublicId?: string;
  occupantAvatar?: string;
  updatedAtMs: number;
}

export interface LiveRoomAccessGrantRecord {
  grantUid: string;
  grantedByHostUid: string;
  displayName?: string;
  createdAtMs: number;
}

export interface StudioSupporterAggregate {
  uid: string;
  name: string;
  totalBeans: number;
  totalDiamonds: number;
  lastGiftName: string;
}

export function sanitizeStudioId(raw: string, fallback = 'default_id'): string {
  const cleaned = (raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function toRoomGiftOverlayEvent(
  ev: CreatorStudioRoomGiftEventRecord
): RoomGiftEventRecord {
  return {
    eventId: ev.eventId,
    roomId: ev.roomId,
    roomType: 'creator_studio',
    senderUid: ev.senderUid,
    senderName: ev.senderName,
    hostUid: ev.hostUid,
    hostName: ev.hostName,
    giftId: ev.giftId,
    giftName: ev.giftName,
    giftSize: ev.giftSize,
    thumbnailUrl: ev.thumbnailUrl,
    animationUrl: ev.animationUrl,
    animationType: ev.animationType,
    durationSeconds: ev.durationSeconds,
    qty: ev.qty,
    diamondsSpent: ev.diamondsSpent,
    beansEarned: ev.beansEarned,
    createdAtMs: ev.createdAtMs,
  };
}

export function computeTopSupportersFromEvents(
  events: CreatorStudioRoomGiftEventRecord[],
  maxCount = 5
): StudioSupporterAggregate[] {
  const byUid = new Map<string, StudioSupporterAggregate>();
  for (const ev of events) {
    if (!ev.senderUid) continue;
    const prev = byUid.get(ev.senderUid);
    if (!prev) {
      byUid.set(ev.senderUid, {
        uid: ev.senderUid,
        name: ev.senderName || 'Supporter',
        totalBeans: Math.max(0, ev.beansEarned || 0),
        totalDiamonds: Math.max(0, ev.diamondsSpent || 0),
        lastGiftName: ev.giftName || 'Gift',
      });
    } else {
      prev.totalBeans += Math.max(0, ev.beansEarned || 0);
      prev.totalDiamonds += Math.max(0, ev.diamondsSpent || 0);
      if (ev.giftName) prev.lastGiftName = ev.giftName;
    }
  }
  return Array.from(byUid.values())
    .sort((a, b) => b.totalBeans - a.totalBeans || b.totalDiamonds - a.totalDiamonds)
    .slice(0, maxCount);
}

export function computePkScoresFromGiftEvents(params: {
  events: CreatorStudioRoomGiftEventRecord[];
  pkInviteId?: string | null;
  pkStartedAtMs: number;
  leftHostUids: string[];
  rightHostUids: string[];
}): { leftScore: number; rightScore: number } {
  let leftScore = 0;
  let rightScore = 0;
  const leftSet = new Set(params.leftHostUids);
  const rightSet = new Set(params.rightHostUids);

  for (const ev of params.events) {
    if (ev.createdAtMs < params.pkStartedAtMs) continue;
    if (params.pkInviteId && ev.pkInviteId && ev.pkInviteId !== params.pkInviteId) {
      continue;
    }
    const pts = Math.max(0, Math.trunc(ev.beansEarned || ev.diamondsSpent || 0));
    if (ev.pkSide === 'left') {
      leftScore += pts;
    } else if (ev.pkSide === 'right') {
      rightScore += pts;
    } else if (leftSet.has(ev.hostUid)) {
      leftScore += pts;
    } else if (rightSet.has(ev.hostUid)) {
      rightScore += pts;
    }
  }
  return { leftScore, rightScore };
}

export function determinePkWinner(params: {
  leftScore: number;
  rightScore: number;
  leftName: string;
  rightName: string;
}): {
  outcome: 'left_win' | 'right_win' | 'draw';
  winnerName: string | null;
  marginBeans: number;
} {
  if (params.leftScore === params.rightScore) {
    return { outcome: 'draw', winnerName: null, marginBeans: 0 };
  }
  if (params.leftScore > params.rightScore) {
    return {
      outcome: 'left_win',
      winnerName: params.leftName,
      marginBeans: params.leftScore - params.rightScore,
    };
  }
  return {
    outcome: 'right_win',
    winnerName: params.rightName,
    marginBeans: params.rightScore - params.leftScore,
  };
}

const walletInitInFlight = new Map<string, Promise<UserWalletRecord>>();

export async function ensureStarterWalletOnce(uid: string): Promise<UserWalletRecord> {
  if (!uid) {
    throw new Error('Sign in required to initialize wallet.');
  }
  const existingPromise = walletInitInFlight.get(uid);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<UserWalletRecord> => {
    const ref = doc(db, 'wallets', uid);
    const snap = await getDocFromServer(ref).catch(() => getDoc(ref));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        uid,
        diamondBalance: Math.max(0, Math.trunc(Number(data.diamondBalance ?? 0))),
        beansBalance: Math.max(0, Math.trunc(Number(data.beansBalance ?? 0))),
        updatedAtMs: Math.trunc(Number(data.updatedAtMs ?? Date.now())),
      };
    }

    const nowMs = Math.trunc(Date.now());
    try {
      await runTransaction(db, async (tx) => {
        const check = await tx.get(ref);
        if (check.exists()) return;
        tx.set(ref, {
          uid,
          diamondBalance: STARTER_DIAMOND_ALLOCATION,
          beansBalance: 0,
          updatedAtMs: nowMs,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `wallets/${uid}`);
    }

    const after = await getDoc(ref);
    const d = (after.data() || {}) as Record<string, unknown>;
    return {
      uid,
      diamondBalance: Math.max(
        0,
        Math.trunc(Number(d.diamondBalance ?? STARTER_DIAMOND_ALLOCATION))
      ),
      beansBalance: Math.max(0, Math.trunc(Number(d.beansBalance ?? 0))),
      updatedAtMs: Math.trunc(Number(d.updatedAtMs ?? nowMs)),
    };
  })();

  walletInitInFlight.set(uid, task);
  try {
    return await task;
  } finally {
    walletInitInFlight.delete(uid);
  }
}

let inFlightGiftTx: Promise<unknown> | null = null;

export async function sendCreatorStudioGiftTransaction(params: {
  senderUid: string;
  senderName: string;
  roomId: string;
  gift: VirtualGiftRecord;
  qty: number;
  pkInviteId?: string | null;
  pkSide?: 'left' | 'right';
}): Promise<{
  tx: CreatorStudioGiftTransactionRecord;
  event: CreatorStudioRoomGiftEventRecord;
  nextDiamondBalance: number;
}> {
  if (!auth.currentUser || auth.currentUser.uid !== params.senderUid) {
    throw new Error('Authenticated creator account required to send virtual gifts.');
  }
  if (inFlightGiftTx) {
    throw new Error('Another gift transaction is finishing. Please wait a moment.');
  }

  const cleanQty = Math.max(1, Math.min(999, Math.trunc(Number(params.qty) || 1)));
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const cleanGiftId = sanitizeStudioId(params.gift.giftId);
  const txId = `csgtx_${params.senderUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const eventId = `csgevt_${params.senderUid.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;

  const run = (async () => {
    // Wallet doc must exist before transactional spend check (`exists(...) && getAfter(...)`)
    await ensureStarterWalletOnce(params.senderUid);

    try {
      return await runTransaction(db, async (tx) => {
        const giftRef = doc(db, 'virtual_gifts', cleanGiftId);
        const roomRef = doc(db, 'liveRooms', cleanRoomId);
        const walletRef = doc(db, 'wallets', params.senderUid);

        const [giftSnap, roomSnap, walletSnap] = await Promise.all([
          tx.get(giftRef),
          tx.get(roomRef),
          tx.get(walletRef),
        ]);

        if (!giftSnap.exists()) {
          throw new Error('This virtual gift is no longer in the verified gift catalog.');
        }
        const gData = giftSnap.data() as Record<string, unknown>;
        if (gData.isActive === false) {
          throw new Error('This virtual gift is currently disabled by Main Admin.');
        }

        if (!roomSnap.exists()) {
          throw new Error('Live room session must be active on server before sending gifts.');
        }
        const rData = roomSnap.data() as Record<string, unknown>;
        if (rData.status !== 'live') {
          throw new Error('Cannot send gifts to an ended live session.');
        }

        const authHostUid = String(rData.hostUid || '');
        const authHostName = (String(rData.hostName || 'Live Host').trim() || 'Live Host').slice(0, 80);
        const isPrivateRoom = Boolean(rData.isPrivate);

        const unitDiamonds = Math.max(0, Math.trunc(Number(gData.diamondPrice ?? 0)));
        const unitBeans = Math.max(0, Math.trunc(Number(gData.beansReward ?? 0)));
        const diamondsSpent = unitDiamonds * cleanQty;
        const beansEarned = unitBeans * cleanQty;

        const wData = (walletSnap.exists() ? walletSnap.data() : {}) as Record<string, unknown>;
        const currentDiamonds = Math.max(0, Math.trunc(Number(wData.diamondBalance ?? 0)));
        const currentBeans = Math.max(0, Math.trunc(Number(wData.beansBalance ?? 0)));

        if (diamondsSpent > 0 && (!walletSnap.exists() || currentDiamonds < diamondsSpent)) {
          throw new Error(
            `Insufficient Diamonds. Need ${diamondsSpent.toLocaleString()} 💎, balance is ${currentDiamonds.toLocaleString()} 💎.`
          );
        }

        const nextDiamonds = currentDiamonds - diamondsSpent;
        const nowMs = Math.trunc(Date.now());
        const cleanSenderName = (params.senderName.trim() || 'MEEi Member').slice(0, 80);
        const cleanGiftName = (String(gData.name || params.gift.name || 'Gift').trim() || 'Gift').slice(0, 80);
        const cleanThumb = String(gData.thumbnailUrl || params.gift.thumbnailUrl || '').slice(0, 1500);
        const rawAnimUrl =
          typeof gData.animationUrl === 'string' && gData.animationUrl.trim()
            ? gData.animationUrl.trim().slice(0, 1500)
            : undefined;
        const rawAnimType = String(gData.animationType || params.gift.animationType || 'none');
        const animType: VirtualGiftAnimationType =
          rawAnimType === 'lottie' ||
          rawAnimType === 'mp4' ||
          rawAnimType === 'webp' ||
          rawAnimType === 'gif'
            ? rawAnimType
            : 'none';
        const giftSize: VirtualGiftSize =
          gData.giftSize === 'small' || params.gift.giftSize === 'small' ? 'small' : 'big';
        const durationSeconds = Math.max(
          1,
          Math.min(30, Math.trunc(Number(gData.durationSeconds ?? params.gift.durationSeconds ?? 5)))
        );

        if (diamondsSpent > 0) {
          tx.update(walletRef, {
            uid: params.senderUid,
            diamondBalance: nextDiamonds,
            beansBalance: currentBeans,
            updatedAtMs: nowMs,
            updatedAt: serverTimestamp(),
          });
        }

        const txRecord: CreatorStudioGiftTransactionRecord = {
          txId,
          senderUid: params.senderUid,
          senderName: cleanSenderName,
          hostUid: authHostUid,
          hostName: authHostName,
          giftId: cleanGiftId,
          giftName: cleanGiftName,
          giftSize,
          thumbnailUrl: cleanThumb,
          ...(rawAnimUrl ? { animationUrl: rawAnimUrl } : {}),
          animationType: animType,
          durationSeconds,
          diamondPrice: unitDiamonds,
          diamondsSpent,
          beansReward: unitBeans,
          beansEarned,
          qty: cleanQty,
          roomId: cleanRoomId,
          ...(params.pkInviteId ? { pkInviteId: params.pkInviteId.slice(0, 128) } : {}),
          ...(params.pkSide ? { pkSide: params.pkSide } : {}),
          createdAtMs: nowMs,
        };

        const eventRecord: CreatorStudioRoomGiftEventRecord = {
          eventId,
          txId,
          roomId: cleanRoomId,
          isPrivateRoom,
          senderUid: params.senderUid,
          senderName: cleanSenderName,
          hostUid: authHostUid,
          hostName: authHostName,
          giftId: cleanGiftId,
          giftName: cleanGiftName,
          giftSize,
          thumbnailUrl: cleanThumb,
          ...(rawAnimUrl ? { animationUrl: rawAnimUrl } : {}),
          animationType: animType,
          durationSeconds,
          qty: cleanQty,
          diamondsSpent,
          beansEarned,
          ...(params.pkInviteId ? { pkInviteId: params.pkInviteId.slice(0, 128) } : {}),
          ...(params.pkSide ? { pkSide: params.pkSide } : {}),
          createdAtMs: nowMs,
        };

        tx.set(doc(db, 'creatorStudioGiftTransactions', txId), {
          ...txRecord,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'creatorStudioRoomGiftEvents', eventId), {
          ...eventRecord,
          createdAt: serverTimestamp(),
        });

        return {
          tx: txRecord,
          event: eventRecord,
          nextDiamondBalance: nextDiamonds,
        };
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.startsWith('Insufficient Diamonds') ||
          error.message.includes('virtual gift') ||
          error.message.includes('Live room session') ||
          error.message.includes('ended live session'))
      ) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, `creatorStudioGiftTransactions/${txId}`);
    }
  })();

  inFlightGiftTx = run;
  try {
    return await run;
  } finally {
    inFlightGiftTx = null;
  }
}

function mapDocToStudioGiftEvent(
  id: string,
  data: Record<string, unknown>
): CreatorStudioRoomGiftEventRecord {
  const animRaw = String(data.animationType || 'none');
  const animationType: VirtualGiftAnimationType =
    animRaw === 'lottie' || animRaw === 'mp4' || animRaw === 'webp' || animRaw === 'gif'
      ? animRaw
      : 'none';
  return {
    eventId: String(data.eventId || id),
    txId: String(data.txId || ''),
    roomId: String(data.roomId || ''),
    isPrivateRoom: Boolean(data.isPrivateRoom),
    senderUid: String(data.senderUid || ''),
    senderName: String(data.senderName || 'Supporter'),
    hostUid: String(data.hostUid || ''),
    hostName: String(data.hostName || 'Host'),
    giftId: String(data.giftId || ''),
    giftName: String(data.giftName || 'Gift'),
    giftSize: data.giftSize === 'small' ? 'small' : 'big',
    thumbnailUrl: String(data.thumbnailUrl || ''),
    animationUrl: typeof data.animationUrl === 'string' ? data.animationUrl : undefined,
    animationType,
    durationSeconds: Math.max(1, Math.min(30, Math.trunc(Number(data.durationSeconds ?? 5)))),
    qty: Math.max(1, Math.trunc(Number(data.qty ?? 1))),
    diamondsSpent: Math.max(0, Math.trunc(Number(data.diamondsSpent ?? 0))),
    beansEarned: Math.max(0, Math.trunc(Number(data.beansEarned ?? 0))),
    pkInviteId: typeof data.pkInviteId === 'string' ? data.pkInviteId : undefined,
    pkSide:
      data.pkSide === 'left' || data.pkSide === 'right' ? data.pkSide : undefined,
    createdAtMs: Math.trunc(Number(data.createdAtMs || Date.now())),
  };
}

export function subscribeToCreatorStudioRoomGiftEvents(params: {
  roomId: string;
  isPrivateRoom: boolean;
  viewerUid: string;
  hostUid: string;
  onEvents: (events: CreatorStudioRoomGiftEventRecord[]) => void;
  onError?: (err: Error) => void;
}): Unsubscribe {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const path = 'creatorStudioRoomGiftEvents';

  // Match firestore.rules allow list statically so private vs public queries never fail permissions
  const constraints = [where('roomId', '==', cleanRoomId)];
  if (!params.isPrivateRoom) {
    constraints.push(where('isPrivateRoom', '==', false));
  } else if (params.viewerUid === params.hostUid) {
    constraints.push(where('hostUid', '==', params.viewerUid));
  } else {
    constraints.push(where('senderUid', '==', params.viewerUid));
  }

  const q = query(collection(db, path), ...constraints, limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToStudioGiftEvent(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      params.onEvents(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        params.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToCreatorStudioPkGiftEvents(
  pkInviteId: string,
  onEvents: (events: CreatorStudioRoomGiftEventRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'creatorStudioRoomGiftEvents';
  const q = query(
    collection(db, path),
    where('pkInviteId', '==', pkInviteId),
    where('isPrivateRoom', '==', false),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToStudioGiftEvent(d.id, d.data() as Record<string, unknown>))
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
}

export function subscribeToCreatorStudioGiftHistory(
  uid: string,
  role: 'sender' | 'host',
  onHistory: (items: CreatorStudioGiftTransactionRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'creatorStudioGiftTransactions';
  const field = role === 'sender' ? 'senderUid' : 'hostUid';
  const q = query(collection(db, path), where(field, '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const animRaw = String(data.animationType || 'none');
          const animationType: VirtualGiftAnimationType =
            animRaw === 'lottie' || animRaw === 'mp4' || animRaw === 'webp'
              ? animRaw
              : 'none';
          return {
            txId: String(data.txId || d.id),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Supporter'),
            hostUid: String(data.hostUid || ''),
            hostName: String(data.hostName || 'Host'),
            giftId: String(data.giftId || ''),
            giftName: String(data.giftName || 'Gift'),
            thumbnailUrl: String(data.thumbnailUrl || ''),
            animationUrl:
              typeof data.animationUrl === 'string' ? data.animationUrl : undefined,
            animationType,
            durationSeconds: Math.max(
              1,
              Math.min(30, Math.trunc(Number(data.durationSeconds ?? 5)))
            ),
            diamondPrice: Math.max(0, Math.trunc(Number(data.diamondPrice ?? 0))),
            diamondsSpent: Math.max(0, Math.trunc(Number(data.diamondsSpent ?? 0))),
            beansReward: Math.max(0, Math.trunc(Number(data.beansReward ?? 0))),
            beansEarned: Math.max(0, Math.trunc(Number(data.beansEarned ?? 0))),
            qty: Math.max(1, Math.trunc(Number(data.qty ?? 1))),
            roomId: String(data.roomId || ''),
            pkInviteId:
              typeof data.pkInviteId === 'string' ? data.pkInviteId : undefined,
            pkSide:
              data.pkSide === 'left' || data.pkSide === 'right' ? data.pkSide : undefined,
            createdAtMs: Math.trunc(Number(data.createdAtMs || Date.now())),
          } satisfies CreatorStudioGiftTransactionRecord;
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onHistory(list);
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
// REAL ROOM PRESENCE (REPLACES FAKE +1 VIEWER COUNTER)
// =====================================================================

export async function joinOrPulseRoomPresence(params: {
  roomId: string;
  uid: string;
  displayName: string;
  avatar?: string;
  role: 'host' | 'viewer' | 'guest';
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const path = `liveRooms/${cleanRoomId}/presence/${params.uid}`;
  const cleanAvatar = (params.avatar || '').trim().slice(0, 500);
  try {
    await setDoc(doc(db, 'liveRooms', cleanRoomId, 'presence', params.uid), {
      uid: params.uid,
      displayName: (params.displayName.trim() || 'MEEi Member').slice(0, 80),
      publicId: getMeeiPublicId(params.uid),
      ...(cleanAvatar ? { avatar: cleanAvatar } : {}),
      role: params.role,
      updatedAtMs: Math.trunc(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function leaveRoomPresence(roomId: string, uid: string): Promise<void> {
  const cleanRoomId = sanitizeStudioId(roomId);
  try {
    await deleteDoc(doc(db, 'liveRooms', cleanRoomId, 'presence', uid));
  } catch {
    // Non-blocking cleanup
  }
}

export function subscribeToRoomPresence(
  roomId: string,
  onPresence: (list: LiveRoomPresenceRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanRoomId = sanitizeStudioId(roomId);
  const path = `liveRooms/${cleanRoomId}/presence`;
  const q = query(collection(db, 'liveRooms', cleanRoomId, 'presence'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const cutoff = Date.now() - PRESENCE_STALE_MS;
      const items: LiveRoomPresenceRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const ts = data.updatedAt as { toMillis?: () => number } | undefined;
          const updatedAtMs =
            ts && typeof ts.toMillis === 'function'
              ? ts.toMillis()
              : Math.trunc(Number(data.updatedAtMs || Date.now()));
          const rawRole = String(data.role || 'viewer');
          const role: LiveRoomPresenceRecord['role'] =
            rawRole === 'host' || rawRole === 'guest' ? rawRole : 'viewer';
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Viewer'),
            publicId: String(data.publicId || getMeeiPublicId(d.id)),
            avatar: typeof data.avatar === 'string' ? data.avatar : undefined,
            role,
            updatedAtMs,
          };
        })
        .filter((p) => p.updatedAtMs >= cutoff)
        .sort((a, b) => {
          if (a.role === 'host' && b.role !== 'host') return -1;
          if (b.role === 'host' && a.role !== 'host') return 1;
          return b.updatedAtMs - a.updatedAtMs;
        });
      onPresence(items);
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
// AUDIO & PRIVATE ROOM SEATS (0..11, FIRESTORE BACKED)
// =====================================================================

export async function initializeHostRoomSeats(params: {
  roomId: string;
  hostUid: string;
  hostName: string;
  hostAvatar?: string;
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const nowMs = Math.trunc(Date.now());
  const cleanAvatar = (params.hostAvatar || '').trim().slice(0, 500);
  const ops: Promise<void>[] = [];

  for (let i = 0; i < 12; i += 1) {
    const isHost = i === 0;
    const payload: Record<string, unknown> = {
      seatIndex: i,
      isHost,
      locked: false,
      micOn: true,
      occupantUid: isHost ? params.hostUid : '',
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    };
    if (isHost) {
      payload.occupantName = (params.hostName.trim() || 'Host').slice(0, 80);
      payload.occupantPublicId = getMeeiPublicId(params.hostUid);
      if (cleanAvatar) payload.occupantAvatar = cleanAvatar;
    }
    ops.push(setDoc(doc(db, 'liveRooms', cleanRoomId, 'seats', String(i)), payload));
  }

  await Promise.all(ops);
}

export function subscribeToRoomSeats(
  roomId: string,
  onSeats: (seats: LiveRoomSeatRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanRoomId = sanitizeStudioId(roomId);
  const path = `liveRooms/${cleanRoomId}/seats`;
  const q = query(collection(db, 'liveRooms', cleanRoomId, 'seats'), limit(12));
  return onSnapshot(
    q,
    (snap) => {
      const mapped = new Map<number, LiveRoomSeatRecord>();
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const idx = Math.max(0, Math.min(11, Math.trunc(Number(data.seatIndex ?? d.id))));
        mapped.set(idx, {
          seatIndex: idx,
          isHost: Boolean(data.isHost),
          locked: Boolean(data.locked),
          micOn: data.micOn !== false,
          cameraOn: data.cameraOn === true,
          cameraFacing: data.cameraFacing === 'environment' ? 'environment' : 'user',
          occupantUid: String(data.occupantUid || ''),
          occupantName:
            typeof data.occupantName === 'string' && data.occupantName ? data.occupantName : undefined,
          occupantPublicId:
            typeof data.occupantPublicId === 'string' && data.occupantPublicId
              ? data.occupantPublicId
              : undefined,
          occupantAvatar:
            typeof data.occupantAvatar === 'string' && data.occupantAvatar
              ? data.occupantAvatar
              : undefined,
          updatedAtMs: Math.trunc(Number(data.updatedAtMs || Date.now())),
        });
      });

      const full: LiveRoomSeatRecord[] = [];
      for (let i = 0; i < 12; i += 1) {
        full.push(
          mapped.get(i) || {
            seatIndex: i,
            isHost: i === 0,
            locked: false,
            micOn: true,
            occupantUid: '',
            updatedAtMs: Date.now(),
          }
        );
      }
      onSeats(full);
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

function buildSeatUpdatePayload(seat: LiveRoomSeatRecord): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    seatIndex: seat.seatIndex,
    isHost: seat.isHost,
    locked: seat.locked,
    micOn: seat.micOn,
    cameraOn: Boolean(seat.cameraOn),
    cameraFacing: seat.cameraFacing === 'environment' ? 'environment' : 'user',
    occupantUid: seat.occupantUid,
    updatedAtMs: Math.trunc(Date.now()),
    updatedAt: serverTimestamp(),
  };
  if (seat.occupantUid) {
    if (seat.occupantName) payload.occupantName = seat.occupantName.slice(0, 80);
    if (seat.occupantPublicId) payload.occupantPublicId = seat.occupantPublicId.slice(0, 32);
    if (seat.occupantAvatar) payload.occupantAvatar = seat.occupantAvatar.slice(0, 500);
  }
  return payload;
}

export async function claimRoomSeatRemote(params: {
  roomId: string;
  seat: LiveRoomSeatRecord;
  uid: string;
  displayName: string;
  avatar?: string;
  cameraOn?: boolean;
  cameraFacing?: 'user' | 'environment';
  micOn?: boolean;
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const path = `liveRooms/${cleanRoomId}/seats/${params.seat.seatIndex}`;
  const cleanAvatar = (params.avatar || '').trim().slice(0, 500);
  try {
    await updateDoc(
      doc(db, 'liveRooms', cleanRoomId, 'seats', String(params.seat.seatIndex)),
      buildSeatUpdatePayload({
        ...params.seat,
        locked: false,
        micOn: params.micOn ?? true,
        cameraOn: params.cameraOn ?? false,
        cameraFacing: params.cameraFacing ?? 'user',
        occupantUid: params.uid,
        occupantName: (params.displayName.trim() || 'Guest').slice(0, 80),
        occupantPublicId: getMeeiPublicId(params.uid),
        occupantAvatar: cleanAvatar || undefined,
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function vacateRoomSeatRemote(params: {
  roomId: string;
  seat: LiveRoomSeatRecord;
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const path = `liveRooms/${cleanRoomId}/seats/${params.seat.seatIndex}`;
  try {
    await updateDoc(
      doc(db, 'liveRooms', cleanRoomId, 'seats', String(params.seat.seatIndex)),
      {
        seatIndex: params.seat.seatIndex,
        isHost: params.seat.isHost,
        locked: params.seat.locked,
        micOn: true,
        cameraOn: false,
        cameraFacing: 'user',
        occupantUid: '',
        occupantName: '',
        occupantPublicId: '',
        occupantAvatar: '',
        updatedAtMs: Math.trunc(Date.now()),
        updatedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleRoomSeatLockRemote(params: {
  roomId: string;
  seat: LiveRoomSeatRecord;
  locked: boolean;
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const path = `liveRooms/${cleanRoomId}/seats/${params.seat.seatIndex}`;
  try {
    await updateDoc(
      doc(db, 'liveRooms', cleanRoomId, 'seats', String(params.seat.seatIndex)),
      buildSeatUpdatePayload({
        ...params.seat,
        locked: params.locked,
        occupantUid: params.locked ? '' : params.seat.occupantUid,
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleRoomSeatMicRemote(params: {
  roomId: string;
  seat: LiveRoomSeatRecord;
  micOn: boolean;
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const path = `liveRooms/${cleanRoomId}/seats/${params.seat.seatIndex}`;
  try {
    await updateDoc(
      doc(db, 'liveRooms', cleanRoomId, 'seats', String(params.seat.seatIndex)),
      buildSeatUpdatePayload({
        ...params.seat,
        micOn: params.micOn,
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRoomSeatMediaRemote(params: {
  roomId: string;
  seat: LiveRoomSeatRecord;
  cameraOn?: boolean;
  cameraFacing?: 'user' | 'environment';
  micOn?: boolean;
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const path = `liveRooms/${cleanRoomId}/seats/${params.seat.seatIndex}`;
  try {
    await updateDoc(
      doc(db, 'liveRooms', cleanRoomId, 'seats', String(params.seat.seatIndex)),
      buildSeatUpdatePayload({
        ...params.seat,
        cameraOn: params.cameraOn ?? Boolean(params.seat.cameraOn),
        cameraFacing: params.cameraFacing ?? params.seat.cameraFacing ?? 'user',
        micOn: params.micOn ?? params.seat.micOn,
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface LiveRoomRtcSignalRecord {
  signalId: string;
  fromUid: string;
  toUid: string;
  streamRole: 'host' | 'guest';
  kind: 'offer' | 'answer' | 'ice' | 'hangup';
  sdpType?: string;
  sdp?: string;
  candidate?: string;
  sdpMid?: string;
  sdpMLineIndex?: number;
  createdAtMs: number;
}

export async function sendLiveRoomRtcSignal(params: {
  roomId: string;
  fromUid: string;
  toUid: string;
  streamRole: 'host' | 'guest';
  kind: 'offer' | 'answer' | 'ice' | 'hangup';
  sdpType?: string;
  sdp?: string;
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const cleanFrom = sanitizeStudioId(params.fromUid);
  const cleanTo = sanitizeStudioId(params.toUid);
  const signalId = `sig_${cleanFrom.slice(0, 8)}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
  const path = `liveRooms/${cleanRoomId}/rtcSignals/${signalId}`;
  const payload: Record<string, unknown> = {
    signalId,
    fromUid: cleanFrom,
    toUid: cleanTo,
    streamRole: params.streamRole,
    kind: params.kind,
    createdAtMs: Math.trunc(Date.now()),
    createdAt: serverTimestamp(),
  };
  if (params.sdpType) payload.sdpType = params.sdpType.slice(0, 16);
  if (params.sdp) payload.sdp = params.sdp.slice(0, 24000);
  if (params.candidate) payload.candidate = params.candidate.slice(0, 2000);
  if (params.sdpMid) payload.sdpMid = params.sdpMid.slice(0, 64);
  if (typeof params.sdpMLineIndex === 'number' && Number.isFinite(params.sdpMLineIndex)) {
    payload.sdpMLineIndex = Math.max(-1, Math.min(32, Math.trunc(params.sdpMLineIndex)));
  }
  try {
    await setDoc(doc(db, 'liveRooms', cleanRoomId, 'rtcSignals', signalId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToIncomingLiveRoomRtcSignals(
  roomId: string,
  myUid: string,
  onSignals: (signals: LiveRoomRtcSignalRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanRoomId = sanitizeStudioId(roomId);
  const path = `liveRooms/${cleanRoomId}/rtcSignals`;
  const q = query(
    collection(db, 'liveRooms', cleanRoomId, 'rtcSignals'),
    where('toUid', '==', myUid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: LiveRoomRtcSignalRecord[] = snap.docs
        .map((d): LiveRoomRtcSignalRecord => {
          const data = d.data() as Record<string, unknown>;
          const streamRole: LiveRoomRtcSignalRecord['streamRole'] =
            data.streamRole === 'host' ? 'host' : 'guest';
          const kind: LiveRoomRtcSignalRecord['kind'] =
            data.kind === 'offer' || data.kind === 'answer' || data.kind === 'hangup'
              ? data.kind
              : 'ice';
          return {
            signalId: String(data.signalId || d.id),
            fromUid: String(data.fromUid || ''),
            toUid: String(data.toUid || ''),
            streamRole,
            kind,
            sdpType: typeof data.sdpType === 'string' ? data.sdpType : undefined,
            sdp: typeof data.sdp === 'string' ? data.sdp : undefined,
            candidate: typeof data.candidate === 'string' ? data.candidate : undefined,
            sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : undefined,
            sdpMLineIndex:
              typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : undefined,
            createdAtMs: Math.trunc(Number(data.createdAtMs || Date.now())),
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onSignals(list);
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

export async function deleteLiveRoomRtcSignal(
  roomId: string,
  signalId: string
): Promise<void> {
  const cleanRoomId = sanitizeStudioId(roomId);
  const cleanSignalId = sanitizeStudioId(signalId);
  try {
    await deleteDoc(doc(db, 'liveRooms', cleanRoomId, 'rtcSignals', cleanSignalId));
  } catch {
    // non-blocking cleanup
  }
}

// =====================================================================
// PRIVATE ROOM ACCESS GRANTS (/liveRooms/{roomId}/accessGrants/{uid})
// =====================================================================

export function subscribeToMyPrivateRoomAccess(
  roomId: string,
  uid: string,
  onGranted: (granted: boolean) => void
): Unsubscribe {
  const cleanRoomId = sanitizeStudioId(roomId);
  return onSnapshot(
    doc(db, 'liveRooms', cleanRoomId, 'accessGrants', uid),
    (snap) => {
      onGranted(snap.exists());
    },
    () => {
      onGranted(false);
    }
  );
}

export function subscribeToRoomAccessGrants(
  roomId: string,
  onGrants: (grants: LiveRoomAccessGrantRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cleanRoomId = sanitizeStudioId(roomId);
  const path = `liveRooms/${cleanRoomId}/accessGrants`;
  const q = query(collection(db, 'liveRooms', cleanRoomId, 'accessGrants'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          grantUid: String(data.grantUid || d.id),
          grantedByHostUid: String(data.grantedByHostUid || ''),
          displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
          createdAtMs: Math.trunc(Number(data.createdAtMs || Date.now())),
        } satisfies LiveRoomAccessGrantRecord;
      });
      onGrants(items);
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

export async function grantPrivateRoomAccess(params: {
  roomId: string;
  grantUid: string;
  grantedByHostUid: string;
  displayName?: string;
}): Promise<void> {
  const cleanRoomId = sanitizeStudioId(params.roomId);
  const cleanGrantUid = sanitizeStudioId(params.grantUid);
  const path = `liveRooms/${cleanRoomId}/accessGrants/${cleanGrantUid}`;
  const cleanName = (params.displayName || '').trim().slice(0, 80);
  try {
    await setDoc(doc(db, 'liveRooms', cleanRoomId, 'accessGrants', cleanGrantUid), {
      grantUid: cleanGrantUid,
      grantedByHostUid: params.grantedByHostUid,
      ...(cleanName ? { displayName: cleanName } : {}),
      createdAtMs: Math.trunc(Date.now()),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokePrivateRoomAccess(
  roomId: string,
  grantUid: string
): Promise<void> {
  const cleanRoomId = sanitizeStudioId(roomId);
  const cleanGrantUid = sanitizeStudioId(grantUid);
  const path = `liveRooms/${cleanRoomId}/accessGrants/${cleanGrantUid}`;
  try {
    await deleteDoc(doc(db, 'liveRooms', cleanRoomId, 'accessGrants', cleanGrantUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

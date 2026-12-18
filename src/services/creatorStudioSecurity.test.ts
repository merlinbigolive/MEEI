import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getRtcConfigDiagnostics,
  isRtcConfigured,
  normalizeRtcProvider,
} from './creatorStudioRtc';
import {
  STARTER_DIAMOND_ALLOCATION,
  computePkScoresFromGiftEvents,
  computeTopSupportersFromEvents,
  determinePkWinner,
  sanitizeStudioId,
  toRoomGiftOverlayEvent,
  type CreatorStudioRoomGiftEventRecord,
} from './creatorStudioService';

const rootDir = process.cwd();
const firestoreRules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
const storageRules = fs.readFileSync(path.join(rootDir, 'storage.rules'), 'utf8');
const blueprintRaw = fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8');
const envExample = fs.readFileSync(path.join(rootDir, '.env.example'), 'utf8');

function extractRuleBlock(source: string, marker: string): string {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Expected marker not found: ${marker}`);
  const headerLineEnd = source.indexOf('\n', start);
  const openBracePos =
    headerLineEnd === -1
      ? source.indexOf('{', start + marker.length)
      : source.lastIndexOf('{', headerLineEnd);
  assert.notEqual(openBracePos, -1, `Expected opening brace for ${marker}`);
  let depth = 0;
  for (let i = openBracePos; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(start, i + 1);
      }
    }
  }
  throw new Error(`Unclosed rule block for ${marker}`);
}

let passed = 0;
function test(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// ---------------------------------------------------------------------------
// 1. FIRESTORE RULES — DIRTY DOZEN & CREATOR STUDIO HARDENING
// ---------------------------------------------------------------------------

test('Global default-deny safety net present and no undefined isAuthenticated() calls', () => {
  assert.match(firestoreRules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  const codeWithoutComments = firestoreRules.replace(/\/\/.*$/gm, '');
  assert.equal(
    /\bisAuthenticated\s*\(/.test(codeWithoutComments),
    false,
    'Undefined isAuthenticated() function call must not appear in firestore.rules'
  );
});

test('No non-catalog collection allows "allow list: if true" and no read/delete uses incoming()', () => {
  const lines = firestoreRules.split('\n');
  lines.forEach((line, idx) => {
    if (/allow\s+list\s*:\s*if\s+true\s*;/.test(line)) {
      const prevContext = lines.slice(Math.max(0, idx - 4), idx + 1).join('\n');
      assert.match(
        prevContext,
        /match \/virtual_gifts\/\{giftId\}/,
        `Unexpected unrestricted allow list: if true near line ${idx + 1}: ${line}`
      );
    }
  });
  const readDeleteLines = lines.filter((line) =>
    /^\s*allow\s+(get|list|read|delete)\b/.test(line)
  );
  for (const line of readDeleteLines) {
    assert.equal(
      /incoming\(\)|request\.resource/.test(line),
      false,
      `Read/delete rule must not reference request.resource/incoming(): ${line}`
    );
  }
});

test('Wallets rule preserves one-time 2500 starter Diamonds & spend-only update without Beans minting', () => {
  const walletBlock = extractRuleBlock(firestoreRules, 'match /wallets/{userId}');
  assert.match(walletBlock, /incoming\(\)\.diamondBalance == 2500/);
  assert.match(walletBlock, /incoming\(\)\.beansBalance == 0/);
  assert.match(walletBlock, /incoming\(\)\.diamondBalance <= existing\(\)\.diamondBalance/);
  assert.match(walletBlock, /incoming\(\)\.beansBalance == existing\(\)\.beansBalance/);
  assert.match(walletBlock, /allow delete: if isValidId\(userId\) && isMainAdmin\(\);/);
});

test('Creator Studio gift transactions validate catalog, active liveRoom, and atomic getAfter() debit', () => {
  const txBlock = extractRuleBlock(firestoreRules, 'match /creatorStudioGiftTransactions/{txId}');
  assert.match(txBlock, /virtual_gifts\/\$\(incoming\(\)\.giftId\)/);
  assert.match(txBlock, /\.data\.isActive == true/);
  assert.match(txBlock, /incoming\(\)\.diamondPrice == get\(/);
  assert.match(txBlock, /incoming\(\)\.beansReward == get\(/);
  assert.match(txBlock, /incoming\(\)\.diamondsSpent == incoming\(\)\.diamondPrice \* incoming\(\)\.qty/);
  assert.match(txBlock, /liveRooms\/\$\(incoming\(\)\.roomId\)/);
  assert.match(txBlock, /\.data\.status == 'live'/);
  assert.match(txBlock, /hasLiveRoomAccess\(incoming\(\)\.roomId\)/);
  assert.match(txBlock, /getAfter\(\/databases\/\$\(database\)\/documents\/wallets\/\$\(request\.auth\.uid\)\)\.data\.diamondBalance/);
  assert.match(txBlock, /allow update, delete: if false;/);
});

test('Creator Studio room gift events require atomic existsAfter() and field match on gift transaction', () => {
  const eventBlock = extractRuleBlock(firestoreRules, 'match /creatorStudioRoomGiftEvents/{eventId}');
  assert.match(eventBlock, /existsAfter\(\/databases\/\$\(database\)\/documents\/creatorStudioGiftTransactions\/\$\(incoming\(\)\.txId\)\)/);
  assert.match(eventBlock, /getAfter\(\/databases\/\$\(database\)\/documents\/creatorStudioGiftTransactions\/\$\(incoming\(\)\.txId\)\)\.data\.diamondsSpent == incoming\(\)\.diamondsSpent/);
  assert.match(eventBlock, /getAfter\(\/databases\/\$\(database\)\/documents\/creatorStudioGiftTransactions\/\$\(incoming\(\)\.txId\)\)\.data\.beansEarned == incoming\(\)\.beansEarned/);
  assert.match(eventBlock, /hasLiveRoomAccess\(existing\(\)\.roomId\)/);
  assert.match(eventBlock, /allow update, delete: if false;/);
});

test('PK invites rule locks fromScore/toScore against client tampering on both create & update', () => {
  const pkBlock = extractRuleBlock(firestoreRules, 'match /pkInvites/{inviteId}');
  assert.match(pkBlock, /incoming\(\)\.fromScore == 0/);
  assert.match(pkBlock, /incoming\(\)\.toScore == 0/);
  assert.match(pkBlock, /incoming\(\)\.fromScore == existing\(\)\.fromScore/);
  assert.match(pkBlock, /incoming\(\)\.toScore == existing\(\)\.toScore/);
  assert.match(pkBlock, /'status',\s*'expiresAtMs',\s*'updatedAt'/);
});

test('LiveRooms enforces private room accessGrants, presence ownership, 0..11 seat governance, and RTC signaling', () => {
  const liveRoomsBlock = extractRuleBlock(firestoreRules, 'match /liveRooms/{roomId}');
  assert.match(liveRoomsBlock, /accessGrants\/\$\(request\.auth\.uid\)/);
  assert.match(liveRoomsBlock, /match \/presence\/\{participantUid\}/);
  assert.match(liveRoomsBlock, /match \/seats\/\{seatIndex\}/);
  assert.match(liveRoomsBlock, /seatIndex\.matches\('\^\(\[0-9\]\|1\[01\]\)\$'\)/);
  assert.match(liveRoomsBlock, /match \/rtcSignals\/\{signalId\}/);
  assert.match(liveRoomsBlock, /isValidLiveRoomRtcSignal\(incoming\(\), signalId\)/);
  assert.match(liveRoomsBlock, /match \/accessGrants\/\{grantUid\}/);
  assert.match(liveRoomsBlock, /allow delete: if false;/);
});

// ---------------------------------------------------------------------------
// 2. STORAGE RULES & BLUEPRINT & ENV
// ---------------------------------------------------------------------------

test('Storage rules have default deny and scope user_posts, creator_studio_media, virtual_gifts', () => {
  assert.match(storageRules, /match \/\{allPaths=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(storageRules, /match \/user_posts\/\{uid\}\/\{allSubpaths=\*\*\}/);
  assert.match(storageRules, /match \/creator_studio_media\/\{uid\}\/\{fileName\}/);
  assert.match(storageRules, /match \/virtual_gifts\/\{allSubpaths=\*\*\}/);
  assert.match(storageRules, /match \/live_event_banners\/\{allSubpaths=\*\*\}/);
});

test('firebase-blueprint.json includes Phase 2 Creator Studio and Solo Live RTC/seat entities', () => {
  const bp = JSON.parse(blueprintRaw) as {
    entities?: Record<string, { properties?: Record<string, unknown> }>;
    firestore?: Record<string, unknown>;
  };
  assert.ok(bp.entities?.CreatorStudioGiftTransaction);
  assert.ok(bp.entities?.CreatorStudioRoomGiftEvent);
  assert.ok(bp.entities?.LiveRoomPresence);
  assert.ok(bp.entities?.LiveRoomSeat);
  assert.ok(bp.entities?.LiveRoomSeat?.properties?.cameraOn);
  assert.ok(bp.entities?.LiveRoomSeat?.properties?.cameraFacing);
  assert.ok(bp.entities?.LiveRoomRtcSignal);
  assert.ok(bp.entities?.LiveRoomAccessGrant);
  assert.ok(bp.firestore?.['/creatorStudioGiftTransactions/{txId}']);
  assert.ok(bp.firestore?.['/creatorStudioRoomGiftEvents/{eventId}']);
  assert.ok(bp.firestore?.['/liveRooms/{roomId}/presence/{participantUid}']);
  assert.ok(bp.firestore?.['/liveRooms/{roomId}/seats/{seatIndex}']);
  assert.ok(bp.firestore?.['/liveRooms/{roomId}/rtcSignals/{signalId}']);
  assert.ok(bp.firestore?.['/liveRooms/{roomId}/accessGrants/{grantUid}']);
});

test('.env.example documents VITE_RTC_PROVIDER and VITE_RTC_TOKEN_ENDPOINT cleanly without secrets', () => {
  assert.match(envExample, /VITE_RTC_PROVIDER=""/);
  assert.match(envExample, /VITE_RTC_TOKEN_ENDPOINT=""/);
  assert.equal(/BEGIN PRIVATE KEY|AIza[0-9A-Za-z_-]{20,}/.test(envExample), false);
});

// ---------------------------------------------------------------------------
// 3. CREATOR STUDIO PURE SERVICE & RTC DIAGNOSTIC LOGIC
// ---------------------------------------------------------------------------

test('Starter Diamond constant preserves exact 2,500 policy and sanitizeStudioId guards Firestore IDs', () => {
  assert.equal(STARTER_DIAMOND_ALLOCATION, 2500);
  assert.equal(sanitizeStudioId('room-abc_123'), 'room-abc_123');
  assert.equal(sanitizeStudioId('a/../b!@#', 'fallback_room'), 'a____b___');
  assert.equal(sanitizeStudioId('', 'fallback_room'), 'fallback_room');
});

test('computeTopSupportersFromEvents aggregates & sorts top gifters accurately', () => {
  const sample: CreatorStudioRoomGiftEventRecord[] = [
    {
      eventId: 'e1',
      txId: 't1',
      roomId: 'room1',
      isPrivateRoom: false,
      senderUid: 'u1',
      senderName: 'Riya',
      hostUid: 'h1',
      hostName: 'Host',
      giftId: 'rose',
      giftName: 'Rose',
      thumbnailUrl: '',
      animationType: 'none',
      durationSeconds: 3,
      qty: 2,
      diamondsSpent: 20,
      beansEarned: 10,
      createdAtMs: 1000,
    },
    {
      eventId: 'e2',
      txId: 't2',
      roomId: 'room1',
      isPrivateRoom: false,
      senderUid: 'u2',
      senderName: 'Aarav',
      hostUid: 'h1',
      hostName: 'Host',
      giftId: 'crown',
      giftName: 'Crown',
      thumbnailUrl: '',
      animationType: 'lottie',
      durationSeconds: 5,
      qty: 1,
      diamondsSpent: 500,
      beansEarned: 250,
      createdAtMs: 2000,
    },
    {
      eventId: 'e3',
      txId: 't3',
      roomId: 'room1',
      isPrivateRoom: false,
      senderUid: 'u1',
      senderName: 'Riya',
      hostUid: 'h1',
      hostName: 'Host',
      giftId: 'dragon',
      giftName: 'Dragon',
      thumbnailUrl: '',
      animationType: 'mp4',
      durationSeconds: 8,
      qty: 1,
      diamondsSpent: 1000,
      beansEarned: 600,
      createdAtMs: 3000,
    },
  ];

  const top = computeTopSupportersFromEvents(sample, 5);
  assert.equal(top.length, 2);
  assert.equal(top[0].uid, 'u1');
  assert.equal(top[0].totalBeans, 610);
  assert.equal(top[0].totalDiamonds, 1020);
  assert.equal(top[0].lastGiftName, 'Dragon');
  assert.equal(top[1].uid, 'u2');
  assert.equal(top[1].totalBeans, 250);

  const mapped = toRoomGiftOverlayEvent(sample[1]);
  assert.equal(mapped.roomType, 'creator_studio');
  assert.equal(mapped.giftName, 'Crown');
  assert.equal(mapped.beansEarned, 250);
});

test('computePkScoresFromGiftEvents and determinePkWinner derive deterministic PK results', () => {
  const events: CreatorStudioRoomGiftEventRecord[] = [
    {
      eventId: 'pe0',
      txId: 'pt0',
      roomId: 'roomA',
      isPrivateRoom: false,
      senderUid: 's1',
      senderName: 'Fan',
      hostUid: 'hostA',
      hostName: 'Alpha',
      giftId: 'g1',
      giftName: 'Rose',
      thumbnailUrl: '',
      animationType: 'none',
      durationSeconds: 3,
      qty: 1,
      diamondsSpent: 100,
      beansEarned: 80,
      pkInviteId: 'pk1',
      pkSide: 'left',
      createdAtMs: 900, // before PK start -> must ignore
    },
    {
      eventId: 'pe1',
      txId: 'pt1',
      roomId: 'roomA',
      isPrivateRoom: false,
      senderUid: 's1',
      senderName: 'Fan',
      hostUid: 'hostA',
      hostName: 'Alpha',
      giftId: 'g1',
      giftName: 'Rose',
      thumbnailUrl: '',
      animationType: 'none',
      durationSeconds: 3,
      qty: 2,
      diamondsSpent: 200,
      beansEarned: 150,
      pkInviteId: 'pk1',
      pkSide: 'left',
      createdAtMs: 1200,
    },
    {
      eventId: 'pe2',
      txId: 'pt2',
      roomId: 'roomA',
      isPrivateRoom: false,
      senderUid: 's2',
      senderName: 'Fan2',
      hostUid: 'hostB',
      hostName: 'Beta',
      giftId: 'g2',
      giftName: 'Car',
      thumbnailUrl: '',
      animationType: 'webp',
      durationSeconds: 6,
      qty: 1,
      diamondsSpent: 400,
      beansEarned: 300,
      pkInviteId: 'pk1',
      pkSide: 'right',
      createdAtMs: 1500,
    },
  ];

  const scores = computePkScoresFromGiftEvents({
    events,
    pkInviteId: 'pk1',
    pkStartedAtMs: 1000,
    leftHostUids: ['hostA'],
    rightHostUids: ['hostB'],
  });
  assert.deepEqual(scores, { leftScore: 150, rightScore: 300 });

  assert.deepEqual(
    determinePkWinner({
      leftScore: scores.leftScore,
      rightScore: scores.rightScore,
      leftName: 'Alpha',
      rightName: 'Beta',
    }),
    { outcome: 'right_win', winnerName: 'Beta', marginBeans: 150 }
  );

  assert.deepEqual(
    determinePkWinner({
      leftScore: 200,
      rightScore: 200,
      leftName: 'Alpha',
      rightName: 'Beta',
    }),
    { outcome: 'draw', winnerName: null, marginBeans: 0 }
  );
});

test('RTC readiness diagnostics honestly reflect Starter Tier vs configured SFU', () => {
  assert.equal(normalizeRtcProvider('LiveKit'), 'livekit');
  assert.equal(normalizeRtcProvider('AGORA'), 'agora');
  assert.equal(normalizeRtcProvider('custom_fake'), 'none');
  assert.equal(isRtcConfigured({}), false);
  assert.equal(isRtcConfigured({ VITE_RTC_PROVIDER: 'livekit', VITE_RTC_TOKEN_ENDPOINT: '' }), false);
  assert.equal(
    isRtcConfigured({
      VITE_RTC_PROVIDER: 'livekit',
      VITE_RTC_TOKEN_ENDPOINT: 'https://rtc.example.com/token',
    }),
    true
  );

  const unconfigured = getRtcConfigDiagnostics({});
  assert.equal(unconfigured.rtcReadyForMultiViewer, false);
  assert.match(unconfigured.statusBadge, /RTC Server Needed/);

  const configured = getRtcConfigDiagnostics({
    VITE_RTC_PROVIDER: 'agora',
    VITE_RTC_TOKEN_ENDPOINT: 'https://rtc.example.com/token',
  });
  assert.equal(configured.rtcReadyForMultiViewer, true);
  assert.match(configured.statusBadge, /AGORA/);
});

console.log(`\nAll ${passed} Creator Studio security & logic checks passed.`);

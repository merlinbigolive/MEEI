# MEEi Creator Studio — Phase 2 Security Specification (Starter Tier)

**Target Project**: `stoked-answer-t7jcg` (Google AI Studio Starter Tier · No Blaze / No Cloud Functions / No Admin SDK DB writes)
**Scope**: MEEi Creator Studio (`src/components/MeeiCreatorStudio.tsx`), `src/services/creatorStudioService.ts`, `firestore.rules`, `storage.rules`, `firebase-blueprint.json`.

---

## 1. Roles & Trust Boundaries
- **Main Admin** (`isMainAdmin()`): Verified email `ashiamdutta1@gmail.com` only. Controls `virtual_gifts` catalog, SA Master controls, moderation, and arbitrary wallet adjustments.
- **Verified Adult Host / Viewer** (`isVerified() && isAdult18Plus()`): Signed-in Firebase Auth user with `email_verified == true` and confirmed `userPrivacy/{uid}` (`verifiedAge >= 18 && age18Confirmed == true`), or Main Admin.
- **Room Host**: Authenticated creator where `liveRooms/{roomId}.hostUid == request.auth.uid`.
- **Private Room Authorized Viewer**: `hostUid`, `isMainAdmin()`, or holder of `/liveRooms/{roomId}/accessGrants/{request.auth.uid}`.
- **Untrusted Client**: All client timestamps (`updatedAtMs`, `createdAtMs`) and client-supplied prices/rewards are untrusted for billing or scoring. Only `request.time`, authoritative catalog lookups (`virtual_gifts/{giftId}`), immutable ledgers, and atomic `getAfter()` checks enforce economy invariants.

---

## 2. Core Economy & Room Security Invariants
1. **One-Time Starter Diamonds (`wallets/{uid}`)**:
   - Creation allowed **once** by `isOwner(uid) && isVerified()`, locked strictly to `diamondBalance == 2500` and `beansBalance == 0` with `updatedAt == request.time`.
   - Owner `update` may ONLY decrease/maintain `diamondBalance <= existing().diamondBalance` and keep `beansBalance == existing().beansBalance`. Self-recharge / arbitrary Diamond minting is **DENIED**.
   - Third-party writes to another user's `wallets/{uid}` (`beansBalance` or `diamondBalance`) are **DENIED** (unless `isMainAdmin()`).
2. **Atomic Creator Studio Gift Transactions (`creatorStudioGiftTransactions/{txId}` + `creatorStudioRoomGiftEvents/{eventId}`)**:
   - Separated cleanly from legacy `MeeiLiveView.tsx` (`gift_transactions`/`roomGiftEvents`) so protected live views remain untouched.
   - `creatorStudioGiftTransactions/{txId}` requires active `virtual_gifts/{giftId}` catalog match (`diamondPrice`, `beansReward`, `diamondsSpent == diamondPrice * qty`, `beansEarned == beansReward * qty`), active `liveRooms/{roomId}`, `senderUid == request.auth.uid`, and `getAfter(wallets/{senderUid}).diamondBalance == get(wallets/{senderUid}).diamondBalance - diamondsSpent` (when `diamondsSpent > 0`). Immutable (`update, delete: false`).
   - `creatorStudioRoomGiftEvents/{eventId}` requires `existsAfter(creatorStudioGiftTransactions/{txId})` with exact field parity and `isPrivateRoom` flag matching host room privacy. Immutable (`update, delete: false`).
3. **Zero Fake PK Scores (`pkInvites/{inviteId}`)**:
   - `fromScore` and `toScore` are REMOVED from client `affectedKeys().hasOnly(...)` on update.
   - Status transitions strictly constrained: `pending -> accepted|declined` (`toUid` accepts/declines; `fromUid` cancels via `declined`), `accepted -> ended` (participants only).
   - Live PK scores in Creator Studio UI are derived strictly from verified `creatorStudioRoomGiftEvents` matched to active PK window & participants.
4. **Live Room Integrity & Private Access (`/liveRooms/{roomId}`)**:
   - Removed public `viewerCount`/`giftPool` overwrite rule (`L1097–1106`). Only `hostUid` or scoped Admin moderation may update room metadata.
   - Private room reads (`get`), chat (`messages`), `presence`, `seats`, and gift events require `hostUid`, `isMainAdmin()`, or host-issued `accessGrants/{request.auth.uid}`.
   - Host cannot overwrite another host's `presence/{participantUid}` (`isOwner(participantUid)` on create/update).
5. **Untouched Conflict Documentation**:
   - Legacy `MeeiLiveView.tsx` (`sendVirtualGiftTransaction`) and `src/App.tsx` (`creditWalletDiamonds`) remain untouched by explicit Phase 2 directive. Any client-side `creditWalletDiamonds` call outside Main Admin is rejected by hardened `wallets/{userId}` rules on Firestore Starter Tier and requires a verified server payment webhook (Blaze / Cloud Run / Stripe or Razorpay server verification) before client recharge can mint real Diamonds.

---

## 3. Dirty Dozen Security Test Matrix (12 Exploits Checked)

| # | Attack Vector / Payload | Expected Rule Outcome | Enforced By |
|---|------------------------|-----------------------|-------------|
| 1 | Unauthenticated user creates/reads `creatorStudioGiftTransactions` or `liveRooms` | **DENY** | `isVerified()`, `isSignedIn()`, global default-deny |
| 2 | User under 18 (`age18Confirmed == false`) tries to go live, send PK invite, or send Studio gift | **DENY** | `isAdult18Plus()` |
| 3 | User tries `wallets/{uid}` create with `diamondBalance: 999999` or `beansBalance: 50000` | **DENY** | `incoming().diamondBalance == 2500 && incoming().beansBalance == 0` |
| 4 | Owner tries `wallets/{uid}` update to increment own `diamondBalance` or `beansBalance` | **DENY** | `incoming().diamondBalance <= existing().diamondBalance && incoming().beansBalance == existing().beansBalance` |
| 5 | Third party tries `wallets/{hostUid}` update to add `beansBalance` directly | **DENY** | Removed third-party `beansBalance >= existing().beansBalance` loophole |
| 6 | Spoofed gift price (`diamondPrice: 1` for a 5000-diamond gift) or `qty: -10` / `qty: 10000` | **DENY** | `get(virtual_gifts/$(giftId))` exact match + `1 <= qty <= 999` |
| 7 | Forged `creatorStudioGiftTransactions` without deducting `wallets/{senderUid}` in same transaction | **DENY** | `getAfter(wallets/$(request.auth.uid)).data.diamondBalance == prev - diamondsSpent` |
| 8 | Forged `creatorStudioRoomGiftEvents` without atomic `creatorStudioGiftTransactions` | **DENY** | `existsAfter(creatorStudioGiftTransactions/$(incoming().txId))` + field parity |
| 9 | Forged `pkInvites/{id}` update altering `fromScore` or `toScore` | **DENY** | `affectedKeys().hasOnly(['status', 'expiresAtMs', 'updatedAt'])` |
| 10 | Random viewer modifying `liveRooms/{roomId}.viewerCount` or `giftPool` directly | **DENY** | Removed public update branch on `liveRooms/{roomId}` |
| 11 | Unauthorized user reading/posting chat or claiming seat inside a `isPrivate == true` room without host `accessGrant` | **DENY** | `exists(/liveRooms/$(roomId)/accessGrants/$(request.auth.uid))` |
| 12 | Upload non-image/oversized payload (`>10MB`) to `storage.rules` `creator_studio_media/{uid}/` or writing under another UID | **DENY** | `request.auth.uid == uid`, `email_verified`, `size < 10MB`, `contentType.matches('image/.*|video/.*')` |

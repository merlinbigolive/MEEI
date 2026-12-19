import React from 'react';
import {
  ArrowRight,
  Crown,
  Eye,
  Flame,
  Gift,
  Menu,
  MicOff,
  RotateCcw,
  Send,
  Smile,
  UserPlus,
  X,
} from 'lucide-react';
import { PkDragonCanvas, PkDragonFireMode } from './PkDragonCanvas';
import { StudioAvatar } from './StudioAvatar';
import { PkParticipant, STUDIO_QUICK_EMOJIS, UnifiedFlowScreen } from './studioTypes';

export interface PkResultState {
  outcome: 'left_win' | 'right_win' | 'draw';
  winnerName: string | null;
  marginBeans: number;
  leftScore: number;
  rightScore: number;
  finalizedAtMs: number;
}

interface ChatFeedItem {
  id: string;
  sender: string;
  text: string;
  highlight?: boolean;
}

interface PkBattleStageProps {
  isLightMode: boolean;
  flowScreen: UnifiedFlowScreen;
  onSwitchFlow: (target: UnifiedFlowScreen) => void;
  onExit: () => void;
  // Host header info
  hostName: string;
  hostAvatar: string;
  isHostFollowed: boolean;
  onToggleHostFollow: () => void;
  top3Circles: Array<{ uid: string; name: string; avatar: string }>;
  viewersTotalCount: number;
  onOpenViewers: () => void;
  // Room info
  displayRoomTitle: string;
  activeCategory: string;
  pkModeLabel: string;
  // Video / Stream props
  realCamReady: boolean;
  cameraEnabled: boolean;
  cameraFacing: 'user' | 'environment';
  combinedCameraFilterCss: string;
  activeStream: MediaStream | null;
  leftFallbackImg: string;
  rightParticipant?: PkParticipant;
  rightFallbackImg: string;
  micMuted: boolean;
  // PK Timer, Scores & Result
  pkSecRemaining: number;
  pkRunning: boolean;
  leftScore: number;
  rightScore: number;
  pkResult: PkResultState | null;
  onRematchPk: () => void;
  onEndPkBattle: () => void;
  // Chat & Input
  combinedMessages: ChatFeedItem[];
  chatRef: React.RefObject<HTMLDivElement | null>;
  onChatScroll: () => void;
  showJumpBtn: boolean;
  onJumpToBottom: () => void;
  commentInput: string;
  onChangeCommentInput: (val: string) => void;
  emojiOpen: boolean;
  onToggleEmojiOpen: () => void;
  onCloseEmoji: () => void;
  onSubmitComment: (e: React.FormEvent) => void;
  // Bottom Bar Controls
  onOpenMenu: () => void;
  unreadInboxCount: number;
  onActionGuest: () => void;
  guestPendingCount: number;
  viewerJoinedLive: boolean;
  onOpenPkSheet: () => void;
  onOpenGiftSheet: () => void;
}

export const PkBattleStage: React.FC<PkBattleStageProps> = ({
  isLightMode,
  flowScreen,
  onSwitchFlow,
  onExit,
  hostName,
  hostAvatar,
  isHostFollowed,
  onToggleHostFollow,
  top3Circles,
  viewersTotalCount,
  onOpenViewers,
  displayRoomTitle,
  activeCategory,
  pkModeLabel,
  realCamReady,
  cameraEnabled,
  cameraFacing,
  combinedCameraFilterCss,
  activeStream,
  leftFallbackImg,
  rightParticipant,
  rightFallbackImg,
  micMuted,
  pkSecRemaining,
  pkRunning,
  leftScore,
  rightScore,
  pkResult,
  onRematchPk,
  onEndPkBattle,
  combinedMessages,
  chatRef,
  onChatScroll,
  showJumpBtn,
  onJumpToBottom,
  commentInput,
  onChangeCommentInput,
  emojiOpen,
  onToggleEmojiOpen,
  onCloseEmoji,
  onSubmitComment,
  onOpenMenu,
  unreadInboxCount,
  onActionGuest,
  guestPendingCount,
  viewerJoinedLive,
  onOpenPkSheet,
  onOpenGiftSheet,
}) => {
  const minStr = String(Math.floor(Math.max(0, pkSecRemaining) / 60)).padStart(2, '0');
  const secStr = String(Math.max(0, pkSecRemaining) % 60).padStart(2, '0');

  const isFinal15s = !pkResult && pkSecRemaining >= 1 && pkSecRemaining <= 15;
  const losingSide: 'left' | 'right' | null = pkResult
    ? pkResult.outcome === 'left_win'
      ? 'right'
      : pkResult.outcome === 'right_win'
        ? 'left'
        : null
    : null;

  const leftDragonFireMode: PkDragonFireMode = pkResult
    ? losingSide === 'left'
      ? 'attack'
      : 'calm'
    : 'gentle';
  const rightDragonFireMode: PkDragonFireMode = pkResult
    ? losingSide === 'right'
      ? 'attack'
      : 'calm'
    : 'gentle';

  const totalScore = Math.max(1, leftScore + rightScore);
  const leftBarPct =
    leftScore === 0 && rightScore === 0
      ? 50
      : Math.max(14, Math.min(86, Math.round((leftScore / totalScore) * 100)));

  const rightName = rightParticipant?.name || 'Opponent';
  const rightImg = rightParticipant?.photo || rightParticipant?.avatar || rightFallbackImg;
  const rightMuted = Boolean(rightParticipant?.muted);

  // Strict Dual-Theme Tokens (Espresso Gold vs Gala Gold Lite)
  const shellStyle: React.CSSProperties = isLightMode
    ? {
        background:
          'linear-gradient(180deg, #FDF6E8 0%, #FBF8F3 50%, #F2E9DA 100%)',
        color: '#1B1410',
      }
    : {
        background:
          'linear-gradient(180deg, #1A100A 0%, #120B07 52%, #0C0704 100%)',
        color: '#FAF7F2',
      };

  const hudSurfaceCls = isLightMode
    ? 'bg-white/88 backdrop-blur-md border border-[#B8862D]/35 text-[#1B1410] shadow-sm'
    : 'bg-[#21150E]/86 backdrop-blur-md border border-[#E6B84C]/35 text-[#FAF7F2] shadow-lg';

  const secondaryBtnCls = isLightMode
    ? 'bg-[#FFFDF9] hover:bg-[#F3EDE3] text-[#1B1410] border border-[#B8862D]/40 shadow-sm'
    : 'bg-[#281910] hover:bg-[#352115] text-[#FBF6EF] border border-[#E6B84C]/38 shadow-sm';

  const chatMsgCls = isLightMode
    ? 'bg-white/90 border border-[#B8862D]/25 text-[#1B1410]'
    : 'bg-[#1D120C]/84 border border-[#E6B84C]/22 text-[#FAF7F2]';

  const chatHighlightCls = isLightMode
    ? 'bg-[#F8E9C8]/95 border border-[#B8862D]/45 text-[#1B1410]'
    : 'bg-[#2B1B11]/92 border border-[#F6D365]/42 text-[#FFFDF7]';

  return (
    <div
      data-pk-theme={isLightMode ? 'gala' : 'espresso'}
      style={shellStyle}
      className="relative z-20 flex-1 w-full h-full flex flex-col justify-between overflow-hidden pt-[max(env(safe-area-inset-top),0.45rem)] md:pt-7 pb-[max(env(safe-area-inset-bottom),0.45rem)]"
    >
      {/* =====================================================================
          1. COMPACT BIGO-STYLE TOP BAR (HOST, SUPPORTERS, VIEWERS, EXIT)
          ===================================================================== */}
      <header className="px-2.5 pt-0.5 pb-1 flex items-center justify-between gap-1.5 shrink-0">
        <div
          className={`flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-2xl min-w-0 ${hudSurfaceCls}`}
        >
          <div className="relative w-8 h-8 rounded-full avatar-gold-ring overflow-hidden shrink-0">
            <StudioAvatar
              src={hostAvatar}
              alt={hostName}
              fallbackLabel={hostName}
              className="w-full h-full rounded-full object-cover"
            />
          </div>
          <div className="min-w-0 flex flex-col">
            <span className="text-[11px] font-extrabold leading-tight truncate max-w-[105px]">
              {hostName}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <button
                type="button"
                onClick={onToggleHostFollow}
                className={`px-2 py-0.5 rounded-full text-[8.5px] font-extrabold leading-none cursor-pointer transition ${
                  isHostFollowed ? secondaryBtnCls : 'pill-gradient-active'
                }`}
              >
                {isHostFollowed ? 'Following ✓' : 'Follow'}
              </button>
              <span
                className={`text-[8.5px] font-bold truncate max-w-[58px] ${
                  isLightMode ? 'text-[#5C4C3E]' : 'text-[#D6C2AA]'
                }`}
              >
                {activeCategory}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {top3Circles.length > 0 && (
            <button
              type="button"
              onClick={onOpenViewers}
              className="flex items-center -space-x-1.5 cursor-pointer"
              title="Top Supporters"
            >
              {top3Circles.map((v) => (
                <StudioAvatar
                  key={v.uid}
                  src={v.avatar}
                  alt={v.name}
                  fallbackLabel={v.name}
                  className="w-6 h-6 rounded-full object-cover ring-[1.5px] ring-[#E6B84C]/65"
                />
              ))}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenViewers}
            className={`px-2 py-1 rounded-full text-[10px] font-mono-tabular font-extrabold flex items-center gap-1 cursor-pointer ${secondaryBtnCls}`}
          >
            <Eye className="w-3 h-3 text-[#D4AF37]" />
            <span>{viewersTotalCount.toLocaleString()}</span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchFlow(flowScreen === 'creator' ? 'viewer' : 'creator')}
            className="pill-gradient-active px-2 py-1 rounded-full text-[9px] font-extrabold flex items-center gap-0.5 shrink-0 cursor-pointer"
            title={flowScreen === 'creator' ? 'Switch to Viewer View' : 'Switch to Creator View'}
          >
            <span>{flowScreen === 'creator' ? 'Viewer' : 'Creator'}</span>
            <ArrowRight className="w-2.5 h-2.5" />
          </button>

          <button
            type="button"
            onClick={onExit}
            aria-label="Exit PK Live"
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${hudSurfaceCls}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* =====================================================================
          2. FULL-WIDTH PK TUG-OF-WAR PROGRESS BAR (STRICT GOLD/BRONZE PALETTE)
          ===================================================================== */}
      <div className="px-2 pb-1 shrink-0">
        <div
          className={`relative w-full h-5 rounded-full overflow-hidden flex items-center ${
            isLightMode
              ? 'border border-[#B8862D]/55 bg-[#EFE5D4] shadow-sm'
              : 'border border-[#E6B84C]/50 bg-[#1B110B] shadow-md'
          }`}
        >
          {/* Left Gold Bar */}
          <div
            className="h-full transition-all duration-300 ease-out flex items-center justify-start pl-2.5"
            style={{
              width: `${leftBarPct}%`,
              background: isLightMode
                ? 'linear-gradient(90deg, #B8862D 0%, #E6B84C 60%, #F6D365 100%)'
                : 'linear-gradient(90deg, #B97729 0%, #D4AF37 55%, #F6D365 100%)',
            }}
          >
            <span className="text-[10.5px] font-mono-tabular font-black text-[#1A0E07] drop-shadow-[0_1px_0_rgba(255,244,194,0.55)]">
              {leftScore.toLocaleString()}
            </span>
          </div>

          {/* Right Bronze-Espresso Gold Bar */}
          <div
            className="flex-1 h-full flex items-center justify-end pr-2.5"
            style={{
              background: isLightMode
                ? 'linear-gradient(90deg, #8A5A19 0%, #B8862D 100%)'
                : 'linear-gradient(90deg, #5C3612 0%, #8F581B 100%)',
            }}
          >
            <span className="text-[10.5px] font-mono-tabular font-black text-[#FFFDF7] drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              {rightScore.toLocaleString()}
            </span>
          </div>

          {/* Center Golden Clash Spark */}
          <div
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-5 flex items-center justify-center transition-all duration-300"
            style={{ left: `${leftBarPct}%` }}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#FFF7CC] shadow-[0_0_10px_#F6D365,0_0_16px_#D4AF37]" />
          </div>
        </div>
      </div>

      {/* =====================================================================
          3. DUAL EQUAL-SIZED PORTRAIT VIDEO WINDOWS + GOLDEN BORDERS + BLUE DRAGONS
          ===================================================================== */}
      <div className="relative px-1.5 shrink-0">
        <div className="relative grid grid-cols-2 gap-1.5 w-full h-[clamp(215px,41.5dvh,355px)] items-stretch">
          {/* ---------------- LEFT HOST WINDOW ---------------- */}
          <div className="pk-gold-window-frame relative w-full h-full rounded-[9px] overflow-hidden">
            {/* Inner Clipped Video Surface */}
            <div className="relative w-full h-full rounded-[7px] overflow-hidden bg-[#140C07]">
              {flowScreen === 'creator' && realCamReady && cameraEnabled && activeStream ? (
                <video
                  ref={(el) => {
                    if (el && el.srcObject !== activeStream) {
                      el.srcObject = activeStream;
                      void el.play().catch(() => {});
                    }
                  }}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover object-center"
                  style={{
                    transform: `scale(${cameraFacing === 'environment' ? 1 : -1}, 1)`,
                    filter: combinedCameraFilterCss,
                  }}
                />
              ) : (
                <img
                  src={leftFallbackImg}
                  alt={hostName}
                  className="w-full h-full object-cover object-center"
                />
              )}

              {/* Subtle Bottom Contrast Scrim */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/78 via-black/32 to-transparent" />

              {/* Bottom Left Host Label & Mic Status */}
              <div className="pointer-events-none absolute left-2 bottom-1.5 right-14 flex items-center gap-1 z-10">
                {micMuted && (
                  <span className="w-4 h-4 rounded-full bg-black/60 border border-white/25 flex items-center justify-center shrink-0">
                    <MicOff className="w-2.5 h-2.5 text-[#F6D365]" />
                  </span>
                )}
                <span className="text-[10px] font-extrabold text-[#FAF7F2] truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                  {hostName}
                </span>
              </div>

              {/* Bottom Right Score */}
              <div className="pointer-events-none absolute right-2 bottom-1.5 z-10">
                <span className="text-[11px] font-mono-tabular font-black text-[#F6D365] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {leftScore.toLocaleString()}
                </span>
              </div>

              {/* Post-PK Result Badge on Left Window */}
              {pkResult && (
                <div className="pointer-events-none absolute top-7 left-2 z-30">
                  {pkResult.outcome === 'left_win' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full pill-gradient-active text-[9.5px] font-black shadow-lg">
                      <Crown className="w-3 h-3" />
                      <span>WIN</span>
                    </span>
                  )}
                  {pkResult.outcome === 'right_win' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/75 border border-[#38BDF8]/70 text-[#BAE6FD] text-[9.5px] font-black shadow-lg">
                      <span>LOSE</span>
                    </span>
                  )}
                  {pkResult.outcome === 'draw' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 border border-[#F6D365]/60 text-[#F6D365] text-[9.5px] font-black">
                      <span>DRAW</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Metallic Blue Dragon + Gentle Fire / Losing Fire Attack */}
            <PkDragonCanvas
              direction={1}
              initialProgress={0.08}
              fireMode={leftDragonFireMode}
              activeMotion={pkRunning || Boolean(pkResult)}
              attackStartedAtMs={pkResult?.finalizedAtMs ?? null}
            />
          </div>

          {/* ---------------- RIGHT HOST WINDOW ---------------- */}
          <div className="pk-gold-window-frame relative w-full h-full rounded-[9px] overflow-hidden">
            {/* Inner Clipped Video Surface */}
            <div className="relative w-full h-full rounded-[7px] overflow-hidden bg-[#140C07]">
              <img
                src={rightImg}
                alt={rightName}
                className="w-full h-full object-cover object-center"
              />

              {/* Subtle Bottom Contrast Scrim */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/78 via-black/32 to-transparent" />

              {/* Bottom Left Opponent Label & Mic Status */}
              <div className="pointer-events-none absolute left-2 bottom-1.5 right-14 flex items-center gap-1 z-10">
                {rightMuted && (
                  <span className="w-4 h-4 rounded-full bg-black/60 border border-white/25 flex items-center justify-center shrink-0">
                    <MicOff className="w-2.5 h-2.5 text-[#F6D365]" />
                  </span>
                )}
                <span className="text-[10px] font-extrabold text-[#FAF7F2] truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                  {rightName}
                </span>
              </div>

              {/* Bottom Right Score */}
              <div className="pointer-events-none absolute right-2 bottom-1.5 z-10">
                <span className="text-[11px] font-mono-tabular font-black text-[#F6D365] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {rightScore.toLocaleString()}
                </span>
              </div>

              {/* Post-PK Result Badge on Right Window */}
              {pkResult && (
                <div className="pointer-events-none absolute top-7 right-2 z-30">
                  {pkResult.outcome === 'right_win' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full pill-gradient-active text-[9.5px] font-black shadow-lg">
                      <Crown className="w-3 h-3" />
                      <span>WIN</span>
                    </span>
                  )}
                  {pkResult.outcome === 'left_win' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/75 border border-[#38BDF8]/70 text-[#BAE6FD] text-[9.5px] font-black shadow-lg">
                      <span>LOSE</span>
                    </span>
                  )}
                  {pkResult.outcome === 'draw' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 border border-[#F6D365]/60 text-[#F6D365] text-[9.5px] font-black">
                      <span>DRAW</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Metallic Blue Dragon + Gentle Fire / Losing Fire Attack */}
            <PkDragonCanvas
              direction={-1}
              initialProgress={0.58}
              fireMode={rightDragonFireMode}
              activeMotion={pkRunning || Boolean(pkResult)}
              attackStartedAtMs={pkResult?.finalizedAtMs ?? null}
            />
          </div>

          {/* ---------------- TOP CENTER TIMER BADGE (STRADDLING SEAM LIKE BIGO) ---------------- */}
          <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-30 flex items-center">
            <div
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono-tabular font-black tracking-wide flex items-center gap-1 shadow-lg ${
                isLightMode
                  ? 'bg-[#1B1410]/88 text-[#F6D365] border border-[#E6B84C]/70'
                  : 'bg-[#120B07]/90 text-[#F6D365] border border-[#E6B84C]/75'
              }`}
            >
              <Flame className="w-2.5 h-2.5 text-[#F6D365]" />
              <span className="text-[#FFFDF7] font-extrabold">
                {pkModeLabel === 'OFFICIAL PK' ? 'OFFICIAL PK' : 'PK'}
              </span>
              <span>
                {pkResult
                  ? 'ENDED'
                  : !pkRunning && pkSecRemaining > 0
                    ? `${minStr}:${secStr} · PAUSED`
                    : `${minStr}:${secStr}`}
              </span>
            </div>
          </div>

          {/* ---------------- LAST 15 SECONDS LARGE BRIGHT YELLOW COUNTDOWN ---------------- */}
          {isFinal15s && (
            <div
              aria-live="assertive"
              className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center"
            >
              <div
                key={pkSecRemaining}
                className="pk-final-countdown-pop font-mono-tabular font-black text-[78px] sm:text-[90px] leading-none select-none"
                style={{
                  color: '#FFE600',
                  WebkitTextStroke: '2px rgba(120, 62, 0, 0.72)',
                  textShadow:
                    '0 0 18px rgba(255, 230, 0, 0.96), 0 0 38px rgba(250, 204, 21, 0.88), 0 6px 16px rgba(0, 0, 0, 0.85)',
                }}
              >
                {pkSecRemaining}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          4. COMPACT STAGE BANNER / POST-PK RESULT STRIP (BELOW WINDOWS)
          ===================================================================== */}
      <div className="px-2.5 pt-1.5 shrink-0">
        {pkResult ? (
          <div
            className={`px-3 py-1.5 rounded-2xl flex items-center justify-between gap-2 ${hudSurfaceCls}`}
          >
            <div className="min-w-0 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              <span className="text-[11px] font-extrabold truncate">
                {pkResult.outcome === 'draw'
                  ? `Draw · ${pkResult.leftScore.toLocaleString()} - ${pkResult.rightScore.toLocaleString()}`
                  : `${pkResult.winnerName} Wins (+${pkResult.marginBeans.toLocaleString()})`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRematchPk}
                className="pill-gradient-active px-2.5 py-1 rounded-full text-[9.5px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Rematch</span>
              </button>
              <button
                type="button"
                onClick={onEndPkBattle}
                className={`px-2.5 py-1 rounded-full text-[9.5px] font-extrabold cursor-pointer ${secondaryBtnCls}`}
              >
                Exit PK
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`px-3 py-1 rounded-full flex items-center justify-between gap-2 ${hudSurfaceCls}`}
          >
            <span className="text-[10px] font-bold truncate">
              {displayRoomTitle} · {pkModeLabel}
            </span>
            <button
              type="button"
              onClick={onOpenGiftSheet}
              className="text-[10px] font-extrabold text-[#D4AF37] shrink-0 cursor-pointer hover:underline"
            >
              Send Gifts →
            </button>
          </div>
        )}
      </div>

      {/* =====================================================================
          5. SCROLLABLE LIVE CHAT + FULL-CONTROL BOTTOM BAR (SAFE-AREA READY)
          ===================================================================== */}
      <div className="flex-1 min-h-0 flex flex-col justify-end px-2.5 pt-1.5 pb-1 gap-1.5 relative">
        {showJumpBtn && (
          <div className="flex items-center justify-end pr-4 shrink-0">
            <button
              type="button"
              onClick={onJumpToBottom}
              className="px-2.5 py-0.5 rounded-full pill-gradient-active text-[9.5px] font-extrabold shadow-lg cursor-pointer"
            >
              New messages ↓
            </button>
          </div>
        )}

        <div
          ref={chatRef}
          onScroll={onChatScroll}
          className="chat-permanent-scroll w-full flex-1 min-h-[72px] overflow-y-auto space-y-1.5 pr-4 flex flex-col"
        >
          <div className="mt-auto shrink-0" />
          {combinedMessages.map((m) => (
            <div
              key={m.id}
              className={`self-start max-w-[92%] px-3 py-1.5 rounded-2xl text-[11.5px] leading-snug shrink-0 ${
                m.highlight ? chatHighlightCls : chatMsgCls
              }`}
            >
              {m.highlight ? (
                <>
                  <span
                    className={`font-extrabold mr-1 ${
                      isLightMode ? 'text-[#85580D]' : 'text-[#F6D365]'
                    }`}
                  >
                    {m.sender}:
                  </span>
                  <span className={`font-extrabold ${isLightMode ? '' : 'text-white'}`}>
                    {m.text}
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`font-extrabold mr-1.5 ${
                      isLightMode ? 'text-[#9A6B1E]' : 'text-[#F4C96B]'
                    }`}
                  >
                    {m.sender}
                  </span>
                  <span className={`font-extrabold ${isLightMode ? '' : 'text-white'}`}>
                    {m.text}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>

        {emojiOpen && (
          <div
            className={`rounded-2xl p-2 shadow-2xl shrink-0 ${
              isLightMode
                ? 'bg-white border border-[#B8862D]/40 text-[#1B1410]'
                : 'sheet-surface border border-[#E6B84C]/40'
            }`}
          >
            <div className="flex items-center justify-between px-1 pb-1 border-b border-[#D6C2AA]/20">
              <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#D4AF37]">
                Quick Emojis
              </span>
              <button
                type="button"
                onClick={onCloseEmoji}
                className="text-xs font-extrabold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-10 gap-1 pt-1.5 text-center">
              {STUDIO_QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onChangeCommentInput(commentInput + emoji)}
                  className="p-1 rounded-lg hover:bg-[#E6B84C]/15 text-base leading-none transition cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
          <form
            onSubmit={onSubmitComment}
            className={`flex-1 min-w-0 flex items-center gap-1 pl-3 pr-1 py-1 rounded-full ${hudSurfaceCls}`}
          >
            <input
              type="text"
              maxLength={120}
              value={commentInput}
              onChange={(e) => onChangeCommentInput(e.target.value)}
              placeholder="Say Hi..."
              className={`w-full min-w-0 bg-transparent text-[11.5px] font-bold focus:outline-none ${
                isLightMode
                  ? 'text-[#1B1410] placeholder-[#5C4C3E]'
                  : 'text-[#FAF7F2] placeholder-[#FAF7F2]/60'
              }`}
            />
            {flowScreen === 'creator' && (
              <button
                type="button"
                onClick={onToggleEmojiOpen}
                aria-label="Emojis"
                className="w-7 h-7 rounded-full hover:bg-[#E6B84C]/15 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Smile className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Send Comment"
              className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Send className="w-3 h-3" />
            </button>
          </form>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Menu"
            className={`relative w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer ${secondaryBtnCls}`}
          >
            <Menu className="w-3.5 h-3.5" />
            {flowScreen === 'creator' && unreadInboxCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F4C96B] ring-2 ring-[#281910]" />
            )}
          </button>

          <button
            type="button"
            onClick={onActionGuest}
            aria-label={flowScreen === 'creator' ? 'Guest Live' : 'Join Live'}
            className={`relative w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer ${
              flowScreen === 'viewer' && viewerJoinedLive
                ? 'pill-gradient-active'
                : secondaryBtnCls
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            {flowScreen === 'creator' && guestPendingCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F6D365] ring-2 ring-[#281910]" />
            )}
          </button>

          {flowScreen === 'creator' && (
            <button
              type="button"
              onClick={onOpenPkSheet}
              aria-label="PK Controls"
              className="h-9 px-2.5 rounded-2xl pill-gradient-active text-[11px] font-extrabold tracking-wider flex items-center justify-center shrink-0 cursor-pointer"
            >
              PK
            </button>
          )}

          <button
            type="button"
            onClick={onOpenGiftSheet}
            aria-label="Gift Box"
            className="w-9 h-9 rounded-2xl pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

import { useCallback, useEffect, useMemo } from "react";
import { Hand, Layers, Sparkles, Zap } from "lucide-react";
import {
  formatTepokRank,
  getTepokSuitSymbol,
  isRedTepokSuit,
  TEPOK_RANKS,
  type PublicPlayer,
  type TepokCard,
  type TepokNyamukView,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

function getSeatAccent(seat: 0 | 1): {
  dot: string;
  bar: string;
} {
  if (seat === 0) {
    return {
      dot: "bg-[#d4a24c]",
      bar: "bg-[#d4a24c]",
    };
  }
  return {
    dot: "bg-[#ef6458]",
    bar: "bg-[#ef6458]",
  };
}

function getCardTiltDeg(cardId: string, indexFromTop: number): number {
  if (indexFromTop === 0) return 0;
  let hash = 0;
  for (let i = 0; i < cardId.length; i++) {
    hash = (hash * 31 + cardId.charCodeAt(i)) | 0;
  }
  const offsets = [-8, -5, -3, 3, 5, 8];
  return offsets[Math.abs(hash) % offsets.length]!;
}

interface PlayerDeckCardProps {
  player: PublicPlayer | undefined;
  isMe: boolean;
  isTurn: boolean;
  cardCount: number;
}

function PlayerDeckCard({
  player,
  isMe,
  isTurn,
  cardCount,
}: PlayerDeckCardProps) {
  const accent = getSeatAccent(player?.seat ?? 0);
  const progressPct = Math.min(100, Math.round((cardCount / 52) * 100));

  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
        isTurn
          ? "border-[#d4a24c]/70 bg-[#1c2119]"
          : "border-white/10 bg-[#151814]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`h-3 w-3 shrink-0 rounded-full ${accent.dot}`} />
          <div className="min-w-0">
            <div className="flex items-center gap-1 truncate text-xs font-medium text-[#ebe5d8] sm:text-sm">
              <span className="truncate">{player?.name ?? "Pemain"}</span>
              {isMe && <span className="text-[11px] text-[#9c9689]">(kamu)</span>}
            </div>
            <span className="text-[10px] text-[#8d968d]">
              {isTurn ? "Giliran buka kartu" : "Siap tepok!"}
            </span>
          </div>
        </div>

        <div className="flex items-baseline gap-1 shrink-0">
          <span
            className={`font-mono-tabular text-xl font-bold sm:text-2xl ${
              cardCount <= 5 ? "text-emerald-300" : "text-[#f3dfb8]"
            }`}
          >
            {cardCount}
          </span>
          <span className="text-[10px] text-[#8d968d]">kartu</span>
        </div>
      </div>

      {/* Visual card remaining bar (shorter = closer to winning) */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8">
        <div
          className={`h-full rounded-full transition-all duration-200 ${accent.bar}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}

interface PlayingCardFaceProps {
  card: TepokCard;
  tiltDeg: number;
  isTop: boolean;
}

function PlayingCardFace({ card, tiltDeg, isTop }: PlayingCardFaceProps) {
  const rankText = formatTepokRank(card.rank);
  const suitSymbol = getTepokSuitSymbol(card.suit);
  const isRed = isRedTepokSuit(card.suit);
  const inkClass = isRed ? "text-[#dc2626]" : "text-[#18181b]";

  return (
    <div
      style={{
        transform: `rotate(${tiltDeg}deg)`,
      }}
      className={`absolute inset-0 flex select-none flex-col justify-between rounded-2xl border-2 p-3 transition-transform duration-150 ${
        isTop
          ? "border-[#e5dcc8] bg-[#faf6ec] shadow-[0_14px_34px_rgba(0,0,0,0.55)]"
          : "border-[#c7bea9] bg-[#e9e2d2] opacity-85 shadow-md"
      }`}
    >
      <div className={`flex items-center justify-between ${inkClass}`}>
        <div className="flex flex-col items-center leading-none">
          <span className="font-mono-tabular text-xl font-extrabold sm:text-2xl">
            {rankText}
          </span>
          <span className="text-base sm:text-lg">{suitSymbol}</span>
        </div>
      </div>

      <div className={`flex flex-col items-center justify-center ${inkClass}`}>
        <span className="font-mono-tabular text-5xl font-black leading-none tracking-tight sm:text-6xl">
          {rankText}
        </span>
        <span className="mt-1 text-2xl leading-none sm:text-3xl">
          {suitSymbol}
        </span>
      </div>

      <div className={`flex items-center justify-end ${inkClass}`}>
        <div className="flex rotate-180 flex-col items-center leading-none">
          <span className="font-mono-tabular text-xl font-extrabold sm:text-2xl">
            {rankText}
          </span>
          <span className="text-base sm:text-lg">{suitSymbol}</span>
        </div>
      </div>
    </div>
  );
}

export function TepokNyamukBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as TepokNyamukView | null;

  useEffect(() => {
    for (const ev of lastEvents) {
      if (ev.type === "TEPOK_CARD_FLIPPED") soundManager.play("card");
      if (ev.type === "TEPOK_VALID_SLAP") soundManager.play("spike");
      if (ev.type === "TEPOK_FALSE_SLAP") soundManager.play("wrong");
      if (ev.type === "TEPOK_MATCH_WON") soundManager.play("win");
    }
  }, [lastEvents]);

  const me = room.players.find((p) => p.id === playerId);
  const opponent = room.players.find((p) => p.id !== playerId);
  const bothReady =
    room.players.length === 2 && room.players.every((p) => p.ready);

  const playerById = useMemo(() => {
    const map = new Map<string, PublicPlayer>();
    for (const p of room.players) {
      map.set(p.id, p);
    }
    return map;
  }, [room.players]);

  const isPlaying = view?.phase === "PLAYING";
  const isMyTurn = Boolean(isPlaying && view?.currentTurnPlayerId === playerId);
  const canFlip = Boolean(isMyTurn && !view?.slapOpen);

  const handleFlip = useCallback(() => {
    if (!canFlip) return;
    onAction({ type: "FLIP_CARD" });
  }, [canFlip, onAction]);

  const handleSlap = useCallback(() => {
    if (!isPlaying) return;
    onAction({ type: "SLAP" });
  }, [isPlaying, onAction]);

  // Desktop keyboard shortcuts: Space/F to flip, Enter/J to SLAP
  useEffect(() => {
    if (!isPlaying) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "Space" || e.key.toLowerCase() === "f") {
        e.preventDefault();
        handleFlip();
      } else if (e.key === "Enter" || e.key.toLowerCase() === "j") {
        e.preventDefault();
        handleSlap();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isPlaying, handleFlip, handleSlap]);

  if (!view) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center text-sm text-[#9c9689]">
        Memuat meja Tepok Nyamuk...
      </div>
    );
  }

  const winner = view.winnerId ? playerById.get(view.winnerId) : undefined;
  const myCount = (me ? view.handCounts[me.id] : 0) ?? 0;
  const oppCount = (opponent ? view.handCounts[opponent.id] : 0) ?? 0;

  let slapBannerText: string | null = null;
  let slapBannerIsGood = false;
  if (view.lastSlap) {
    const slapperName =
      view.lastSlap.slapperId === playerId
        ? "Kamu"
        : (playerById.get(view.lastSlap.slapperId)?.name ?? "Lawan");
    const loserName =
      view.lastSlap.loserId === playerId
        ? "Kamu"
        : (playerById.get(view.lastSlap.loserId)?.name ?? "Lawan");

    if (view.lastSlap.kind === "VALID_SLAP") {
      const msPart =
        view.lastSlap.reactionMs !== null ? ` (${view.lastSlap.reactionMs} ms)` : "";
      const rankPart = view.lastSlap.matchedRank
        ? ` pada ${formatTepokRank(view.lastSlap.matchedRank)}`
        : "";
      slapBannerText = `${slapperName} lebih cepat${msPart}${rankPart}! ${loserName} ambil ${view.lastSlap.cardsTaken} kartu.`;
      slapBannerIsGood = view.lastSlap.slapperId === playerId;
    } else if (view.lastSlap.kind === "FALSE_SLAP_PILE") {
      slapBannerText = `${slapperName} SALAH TEPOK! Ambil ${view.lastSlap.cardsTaken} kartu dari meja.`;
      slapBannerIsGood = view.lastSlap.slapperId !== playerId;
    } else {
      slapBannerText = `${slapperName} SALAH TEPOK di meja kosong! Ambil ${view.lastSlap.cardsTaken} kartu penalti.`;
      slapBannerIsGood = view.lastSlap.slapperId !== playerId;
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-4 sm:py-5">
      {/* Player Card Counters */}
      <div className="grid grid-cols-2 gap-2">
        <PlayerDeckCard
          player={me}
          isMe
          isTurn={isMyTurn}
          cardCount={myCount}
        />
        <PlayerDeckCard
          player={opponent}
          isMe={false}
          isTurn={isPlaying && !isMyTurn}
          cardCount={oppCount}
        />
      </div>

      {/* Count Sequence Strip (A..K) */}
      <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#141714] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#ebe5d8]">
            {view.currentCountRank !== null ? (
              <>
                Hitungan sekarang:{" "}
                <span className="font-mono-tabular text-base font-extrabold text-[#f5c451]">
                  {formatTepokRank(view.currentCountRank)}
                </span>
              </>
            ) : (
              <>
                Meja kosong — kartu berikutnya dihitung{" "}
                <span className="font-mono-tabular font-bold text-[#f5c451]">
                  {formatTepokRank(view.nextCountRank)}
                </span>
              </>
            )}
          </span>

          <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#9c9689]">
            <Layers className="h-3.5 w-3.5 text-[#d4a24c]" />
            {view.pileCount} di meja
          </span>
        </div>

        <div className="grid grid-cols-13 gap-1">
          {TEPOK_RANKS.map((rank) => {
            const isCurrent = view.currentCountRank === rank;
            const isNext =
              view.currentCountRank === null && view.nextCountRank === rank;
            return (
              <div
                key={rank}
                className={`flex h-6 items-center justify-center rounded font-mono-tabular text-[10px] font-bold transition-colors sm:h-7 sm:text-xs ${
                  isCurrent
                    ? "bg-[#d4a24c] text-[#111210] shadow-[0_0_10px_rgba(212,162,76,0.55)]"
                    : isNext
                      ? "border border-[#d4a24c]/50 bg-[#d4a24c]/15 text-[#f3dfb8]"
                      : "bg-white/5 text-[#7c847d]"
                }`}
              >
                {formatTepokRank(rank)}
              </div>
            );
          })}
        </div>
      </div>

      {/* Center Table Surface */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-white/10 bg-gradient-to-b from-[#16201a] via-[#131a16] to-[#111513] p-4 shadow-xl sm:p-6">
        {/* Live Slap / Round Feedback */}
        {slapBannerText ? (
          <div
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-center text-xs font-medium ${
              slapBannerIsGood
                ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                : "border-rose-400/35 bg-rose-500/12 text-rose-200"
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span>{slapBannerText}</span>
          </div>
        ) : (
          <div className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/8 bg-white/4 px-3 py-2 text-center text-xs text-[#9c9689]">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#d4a24c]" />
            <span>
              Tepok saat angka kartu SAMA dengan hitungan! Habiskan kartumu duluan untuk menang.
            </span>
          </div>
        )}

        {/* Center Card Pile (Tapping the pile ALSO triggers SLAP!) */}
        <button
          type="button"
          disabled={!isPlaying}
          onClick={handleSlap}
          aria-label="Tumpukan kartu tengah — ketuk untuk TEPOK"
          className="group relative my-1 h-48 w-36 focus:outline-none sm:h-56 sm:w-40 cursor-pointer disabled:cursor-default"
        >
          {view.visiblePile.length === 0 ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#d4a24c]/30 bg-[#0f1512]/80 px-4 text-center">
              <span className="font-mono-tabular text-2xl font-bold text-[#d4a24c]/50">
                A
              </span>
              <span className="text-[11px] text-[#8d968d]">
                {isMyTurn
                  ? "Tekan Buka Kartu untuk mulai dari A"
                  : `Menunggu ${opponent?.name ?? "lawan"} membuka kartu...`}
              </span>
            </div>
          ) : (
            view.visiblePile.map((card, idx) => {
              const indexFromTop = view.visiblePile.length - 1 - idx;
              return (
                <PlayingCardFace
                  key={`${card.id}-${view.flipNonce}-${idx}`}
                  card={card}
                  tiltDeg={getCardTiltDeg(card.id, indexFromTop)}
                  isTop={indexFromTop === 0}
                />
              );
            })
          )}
        </button>

        {/* Action Buttons */}
        {isPlaying && (
          <div className="grid w-full grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              disabled={!canFlip}
              onClick={handleFlip}
              className="flex min-h-[56px] flex-col items-center justify-center rounded-xl border border-[#d4a24c]/55 bg-[#d4a24c] px-4 py-2.5 text-[#111210] shadow-lg transition-all hover:bg-[#dfb263] active:scale-[0.97] disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-[#1a1f1c] disabled:text-[#6d746d] cursor-pointer"
            >
              <span className="text-sm font-bold sm:text-base">
                {canFlip
                  ? `Buka Kartu (${formatTepokRank(view.nextCountRank)})`
                  : "Tunggu Giliran"}
              </span>
              <span className="hidden text-[10px] opacity-75 sm:inline">
                Spasi / F
              </span>
            </button>

            <button
              type="button"
              onClick={handleSlap}
              className="flex min-h-[56px] flex-col items-center justify-center rounded-xl border border-[#ff897d]/50 bg-[#d9483b] px-4 py-2.5 text-white shadow-[0_8px_24px_rgba(217,72,59,0.4)] transition-all hover:bg-[#e55649] active:scale-[0.94] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 text-base font-black tracking-wide sm:text-lg">
                <Hand className="h-5 w-5" />
                TEPOK!
              </span>
              <span className="hidden text-[10px] text-white/80 sm:inline">
                Enter / J / Klik Kartu
              </span>
            </button>
          </div>
        )}

        {/* Match End Banner */}
        {(room.phase === "MATCH_OVER" || view.phase === "MATCH_END") && (
          <div className="w-full flex flex-col items-center gap-3 rounded-xl border border-[#d4a24c]/35 bg-[#121915]/95 px-4 py-4 text-center">
            <div className="space-y-1">
              <p className="font-display text-xl text-[#f3dfb8] sm:text-2xl">
                {winner?.id === playerId
                  ? "Kamu Menang!"
                  : `${winner?.name ?? "Lawan"} Menang!`}
              </p>
              <p className="font-mono-tabular text-xs text-[#a9b5ab]">
                Sisa kartu: Kamu {myCount} – {oppCount}{" "}
                {opponent?.name ?? "Lawan"}
              </p>
              {room.customStake && (
                <p className="text-xs text-[#d6dfd7]">
                  Taruhan: {room.customStake}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {me && (
                <button
                  type="button"
                  onClick={() => onSetReady(!me.ready)}
                  className={`min-h-[42px] rounded-lg border px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    me.ready
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                      : "border-white/20 bg-[#131b16] text-[#ebe5d8]"
                  }`}
                >
                  {me.ready ? "✓ Siap" : "Main Lagi"}
                </button>
              )}
              <button
                type="button"
                onClick={onStartMatch}
                disabled={!bothReady}
                className="min-h-[42px] rounded-lg bg-[#d9483b] px-4 py-2 text-xs font-semibold text-white disabled:opacity-35 cursor-pointer"
              >
                Mulai
              </button>
              <button
                type="button"
                onClick={onReturnToLobby}
                className="min-h-[42px] rounded-lg border border-white/15 px-4 py-2 text-xs text-[#cfc8ba] hover:bg-white/8 cursor-pointer"
              >
                Lobi
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

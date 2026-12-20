import { memo, useCallback, useEffect, useMemo } from "react";
import { Crown, Flame, Sparkles } from "lucide-react";
import {
  MEMORY_SYMBOL_BY_ID,
  type MemoryCardView,
  type MemoryDuelView,
  type PublicPlayer,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

function getSeatAccent(seat: 0 | 1): {
  dot: string;
  border: string;
  badge: string;
  label: string;
} {
  if (seat === 0) {
    return {
      dot: "bg-[#d4a24c]",
      border: "border-[#d4a24c]/55",
      badge: "bg-[#d4a24c]/20 text-[#f3dfb8]",
      label: "Emas",
    };
  }
  return {
    dot: "bg-[#ef6458]",
    border: "border-[#ef6458]/55",
    badge: "bg-[#ef6458]/20 text-[#fbc5c0]",
    label: "Merah",
  };
}

interface PlayerScoreCardProps {
  player: PublicPlayer | undefined;
  isMe: boolean;
  isTurn: boolean;
  score: number;
  streak: number;
}

function PlayerScoreCard({
  player,
  isMe,
  isTurn,
  score,
  streak,
}: PlayerScoreCardProps) {
  const accent = getSeatAccent(player?.seat ?? 0);

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
        isTurn
          ? "border-[#d4a24c]/70 bg-[#1c2119]"
          : "border-white/10 bg-[#151814]"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className={`h-3 w-3 shrink-0 rounded-full ${accent.dot}`} />
        <div className="min-w-0">
          <div className="flex items-center gap-1 truncate text-xs font-medium text-[#ebe5d8] sm:text-sm">
            <span className="truncate">{player?.name ?? "Pemain"}</span>
            {isMe && <span className="text-[11px] text-[#9c9689]">(kamu)</span>}
          </div>
          {streak >= 2 ? (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-300">
              <Flame className="h-3 w-3" />
              Streak {streak}×
            </span>
          ) : (
            <span className="text-[10px] text-[#8d968d]">
              {isTurn ? "Sedang giliran" : "Menunggu"}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-baseline gap-1 shrink-0">
        <span className="font-mono-tabular text-xl font-bold text-[#f3dfb8] sm:text-2xl">
          {score}
        </span>
        <span className="text-[10px] text-[#8d968d]">poin</span>
      </div>
    </div>
  );
}

interface MemoryCardTileProps {
  card: MemoryCardView;
  canFlip: boolean;
  ownerSeat: 0 | 1 | null;
  onFlip: (index: number) => void;
}

const MemoryCardTile = memo(function MemoryCardTile({
  card,
  canFlip,
  ownerSeat,
  onFlip,
}: MemoryCardTileProps) {
  const isFaceUp = card.status !== "HIDDEN";
  const meta = card.symbolId ? MEMORY_SYMBOL_BY_ID.get(card.symbolId) : null;
  const interactive = canFlip && card.status === "HIDDEN";

  if (!isFaceUp || !meta) {
    return (
      <button
        type="button"
        disabled={!interactive}
        onClick={() => onFlip(card.index)}
        aria-label={`Kartu tertutup ${card.index + 1}`}
        className={`relative flex aspect-[4/5] w-full flex-col items-center justify-center rounded-xl border transition-transform duration-100 [contain:layout_paint_style] ${
          interactive
            ? "cursor-pointer border-[#d4a24c]/30 bg-gradient-to-br from-[#1f2922] via-[#17201a] to-[#101612] hover:border-[#d4a24c]/70 hover:brightness-110 active:scale-[0.95]"
            : "cursor-default border-white/10 bg-[#141a16] opacity-85"
        }`}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d4a24c]/25 bg-[#121814]/80 text-xs font-semibold text-[#d4a24c]/65 sm:h-9 sm:w-9">
          ✦
        </div>
      </button>
    );
  }

  const isMatched = card.status === "MATCHED";
  const isMismatch = card.status === "MISMATCH";
  const ownerAccent = ownerSeat !== null ? getSeatAccent(ownerSeat) : null;

  return (
    <div
      className={`relative flex aspect-[4/5] w-full flex-col items-center justify-center gap-0.5 rounded-xl border bg-gradient-to-br p-1.5 text-center transition-colors [contain:layout_paint_style] ${
        meta.bgClass
      } ${
        isMismatch
          ? "border-rose-400/85 ring-2 ring-rose-400/40"
          : isMatched && ownerAccent
            ? `${ownerAccent.border} opacity-75`
            : `${meta.borderClass} ring-1 ring-white/25`
      }`}
    >
      {meta.isGolden && (
        <span className="absolute left-1 top-1 rounded bg-[#f5c451] px-1 py-0.5 font-mono-tabular text-[9px] font-bold leading-none text-[#111210]">
          +2
        </span>
      )}

      {isMatched && ownerAccent && (
        <span
          className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${ownerAccent.dot}`}
        />
      )}

      <span
        className="select-none text-2xl leading-none sm:text-3xl"
        role="img"
        aria-label={meta.label}
      >
        {meta.emoji}
      </span>
      <span className="max-w-full truncate text-[9px] font-medium text-[#ebe5d8]/90 sm:text-[10px]">
        {meta.label}
      </span>
    </div>
  );
});

/**
 * 1v1 4x6 Memory Duel board with 11 regular pairs (+1) and 1 Golden Crown pair (+2).
 */
export function MemoryDuelBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as MemoryDuelView | null;

  useEffect(() => {
    for (const ev of lastEvents) {
      if (ev.type === "CARD_FLIPPED") soundManager.play("card");
      if (ev.type === "PAIR_MATCHED") {
        soundManager.play(ev.payload?.isGolden ? "cheer" : "reveal");
      }
      if (ev.type === "PAIR_MISMATCH") soundManager.play("wrong");
      if (ev.type === "MATCH_WON") soundManager.play("win");
    }
  }, [lastEvents]);

  const me = room.players.find((p) => p.id === playerId);
  const opponent = room.players.find((p) => p.id !== playerId);

  const seatByPlayerId = useMemo(() => {
    const map = new Map<string, 0 | 1>();
    for (const p of room.players) {
      map.set(p.id, p.seat);
    }
    return map;
  }, [room.players]);

  const isMyTurn =
    Boolean(view) &&
    view?.phase === "PLAYING" &&
    view.currentTurnPlayerId === playerId;
  const canFlipNow = Boolean(isMyTurn && !view?.isResolvingMismatch);

  const handleFlip = useCallback(
    (index: number) => {
      onAction({ type: "FLIP_CARD", index });
    },
    [onAction]
  );

  if (!view) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#9c9689]">
        Mengocok kartu Memory Duel...
      </div>
    );
  }

  const myScore = (me ? view.scores[me.id] : 0) ?? 0;
  const oppScore = (opponent ? view.scores[opponent.id] : 0) ?? 0;
  const myStreak = (me ? view.streaks[me.id] : 0) ?? 0;
  const oppStreak = (opponent ? view.streaks[opponent.id] : 0) ?? 0;
  const winner = room.players.find((p) => p.id === view.winnerId);
  const bothReady =
    room.players.length === 2 && room.players.every((p) => p.ready);

  const lastTurnActor = view.lastTurn
    ? room.players.find((p) => p.id === view.lastTurn?.playerId)
    : null;
  const lastTurnText = (() => {
    if (!view.lastTurn) return null;
    const actorName =
      lastTurnActor?.id === playerId ? "Kamu" : (lastTurnActor?.name ?? "Lawan");
    if (view.lastTurn.outcome === "GOLDEN_MATCH") {
      return `${actorName} menemukan Mahkota Emas (+2 poin) & jalan lagi!`;
    }
    if (view.lastTurn.outcome === "MATCH") {
      const sym = MEMORY_SYMBOL_BY_ID.get(view.lastTurn.symbolIds[0]);
      return `${actorName} cocokkan ${sym?.emoji ?? ""} ${sym?.label ?? "pasangan"} (+1) & jalan lagi!`;
    }
    return `${actorName} meleset — hafalkan posisinya!`;
  })();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-4 sm:py-5">
      {/* Players & Score Strip */}
      <div className="grid grid-cols-2 gap-2">
        <PlayerScoreCard
          player={me}
          isMe
          isTurn={isMyTurn}
          score={myScore}
          streak={myStreak}
        />
        <PlayerScoreCard
          player={opponent}
          isMe={false}
          isTurn={view.phase === "PLAYING" && !isMyTurn}
          score={oppScore}
          streak={oppStreak}
        />
      </div>

      {/* Turn & Progress Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141714] px-3.5 py-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              view.phase === "MATCH_END"
                ? "bg-emerald-400"
                : view.isResolvingMismatch
                  ? "bg-rose-400"
                  : isMyTurn
                    ? "animate-pulse bg-[#d4a24c]"
                    : "bg-[#68776c]"
            }`}
          />
          <span className="truncate font-medium text-[#ebe5d8]">
            {view.phase === "MATCH_END"
              ? winner?.id === playerId
                ? "Kamu memenangkan duel ingatan!"
                : `${winner?.name ?? "Lawan"} memenangkan duel ingatan!`
              : view.isResolvingMismatch
                ? "Hafalkan posisi kartu sebelum tertutup..."
                : isMyTurn
                  ? "Giliranmu: buka 2 kartu!"
                  : `Menunggu ${opponent?.name ?? "lawan"} membuka kartu...`}
          </span>
        </div>

        <span className="font-mono-tabular shrink-0 text-[11px] text-[#9c9689]">
          {view.matchedPairs}/{view.totalPairs} pasang
        </span>
      </div>

      {/* Board Surface */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#151916] p-3 shadow-xl sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9c9689]">
          <span className="inline-flex items-center gap-1 text-[#f5c451]">
            <Crown className="h-3.5 w-3.5" />
            Mahkota Emas bernilai +2 poin (total {view.totalPoints} poin, anti-seri)
          </span>
          {lastTurnText && (
            <span className="inline-flex items-center gap-1 text-[#d6dfd7]">
              <Sparkles className="h-3 w-3 text-[#d4a24c]" />
              {lastTurnText}
            </span>
          )}
        </div>

        {/* 24-Card Grid: 4x6 mobile, 6x4 desktop */}
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-2.5">
          {view.cards.map((card) => (
            <MemoryCardTile
              key={card.index}
              card={card}
              canFlip={canFlipNow}
              ownerSeat={
                card.matchedByPlayerId
                  ? (seatByPlayerId.get(card.matchedByPlayerId) ?? 0)
                  : null
              }
              onFlip={handleFlip}
            />
          ))}
        </div>

        {/* Match End Banner */}
        {(room.phase === "MATCH_OVER" || view.phase === "MATCH_END") && (
          <div className="mt-1 flex flex-col items-center gap-3 rounded-xl border border-[#d4a24c]/35 bg-[#121915]/95 px-4 py-4 text-center">
            <div className="space-y-1">
              <p className="font-display text-xl text-[#f3dfb8] sm:text-2xl">
                {winner?.id === playerId
                  ? "Kamu Menang!"
                  : `${winner?.name ?? "Lawan"} Menang!`}
              </p>
              <p className="font-mono-tabular text-xs text-[#a9b5ab]">
                Skor akhir: {myScore} – {oppScore} • Streak terbaikmu:{" "}
                {(me ? view.bestStreaks[me.id] : 0) ?? 0}×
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

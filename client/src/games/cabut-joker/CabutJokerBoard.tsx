import { useCallback, useEffect, useMemo, useState } from "react";
import { Shuffle, Skull, Sparkles } from "lucide-react";
import {
  formatTepokRank,
  getTepokSuitSymbol,
  isRedTepokSuit,
  type CabutCard,
  type CabutJokerView,
  type PublicPlayer,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

function getSeatAccent(seat: 0 | 1): {
  dot: string;
} {
  return seat === 0 ? { dot: "bg-[#d4a24c]" } : { dot: "bg-[#ef6458]" };
}

interface PlayerStatusCardProps {
  player: PublicPlayer | undefined;
  isMe: boolean;
  isTurn: boolean;
  cardCount: number;
}

function PlayerStatusCard({
  player,
  isMe,
  isTurn,
  cardCount,
}: PlayerStatusCardProps) {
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
          <span className="text-[10px] text-[#8d968d]">
            {isTurn ? "Giliran mencabut" : "Menunggu dicabut"}
          </span>
        </div>
      </div>

      <div className="flex items-baseline gap-1 shrink-0">
        <span
          className={`font-mono-tabular text-xl font-bold sm:text-2xl ${
            cardCount <= 2 ? "text-emerald-300" : "text-[#f3dfb8]"
          }`}
        >
          {cardCount}
        </span>
        <span className="text-[10px] text-[#8d968d]">kartu</span>
      </div>
    </div>
  );
}

interface FaceUpCardProps {
  card: CabutCard;
  compact?: boolean;
}

function FaceUpCard({ card, compact = false }: FaceUpCardProps) {
  const sizeClass = compact
    ? "h-16 w-12 rounded-lg p-1.5"
    : "h-24 w-16 rounded-xl p-2 sm:h-28 sm:w-20 sm:p-2.5";

  if (card.kind === "JOKER") {
    return (
      <div
        className={`relative flex shrink-0 select-none flex-col items-center justify-between border-2 border-fuchsia-400/80 bg-gradient-to-br from-[#3b1249] via-[#260d34] to-[#14071d] text-fuchsia-200 shadow-[0_6px_20px_rgba(192,38,211,0.35)] ${sizeClass}`}
      >
        <span className="self-start font-mono-tabular text-[10px] font-bold tracking-wider text-fuchsia-300">
          JKR
        </span>
        <span className={compact ? "text-lg leading-none" : "text-2xl sm:text-3xl leading-none"}>
          🃏
        </span>
        <span className="font-mono-tabular text-[9px] font-bold uppercase tracking-widest text-amber-300">
          JOKER
        </span>
      </div>
    );
  }

  const rankText = formatTepokRank(card.rank);
  const suitSymbol = getTepokSuitSymbol(card.suit);
  const isRed = isRedTepokSuit(card.suit);
  const inkClass = isRed ? "text-[#dc2626]" : "text-[#18181b]";

  return (
    <div
      className={`relative flex shrink-0 select-none flex-col justify-between border-2 border-[#e5dcc8] bg-[#faf6ec] shadow-md ${sizeClass} ${inkClass}`}
    >
      <div className="flex items-center justify-between leading-none">
        <span
          className={`font-mono-tabular font-extrabold ${
            compact ? "text-xs" : "text-sm sm:text-base"
          }`}
        >
          {rankText}
        </span>
        <span className={compact ? "text-xs" : "text-sm"}>{suitSymbol}</span>
      </div>

      <div className="flex items-center justify-center leading-none">
        <span className={compact ? "text-lg" : "text-2xl sm:text-3xl"}>
          {suitSymbol}
        </span>
      </div>

      <div className="flex rotate-180 items-center justify-between leading-none">
        <span
          className={`font-mono-tabular font-extrabold ${
            compact ? "text-xs" : "text-sm sm:text-base"
          }`}
        >
          {rankText}
        </span>
        <span className={compact ? "text-xs" : "text-sm"}>{suitSymbol}</span>
      </div>
    </div>
  );
}

export function CabutJokerBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as CabutJokerView | null;
  const [shuffleFlash, setShuffleFlash] = useState(false);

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

  useEffect(() => {
    for (const ev of lastEvents) {
      if (ev.type === "CABUT_PAIR_DISCARDED") soundManager.play("reveal");
      if (ev.type === "CABUT_DREW_JOKER") soundManager.play("wrong");
      if (ev.type === "CABUT_HAND_SHUFFLED") soundManager.play("card");
      if (ev.type === "CABUT_MATCH_WON") soundManager.play("win");
    }
  }, [lastEvents]);

  const oppShuffleNonce = opponent
    ? (view?.shuffleNonceByPlayer[opponent.id] ?? 0)
    : 0;

  useEffect(() => {
    if (oppShuffleNonce === 0) return;
    setShuffleFlash(true);
    const timer = window.setTimeout(() => setShuffleFlash(false), 1200);
    return () => window.clearTimeout(timer);
  }, [oppShuffleNonce]);

  const isPlaying = view?.phase === "PLAYING";
  const isMyTurn = Boolean(isPlaying && view?.currentTurnPlayerId === playerId);

  const handleDraw = useCallback(
    (targetIndex: number) => {
      if (!isMyTurn) return;
      onAction({ type: "DRAW_CARD", targetIndex });
    },
    [isMyTurn, onAction]
  );

  const handleShuffle = useCallback(() => {
    if (!isPlaying || !view || view.myHand.length < 2) return;
    onAction({ type: "SHUFFLE_HAND" });
  }, [isPlaying, view, onAction]);

  if (!view) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center text-sm text-[#9c9689]">
        Memuat meja Cabut Joker...
      </div>
    );
  }

  const winner = view.winnerId ? playerById.get(view.winnerId) : undefined;
  const loser = view.loserId ? playerById.get(view.loserId) : undefined;
  const myCount = (me ? view.handCounts[me.id] : 0) ?? 0;
  const oppCount = (opponent ? view.handCounts[opponent.id] : 0) ?? 0;
  const holdingJoker = view.myHand.some((c) => c.kind === "JOKER");

  let lastDrawText: string | null = null;
  if (view.lastDraw) {
    const drawerName =
      view.lastDraw.drawerId === playerId
        ? "Kamu"
        : (playerById.get(view.lastDraw.drawerId)?.name ?? "Lawan");

    if (view.lastDraw.outcome === "JOKER") {
      lastDrawText = `🃏 ${drawerName} MENCABUT JOKER!`;
    } else if (
      view.lastDraw.pairedCards &&
      view.lastDraw.pairedCards[0].kind === "STANDARD"
    ) {
      lastDrawText = `${drawerName} mencabut & membuang pasangan ${formatTepokRank(
        view.lastDraw.pairedCards[0].rank
      )}!`;
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-4 sm:py-5">
      {/* Players Strip */}
      <div className="grid grid-cols-2 gap-2">
        <PlayerStatusCard
          player={me}
          isMe
          isTurn={isMyTurn}
          cardCount={myCount}
        />
        <PlayerStatusCard
          player={opponent}
          isMe={false}
          isTurn={isPlaying && !isMyTurn}
          cardCount={oppCount}
        />
      </div>

      {/* Main Table */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-gradient-to-b from-[#16201a] via-[#131a16] to-[#111513] p-3.5 shadow-xl sm:p-5">
        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                view.phase === "MATCH_END"
                  ? "bg-emerald-400"
                  : isMyTurn
                    ? "animate-pulse bg-[#d4a24c]"
                    : "bg-[#68776c]"
              }`}
            />
            <span className="truncate font-medium text-[#ebe5d8]">
              {view.phase === "MATCH_END"
                ? winner?.id === playerId
                  ? "Kamu menang! Lawan terjebak pegang Joker!"
                  : `${winner?.name ?? "Lawan"} menang — kamu tersisa pegang Joker!`
                : isMyTurn
                  ? `Giliranmu: pilih 1 kartu dari tangan ${opponent?.name ?? "lawan"}!`
                  : `Menunggu ${opponent?.name ?? "lawan"} mencabut kartumu...`}
            </span>
          </div>

          <span className="font-mono-tabular shrink-0 rounded-md border border-white/10 bg-[#101311] px-2 py-0.5 text-[11px] text-[#9c9689]">
            Pasangan {view.totalPairsDiscarded}/{view.totalPairs}
          </span>
        </div>

        {/* Opponent's Face-Down Hand */}
        <div className="flex flex-col items-center gap-2.5 rounded-xl border border-white/10 bg-[#111613] px-3 py-3.5">
          <div className="flex w-full items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-[#cfc8ba]">
              Kartu {opponent?.name ?? "Lawan"} ({view.opponentCardCount})
            </span>
            {shuffleFlash ? (
              <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                <Shuffle className="h-3 w-3" />
                Baru saja diacak!
              </span>
            ) : isMyTurn ? (
              <span className="text-[#d4a24c]">Ketuk 1 kartu untuk cabut</span>
            ) : (
              <span className="text-[#7c847d]">Tertutup</span>
            )}
          </div>

          {view.opponentCardCount === 0 ? (
            <p className="py-4 text-xs text-[#8d968d]">
              Kartu {opponent?.name ?? "lawan"} habis!
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2 py-1 sm:gap-2.5">
              {Array.from({ length: view.opponentCardCount }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => handleDraw(idx)}
                  aria-label={`Cabut kartu lawan nomor ${idx + 1}`}
                  className={`group relative flex h-20 w-14 flex-col items-center justify-center rounded-xl border-2 transition-all sm:h-24 sm:w-16 ${
                    isMyTurn
                      ? "cursor-pointer border-[#d4a24c]/50 bg-gradient-to-br from-[#233128] via-[#18221c] to-[#101713] shadow-md hover:-translate-y-2 hover:border-[#f5c451] hover:shadow-[0_10px_22px_rgba(212,162,76,0.28)] active:scale-95"
                      : "cursor-default border-white/12 bg-[#151b17] opacity-85"
                  } ${shuffleFlash ? "animate-pulse border-amber-400/70" : ""}`}
                >
                  <span className="text-base text-[#d4a24c]/75 group-hover:text-[#f5c451]">
                    ✦
                  </span>
                  <span className="mt-1 font-mono-tabular text-[10px] text-[#8d968d] group-hover:text-[#ebe5d8]">
                    #{idx + 1}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Center Discard / Drama Strip */}
        <div
          className={`flex min-h-[76px] flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
            view.lastDraw?.outcome === "JOKER"
              ? "border-fuchsia-400/55 bg-fuchsia-950/35 text-fuchsia-200"
              : "border-white/8 bg-[#101412] text-[#cfc8ba]"
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2 text-xs">
            {view.lastDraw?.outcome === "JOKER" ? (
              <Skull className="h-4 w-4 shrink-0 text-fuchsia-300" />
            ) : (
              <Sparkles className="h-4 w-4 shrink-0 text-[#d4a24c]" />
            )}
            <span className="font-medium">
              {lastDrawText ??
                `Pasangan awal otomatis dibuang (${
                  (me ? view.initialPairsDiscarded[me.id] : 0) ?? 0
                } darimu, ${
                  (opponent ? view.initialPairsDiscarded[opponent.id] : 0) ?? 0
                } dari lawan).`}
            </span>
          </div>

          {view.lastDraw?.pairedCards && (
            <div className="flex items-center gap-1.5 shrink-0">
              <FaceUpCard card={view.lastDraw.pairedCards[0]} compact />
              <FaceUpCard card={view.lastDraw.pairedCards[1]} compact />
            </div>
          )}
        </div>

        {/* My Hand (Face-Up) */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-[#121714] px-3 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-[#ebe5d8]">
                Kartumu ({view.myHand.length})
              </span>
              {holdingJoker && isPlaying && (
                <span className="rounded-full border border-fuchsia-400/45 bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-semibold text-fuchsia-200">
                  🃏 Kamu pegang Joker!
                </span>
              )}
            </div>

            {isPlaying && view.myHand.length >= 2 && (
              <button
                type="button"
                onClick={handleShuffle}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#1b211d] px-3 py-1.5 text-xs font-medium text-[#ebe5d8] hover:border-[#d4a24c]/55 hover:bg-[#232b26] active:scale-95 transition-all cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5 text-[#d4a24c]" />
                Acak Posisi Kartu
              </button>
            )}
          </div>

          {view.myHand.length === 0 ? (
            <p className="py-4 text-center text-xs font-medium text-emerald-300">
              Kartumu habis — kamu aman dari Joker!
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2 py-1 sm:gap-2.5">
              {view.myHand.map((card) => (
                <FaceUpCard key={card.id} card={card} />
              ))}
            </div>
          )}
        </div>

        {/* Match End Banner */}
        {(room.phase === "MATCH_OVER" || view.phase === "MATCH_END") && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-[#d4a24c]/35 bg-[#121915]/95 px-4 py-4 text-center">
            <div className="space-y-1">
              <p className="font-display text-xl text-[#f3dfb8] sm:text-2xl">
                {winner?.id === playerId
                  ? "Kamu Menang!"
                  : `${winner?.name ?? "Lawan"} Menang!`}
              </p>
              <p className="text-xs text-[#a9b5ab]">
                🃏{" "}
                {loser?.id === playerId
                  ? "Kamu tersisa memegang kartu Joker!"
                  : `${loser?.name ?? "Lawan"} tersisa memegang kartu Joker!`}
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

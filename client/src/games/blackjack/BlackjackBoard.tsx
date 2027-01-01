import { useCallback, useEffect, useMemo } from "react";
import { Coins, Flame, Hand, Plus, ShieldCheck, Sparkles } from "lucide-react";
import {
  BLACKJACK_BET_PRESETS,
  formatTepokRank,
  getTepokSuitSymbol,
  isRedTepokSuit,
  type BlackjackPlayerStatus,
  type BlackjackView,
  type PublicPlayer,
  type TepokCard,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

function getSeatAccent(seat: 0 | 1): { dot: string } {
  return seat === 0 ? { dot: "bg-[#d4a24c]" } : { dot: "bg-[#ef6458]" };
}

function formatStatusLabel(
  phase: BlackjackView["phase"],
  status: BlackjackPlayerStatus,
  betPlaced: boolean
): { text: string; tone: string } {
  if (phase === "BETTING") {
    return betPlaced
      ? { text: "Taruhan terkunci", tone: "text-emerald-300" }
      : { text: "Memilih taruhan...", tone: "text-[#9c9689]" };
  }
  if (status === "BLACKJACK") {
    return { text: "BLACKJACK 21!", tone: "text-[#f5c451]" };
  }
  if (status === "BUST") {
    return { text: "BUST (>21)", tone: "text-rose-400" };
  }
  if (status === "STAND") {
    return { text: "Stand (kunci)", tone: "text-emerald-300" };
  }
  return { text: "Sedang memilih...", tone: "text-[#d4a24c]" };
}

interface PlayingCardViewProps {
  card: TepokCard | null;
}

function PlayingCardView({ card }: PlayingCardViewProps) {
  if (!card) {
    return (
      <div className="flex h-24 w-16 shrink-0 select-none flex-col items-center justify-center rounded-xl border-2 border-[#d4a24c]/40 bg-gradient-to-br from-[#233128] via-[#17221b] to-[#0f1612] shadow-md sm:h-28 sm:w-20">
        <span className="text-lg text-[#d4a24c]/70">✦</span>
        <span className="mt-1 text-[9px] font-medium uppercase tracking-wider text-[#8d968d]">
          Rahasia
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
      className={`flex h-24 w-16 shrink-0 select-none flex-col justify-between rounded-xl border-2 border-[#e5dcc8] bg-[#faf6ec] p-2 shadow-md sm:h-28 sm:w-20 sm:p-2.5 ${inkClass}`}
    >
      <div className="flex items-center justify-between leading-none">
        <span className="font-mono-tabular text-sm font-extrabold sm:text-base">
          {rankText}
        </span>
        <span className="text-sm">{suitSymbol}</span>
      </div>

      <div className="flex items-center justify-center leading-none">
        <span className="text-2xl sm:text-3xl">{suitSymbol}</span>
      </div>

      <div className="flex rotate-180 items-center justify-between leading-none">
        <span className="font-mono-tabular text-sm font-extrabold sm:text-base">
          {rankText}
        </span>
        <span className="text-sm">{suitSymbol}</span>
      </div>
    </div>
  );
}

interface PlayerChipCardProps {
  player: PublicPlayer | undefined;
  isMe: boolean;
  chips: number;
  statusLabel: { text: string; tone: string };
}

function PlayerChipCard({
  player,
  isMe,
  chips,
  statusLabel,
}: PlayerChipCardProps) {
  const accent = getSeatAccent(player?.seat ?? 0);

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#151814] px-3 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <span className={`h-3 w-3 shrink-0 rounded-full ${accent.dot}`} />
        <div className="min-w-0">
          <div className="flex items-center gap-1 truncate text-xs font-medium text-[#ebe5d8] sm:text-sm">
            <span className="truncate">{player?.name ?? "Pemain"}</span>
            {isMe && <span className="text-[11px] text-[#9c9689]">(kamu)</span>}
          </div>
          <span className={`text-[10px] font-medium ${statusLabel.tone}`}>
            {statusLabel.text}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Coins className="h-3.5 w-3.5 text-[#d4a24c]" />
        <span className="font-mono-tabular text-lg font-bold text-[#f3dfb8] sm:text-xl">
          {chips}
        </span>
      </div>
    </div>
  );
}

export function BlackjackBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as BlackjackView | null;

  useEffect(() => {
    for (const ev of lastEvents) {
      if (
        ev.type === "BLACKJACK_BET_PLACED" ||
        ev.type === "BLACKJACK_DEALT" ||
        ev.type === "BLACKJACK_HIT"
      ) {
        soundManager.play("card");
      }
      if (ev.type === "BLACKJACK_STAND") soundManager.play("click");
      if (ev.type === "BLACKJACK_BUST") soundManager.play("wrong");
      if (ev.type === "BLACKJACK_ROUND_END") soundManager.play("reveal");
      if (ev.type === "BLACKJACK_MATCH_WON") soundManager.play("win");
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

  const canAct = Boolean(view?.phase === "PLAYING" && view.myStatus === "ACTING");

  const handleHit = useCallback(() => {
    if (!canAct) return;
    onAction({ type: "HIT" });
  }, [canAct, onAction]);

  const handleStand = useCallback(() => {
    if (!canAct) return;
    onAction({ type: "STAND" });
  }, [canAct, onAction]);

  // Keyboard shortcuts during PLAYING: H/Space = Hit, S/Enter = Stand
  useEffect(() => {
    if (!canAct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key.toLowerCase() === "h" || e.code === "Space") {
        e.preventDefault();
        handleHit();
      } else if (e.key.toLowerCase() === "s" || e.key === "Enter") {
        e.preventDefault();
        handleStand();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canAct, handleHit, handleStand]);

  if (!view) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center text-sm text-[#9c9689]">
        Memuat meja Blackjack 1v1...
      </div>
    );
  }

  const myChips = (me ? view.chips[me.id] : 0) ?? 0;
  const oppChips = (opponent ? view.chips[opponent.id] : 0) ?? 0;
  const winner = view.winnerId ? playerById.get(view.winnerId) : undefined;
  const myReadyNext = Boolean(me && view.readyForNextRound[me.id]);

  const myStatusLabel = formatStatusLabel(
    view.phase,
    view.myStatus,
    view.myBet !== null
  );
  const oppStatusLabel = formatStatusLabel(
    view.phase,
    view.opponentStatus,
    view.opponentBetPlaced
  );

  // Build available bet buttons for BETTING phase
  const betOptions: { label: string; amount: number; isAllIn?: boolean }[] = [];
  for (const preset of BLACKJACK_BET_PRESETS) {
    if (preset < myChips) {
      betOptions.push({ label: `${preset}`, amount: preset });
    }
  }
  if (myChips > 0) {
    betOptions.push({
      label: `All-In (${myChips})`,
      amount: myChips,
      isAllIn: true,
    });
  }

  let roundResultText: string | null = null;
  if (view.lastRoundSummary) {
    const s = view.lastRoundSummary;
    const roundWinnerName =
      s.winnerId === playerId
        ? "Kamu"
        : s.winnerId
          ? (playerById.get(s.winnerId)?.name ?? "Lawan")
          : null;

    if (s.outcome === "PUSH_BOTH_BUST") {
      roundResultText = "Sama-sama Bust! Taruhan dikembalikan.";
    } else if (s.outcome === "PUSH_TIE") {
      roundResultText = "Seri (Push)! Taruhan dikembalikan.";
    } else if (s.outcome === "WIN_BLACKJACK") {
      roundResultText = `${roundWinnerName} dapat BLACKJACK 21! Ambil pot ${s.pot} chip.`;
    } else if (s.outcome === "WIN_OPPONENT_BUST") {
      roundResultText = `${roundWinnerName} menang karena lawan Bust! Ambil pot ${s.pot} chip.`;
    } else {
      roundResultText = `${roundWinnerName} unggul poin! Ambil pot ${s.pot} chip.`;
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-4 sm:py-5">
      {/* Player Chips Strip */}
      <div className="grid grid-cols-2 gap-2">
        <PlayerChipCard
          player={me}
          isMe
          chips={myChips}
          statusLabel={myStatusLabel}
        />
        <PlayerChipCard
          player={opponent}
          isMe={false}
          chips={oppChips}
          statusLabel={oppStatusLabel}
        />
      </div>

      {/* Main Felt Table */}
      <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-gradient-to-b from-[#14231b] via-[#121c17] to-[#101513] p-3.5 shadow-xl sm:p-5">
        {/* Round & Pot Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {view.isSuddenDeath ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/50 bg-rose-500/20 px-2.5 py-0.5 font-semibold text-rose-200">
                <Flame className="h-3.5 w-3.5" />
                Sudden Death • Ronde {view.roundNumber}
              </span>
            ) : (
              <span className="font-mono-tabular rounded-md border border-white/10 bg-[#101412] px-2.5 py-1 font-medium text-[#ebe5d8]">
                Ronde {view.roundNumber}/{view.maxRounds}
              </span>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d4a24c]/40 bg-[#d4a24c]/15 px-3 py-1 font-mono-tabular text-xs font-bold text-[#f3dfb8]">
            <Coins className="h-3.5 w-3.5 text-[#f5c451]" />
            Pot: {view.pot} chip
          </div>
        </div>

        {/* Phase 1: BETTING */}
        {view.phase === "BETTING" && (
          <div className="flex flex-col items-center gap-3.5 rounded-xl border border-white/10 bg-[#101613] px-4 py-5 text-center">
            <div className="space-y-1">
              <p className="font-display text-lg text-[#f3dfb8] sm:text-xl">
                Pasang Taruhan Ronde {view.roundNumber}
              </p>
              <p className="text-xs text-[#9c9689]">
                Taruhan ronde = rata-rata pilihan kalian berdua (maks. chip terkecil).
              </p>
            </div>

            {view.myBet !== null ? (
              <div className="flex flex-col items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-5 py-3">
                <span className="text-xs font-semibold text-emerald-200">
                  ✓ Kamu memasang {view.myBet} chip
                </span>
                <span className="text-[11px] text-[#9c9689]">
                  Menunggu {opponent?.name ?? "lawan"} mengunci taruhan...
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {betOptions.map((opt) => (
                  <button
                    key={opt.amount}
                    type="button"
                    onClick={() =>
                      onAction({ type: "PLACE_BET", amount: opt.amount })
                    }
                    className={`min-h-[44px] rounded-xl border px-4 py-2 font-mono-tabular text-xs font-bold transition-all active:scale-95 sm:text-sm cursor-pointer ${
                      opt.isAllIn
                        ? "border-rose-400/60 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                        : "border-[#d4a24c]/50 bg-[#1a221c] text-[#f3dfb8] hover:border-[#f5c451] hover:bg-[#222d25]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Phase 2/3/4: PLAYING / ROUND_END / MATCH_END */}
        {view.phase !== "BETTING" && (
          <>
            {/* Opponent Hand */}
            <div className="flex flex-col items-center gap-2.5 rounded-xl border border-white/10 bg-[#101613] px-3 py-3.5">
              <div className="flex w-full items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#cfc8ba]">
                  Kartu {opponent?.name ?? "Lawan"}
                </span>
                <span className="font-mono-tabular font-bold text-[#f3dfb8]">
                  {view.opponentTotal !== null
                    ? `Total: ${view.opponentTotal}`
                    : `${view.opponentHand.length} kartu (1 tertutup)`}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 py-1">
                {view.opponentHand.map((card, idx) => (
                  <PlayingCardView key={card?.id ?? `hidden-${idx}`} card={card} />
                ))}
              </div>
            </div>

            {/* My Hand */}
            <div className="flex flex-col items-center gap-2.5 rounded-xl border border-[#d4a24c]/25 bg-[#121a16] px-3 py-3.5">
              <div className="flex w-full items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#ebe5d8]">Kartumu</span>
                <span
                  className={`font-mono-tabular rounded-md px-2 py-0.5 font-bold ${
                    view.myEval.isBust
                      ? "bg-rose-500/20 text-rose-300"
                      : view.myEval.total === 21
                        ? "bg-emerald-500/20 text-emerald-200"
                        : "bg-white/8 text-[#f3dfb8]"
                  }`}
                >
                  {view.myEval.isBlackjack
                    ? "BLACKJACK 21!"
                    : view.myEval.isBust
                      ? `BUST (${view.myEval.total})`
                      : `Total: ${view.myEval.total}${view.myEval.isSoft ? " (Soft)" : ""}`}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 py-1">
                {view.myHand.map((card) => (
                  <PlayingCardView key={card.id} card={card} />
                ))}
              </div>

              {/* Action Controls */}
              {view.phase === "PLAYING" && (
                <div className="w-full pt-1">
                  {canAct ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleHit}
                        className="flex min-h-[50px] flex-col items-center justify-center rounded-xl border border-[#d4a24c]/60 bg-[#d4a24c] px-4 py-2 text-[#111210] shadow-md transition-all hover:bg-[#dfb263] active:scale-95 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 text-sm font-extrabold sm:text-base">
                          <Plus className="h-4 w-4" />
                          HIT
                        </span>
                        <span className="hidden text-[10px] opacity-75 sm:inline">
                          Ambil Kartu (H / Spasi)
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleStand}
                        className="flex min-h-[50px] flex-col items-center justify-center rounded-xl border border-emerald-400/45 bg-emerald-600/25 px-4 py-2 text-emerald-100 transition-all hover:bg-emerald-600/35 active:scale-95 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 text-sm font-extrabold sm:text-base">
                          <Hand className="h-4 w-4" />
                          STAND
                        </span>
                        <span className="hidden text-[10px] text-emerald-200/75 sm:inline">
                          Cukup (S / Enter)
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-[#cfc8ba]">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span>
                        Kartumu terkunci — menunggu {opponent?.name ?? "lawan"} selesai...
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Round End Banner */}
        {view.phase === "ROUND_END" && roundResultText && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-[#d4a24c]/35 bg-[#121915] px-4 py-4 text-center">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f3dfb8] sm:text-sm">
              <Sparkles className="h-4 w-4 text-[#f5c451]" />
              <span>{roundResultText}</span>
            </div>

            <button
              type="button"
              disabled={myReadyNext}
              onClick={() => onAction({ type: "NEXT_ROUND" })}
              className="min-h-[42px] rounded-lg bg-[#d4a24c] px-5 py-2 text-xs font-semibold text-[#111210] transition-colors hover:bg-[#dfb263] disabled:opacity-50 cursor-pointer"
            >
              {myReadyNext
                ? `✓ Menunggu ${opponent?.name ?? "lawan"}...`
                : `Lanjut ke Ronde ${view.roundNumber + 1}`}
            </button>
          </div>
        )}

        {/* Match End Banner */}
        {(room.phase === "MATCH_OVER" || view.phase === "MATCH_END") && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-[#d4a24c]/35 bg-[#121915]/95 px-4 py-4 text-center">
            <div className="space-y-1">
              <p className="font-display text-xl text-[#f3dfb8] sm:text-2xl">
                {winner?.id === playerId
                  ? "Kamu Menang!"
                  : `${winner?.name ?? "Lawan"} Menang!`}
              </p>
              {roundResultText && (
                <p className="text-xs text-[#cfc8ba]">{roundResultText}</p>
              )}
              <p className="font-mono-tabular text-xs text-[#a9b5ab]">
                {view.matchEndReason === "BANKRUPT"
                  ? "Menang KO — chip lawan habis!"
                  : `Chip akhir: Kamu ${myChips} – ${oppChips} ${opponent?.name ?? "Lawan"}`}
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

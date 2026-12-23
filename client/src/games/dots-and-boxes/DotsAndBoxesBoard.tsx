import { useEffect, useMemo, useState } from "react";
import { m } from "framer-motion";
import { Flame, Sparkles, Trophy } from "lucide-react";
import {
  DOTS_BOXES_GRID,
  DOTS_GRID_POINTS,
  DOTS_MAJORITY_BOXES,
  getBoxesCompletedByEdge,
  type DotsAndBoxesView,
  type DotsEdgeOrientation,
  type PublicPlayer,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

interface HoverEdge {
  orientation: DotsEdgeOrientation;
  row: number;
  col: number;
}

const BOARD_PAD = 0.28;
const TOTAL_UNITS = DOTS_BOXES_GRID + BOARD_PAD * 2;
const EDGE_THICKNESS = 0.12;
const EDGE_INSET = 0.08;
const HIT_INSET = 0.2;
const HIT_BAND = 0.38;
const BOX_INSET = 0.14;
const DOT_SIZE = 0.2;

function toPct(units: number): string {
  return `${(units / TOTAL_UNITS) * 100}%`;
}

function getPlayerInitial(name: string | undefined, seat: 0 | 1): string {
  const trimmed = name?.trim();
  if (!trimmed) return seat === 0 ? "1" : "2";
  return trimmed.slice(0, 1).toUpperCase();
}

function getSeatStyle(seat: 0 | 1): {
  dot: string;
  barFill: string;
  edgeBg: string;
  edgePreviewBg: string;
  boxBg: string;
  boxPreviewBg: string;
  boxText: string;
  ringColor: string;
} {
  if (seat === 0) {
    return {
      dot: "bg-[#d4a24c]",
      barFill: "bg-gradient-to-r from-[#b5812c] to-[#e4b862]",
      edgeBg: "bg-gradient-to-r from-[#e5ba67] via-[#d4a24c] to-[#b5812c]",
      edgePreviewBg: "bg-[#d4a24c]/55 shadow-[0_0_10px_rgba(212,162,76,0.55)]",
      boxBg: "border-[#d4a24c]/45 bg-[#d4a24c]/22",
      boxPreviewBg: "border-[#f3c96f]/65 bg-[#d4a24c]/14",
      boxText: "text-[#f8e6bd]",
      ringColor: "ring-[#d4a24c]/45",
    };
  }
  return {
    dot: "bg-[#ef6458]",
    barFill: "bg-gradient-to-r from-[#b83429] to-[#ef6458]",
    edgeBg: "bg-gradient-to-r from-[#f07368] via-[#d9483b] to-[#b53227]",
    edgePreviewBg: "bg-[#ef6458]/55 shadow-[0_0_10px_rgba(239,100,88,0.55)]",
    boxBg: "border-[#ef6458]/45 bg-[#d9483b]/22",
    boxPreviewBg: "border-[#f5978f]/65 bg-[#d9483b]/14",
    boxText: "text-[#fcd0cc]",
    ringColor: "ring-[#ef6458]/45",
  };
}

interface PlayerScoreCardProps {
  player: PublicPlayer | undefined;
  isMe: boolean;
  isTurn: boolean;
  score: number;
  chainStreak: number;
  clinched: boolean;
}

function PlayerScoreCard({
  player,
  isMe,
  isTurn,
  score,
  chainStreak,
  clinched,
}: PlayerScoreCardProps) {
  const seat = player?.seat ?? 0;
  const style = getSeatStyle(seat);

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
        isTurn
          ? "border-[#d4a24c]/70 bg-[#1c2119]"
          : "border-white/10 bg-[#151814]"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold text-[#111210] shadow-inner ${style.dot}`}
        >
          {getPlayerInitial(player?.name, seat)}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1 truncate text-xs font-medium text-[#ebe5d8] sm:text-sm">
            <span className="truncate">{player?.name ?? "Pemain"}</span>
            {isMe && (
              <span className="shrink-0 text-[10px] text-[#9c9689] sm:text-[11px]">
                (kamu)
              </span>
            )}
          </div>
          {chainStreak >= 2 ? (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-300">
              <Flame className="h-3 w-3" />
              Rantai {chainStreak}×
            </span>
          ) : clinched ? (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-300">
              <Trophy className="h-3 w-3" />
              Unggul mutlak
            </span>
          ) : (
            <span className="text-[10px] text-[#8d968d]">
              {isTurn ? "Sedang giliran" : "Menunggu"}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-baseline gap-1">
        <span className="font-mono-tabular text-xl font-bold text-[#f3dfb8] sm:text-2xl">
          {score}
        </span>
        <span className="text-[10px] text-[#8d968d]">kotak</span>
      </div>
    </div>
  );
}

/**
 * Interactive 5x5 boxes (6x6 dots, 25 anti-draw boxes) Dots & Boxes 1v1 board.
 */
export function DotsAndBoxesBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as DotsAndBoxesView | null;
  const [hoverEdge, setHoverEdge] = useState<HoverEdge | null>(null);

  useEffect(() => {
    if (lastEvents.length === 0) return;
    const wonEvent = lastEvents.find((e) => e.type === "MATCH_WON");
    if (wonEvent) {
      soundManager.play("win");
      return;
    }
    const claimedEvent = lastEvents.find((e) => e.type === "BOXES_CLAIMED");
    if (claimedEvent) {
      const count = Number(claimedEvent.payload?.count ?? 0);
      const chainCount = Number(claimedEvent.payload?.chainCount ?? 0);
      soundManager.play(count >= 2 || chainCount >= 3 ? "cheer" : "reveal");
      return;
    }
    if (lastEvents.some((e) => e.type === "EDGE_PLACED")) {
      soundManager.play("click");
    }
  }, [lastEvents]);

  useEffect(() => {
    setHoverEdge(null);
  }, [view?.moveCount, view?.phase]);

  const me = room.players.find((p) => p.id === playerId);
  const opponent = room.players.find((p) => p.id !== playerId);

  const playerById = useMemo(() => {
    const map = new Map<string, PublicPlayer>();
    for (const p of room.players) {
      map.set(p.id, p);
    }
    return map;
  }, [room.players]);

  const isMyTurn =
    Boolean(view) &&
    view?.phase === "PLAYING" &&
    view.currentTurnPlayerId === playerId;

  const previewCompletedSet = useMemo(() => {
    const set = new Set<string>();
    if (!view || !isMyTurn || !hoverEdge) return set;
    const boxes = getBoxesCompletedByEdge(
      view.hEdges,
      view.vEdges,
      hoverEdge.orientation,
      hoverEdge.row,
      hoverEdge.col
    );
    for (const b of boxes) {
      set.add(`${b.row},${b.col}`);
    }
    return set;
  }, [view, isMyTurn, hoverEdge]);

  const lastCompletedSet = useMemo(() => {
    const set = new Set<string>();
    if (!view?.lastMove) return set;
    for (const b of view.lastMove.completedBoxes) {
      set.add(`${b.row},${b.col}`);
    }
    return set;
  }, [view?.lastMove]);

  if (!view) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#9c9689]">
        Menyiapkan papan Dots &amp; Boxes...
      </div>
    );
  }

  const mySeat: 0 | 1 = me?.seat ?? 0;
  const oppSeat: 0 | 1 = opponent?.seat ?? (mySeat === 0 ? 1 : 0);
  const myStyle = getSeatStyle(mySeat);
  const oppStyle = getSeatStyle(oppSeat);

  const myScore = (me ? view.scores[me.id] : 0) ?? 0;
  const oppScore = (opponent ? view.scores[opponent.id] : 0) ?? 0;
  const myChain = (me ? view.chainStreaks[me.id] : 0) ?? 0;
  const oppChain = (opponent ? view.chainStreaks[opponent.id] : 0) ?? 0;
  const myBestChain = (me ? view.bestChains[me.id] : 0) ?? 0;
  const winner = room.players.find((p) => p.id === view.winnerId);
  const bothReady =
    room.players.length === 2 && room.players.every((p) => p.ready);

  const handlePlaceEdge = (
    orientation: DotsEdgeOrientation,
    row: number,
    col: number
  ) => {
    if (!isMyTurn) return;
    const existing =
      orientation === "H" ? view.hEdges[row]?.[col] : view.vEdges[row]?.[col];
    if (existing !== null) return;
    setHoverEdge(null);
    onAction({ type: "PLACE_EDGE", orientation, row, col });
  };

  const lastMoveActor = view.lastMove
    ? playerById.get(view.lastMove.playerId)
    : undefined;
  const lastMoveText = (() => {
    if (!view.lastMove || view.lastMove.completedBoxes.length === 0) return null;
    const actorName =
      lastMoveActor?.id === playerId ? "Kamu" : (lastMoveActor?.name ?? "Lawan");
    const count = view.lastMove.completedBoxes.length;
    const chain = view.lastMove.chainCount;
    if (count === 2) {
      return `DOUBLE! ${actorName} tutup 2 kotak sekaligus${chain >= 3 ? ` (Rantai ${chain}×)` : ""}!`;
    }
    if (chain >= 2) {
      return `${actorName} panen kotak beruntun (Rantai ${chain}×)!`;
    }
    return `${actorName} menutup 1 kotak & dapat jalan lagi!`;
  })();

  const myBarPct = (myScore / view.totalBoxes) * 100;
  const oppBarPct = (oppScore / view.totalBoxes) * 100;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-2.5 px-2.5 py-2.5 sm:gap-4 sm:px-4 sm:py-5">
      {/* Players & Score Strip */}
      <div className="grid grid-cols-2 gap-2">
        <PlayerScoreCard
          player={me}
          isMe
          isTurn={isMyTurn}
          score={myScore}
          chainStreak={myChain}
          clinched={myScore >= DOTS_MAJORITY_BOXES}
        />
        <PlayerScoreCard
          player={opponent}
          isMe={false}
          isTurn={view.phase === "PLAYING" && !isMyTurn}
          score={oppScore}
          chainStreak={oppChain}
          clinched={oppScore >= DOTS_MAJORITY_BOXES}
        />
      </div>

      {/* Turn & Progress Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141714] px-3.5 py-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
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
                ? "Kamu menguasai papan Dots & Boxes!"
                : `${winner?.name ?? "Lawan"} menguasai papan Dots & Boxes!`
              : isMyTurn
                ? myChain > 0
                  ? "Bonus giliran! Lanjutkan panen kotakmu."
                  : "Giliranmu: tarik 1 garis antar titik"
                : `Menunggu ${opponent?.name ?? "lawan"} menarik garis...`}
          </span>
        </div>

        <span className="font-mono-tabular shrink-0 text-[11px] text-[#9c9689]">
          {view.claimedBoxes}/{view.totalBoxes} kotak • {view.placedEdges}/{view.totalEdges} garis
        </span>
      </div>

      {/* Board Surface */}
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#151916] p-3 shadow-xl sm:p-4">
        {/* Territory Tug-of-War Progress Bar */}
        <div className="flex w-full max-w-[460px] flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8d968d]">
            <span>Target menang: {DOTS_MAJORITY_BOXES} kotak (anti-seri)</span>
            {lastMoveText ? (
              <span className="inline-flex items-center gap-1 font-medium text-[#f3dfb8]">
                <Sparkles className="h-3 w-3 text-[#d4a24c]" />
                {lastMoveText}
              </span>
            ) : (
              <span className="text-[10px] text-[#7c847c]">
                Papan {DOTS_BOXES_GRID}×{DOTS_BOXES_GRID}
              </span>
            )}
          </div>

          <div className="relative h-2 w-full overflow-hidden rounded-full border border-white/10 bg-[#0d110e]">
            <div
              className={`absolute bottom-0 left-0 top-0 transition-all duration-300 ${myStyle.barFill}`}
              style={{ width: `${myBarPct}%` }}
            />
            <div
              className={`absolute bottom-0 right-0 top-0 transition-all duration-300 ${oppStyle.barFill}`}
              style={{ width: `${oppBarPct}%` }}
            />
            {/* Majority 50% threshold tick */}
            <div
              className="pointer-events-none absolute bottom-0 top-0 left-1/2 w-[2px] -translate-x-1/2 bg-white/45"
              title="Batas mayoritas 13 kotak"
            />
          </div>
        </div>

        {/* 6x6 Dots & 5x5 Boxes Interactive Grid */}
        <div className="relative aspect-square w-full max-w-[460px] select-none rounded-xl border border-[#2c3830] bg-[#0b0e0c] shadow-inner">
          <div className="absolute inset-2 sm:inset-3">
            {/* Layer 1: Claimed & Hover-Preview Boxes */}
            {Array.from({ length: DOTS_BOXES_GRID }).map((_, r) =>
              Array.from({ length: DOTS_BOXES_GRID }).map((__, c) => {
                const ownerId = view.boxes[r]?.[c] ?? null;
                const isPreviewComplete =
                  ownerId === null && previewCompletedSet.has(`${r},${c}`);
                const isJustCompleted = lastCompletedSet.has(`${r},${c}`);

                if (!ownerId && !isPreviewComplete) {
                  return (
                    <div
                      key={`box-${r}-${c}`}
                      style={{
                        top: toPct(BOARD_PAD + r + BOX_INSET),
                        left: toPct(BOARD_PAD + c + BOX_INSET),
                        width: toPct(1 - BOX_INSET * 2),
                        height: toPct(1 - BOX_INSET * 2),
                      }}
                      className="pointer-events-none absolute rounded-lg border border-white/[0.03] bg-white/[0.015]"
                    />
                  );
                }

                if (isPreviewComplete) {
                  return (
                    <div
                      key={`box-${r}-${c}`}
                      style={{
                        top: toPct(BOARD_PAD + r + BOX_INSET),
                        left: toPct(BOARD_PAD + c + BOX_INSET),
                        width: toPct(1 - BOX_INSET * 2),
                        height: toPct(1 - BOX_INSET * 2),
                      }}
                      className={`pointer-events-none absolute flex items-center justify-center rounded-lg border border-dashed transition-opacity ${myStyle.boxPreviewBg}`}
                    >
                      <span
                        className={`font-mono-tabular text-xs font-bold ${myStyle.boxText}`}
                      >
                        +1
                      </span>
                    </div>
                  );
                }

                const owner = ownerId ? playerById.get(ownerId) : undefined;
                const ownerSeat: 0 | 1 = owner?.seat ?? 0;
                const style = getSeatStyle(ownerSeat);

                return (
                  <m.div
                    key={`box-${r}-${c}`}
                    initial={
                      isJustCompleted
                        ? { scale: 0.45, opacity: 0 }
                        : false
                    }
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 420, damping: 24 }}
                    style={{
                      top: toPct(BOARD_PAD + r + BOX_INSET),
                      left: toPct(BOARD_PAD + c + BOX_INSET),
                      width: toPct(1 - BOX_INSET * 2),
                      height: toPct(1 - BOX_INSET * 2),
                    }}
                    className={`pointer-events-none absolute flex items-center justify-center rounded-lg border ${style.boxBg} ${
                      isJustCompleted ? "ring-1 ring-[#fff4d4]/60" : ""
                    }`}
                  >
                    <span
                      className={`font-display text-lg font-bold tracking-tight sm:text-xl ${style.boxText}`}
                    >
                      {getPlayerInitial(owner?.name, ownerSeat)}
                    </span>
                  </m.div>
                );
              })
            )}

            {/* Layer 2: Horizontal Edges (6 rows x 5 cols) */}
            {Array.from({ length: DOTS_GRID_POINTS }).map((_, r) =>
              Array.from({ length: DOTS_BOXES_GRID }).map((__, c) => {
                const ownerId = view.hEdges[r]?.[c] ?? null;
                const isClaimed = ownerId !== null;
                const isHovered =
                  isMyTurn &&
                  !isClaimed &&
                  hoverEdge?.orientation === "H" &&
                  hoverEdge.row === r &&
                  hoverEdge.col === c;
                const isLastMoveEdge =
                  view.lastMove?.orientation === "H" &&
                  view.lastMove.row === r &&
                  view.lastMove.col === c;
                const ownerSeat: 0 | 1 =
                  (ownerId ? playerById.get(ownerId)?.seat : undefined) ?? 0;
                const style = getSeatStyle(ownerSeat);
                const interactive = isMyTurn && !isClaimed;

                return (
                  <button
                    key={`h-${r}-${c}`}
                    type="button"
                    disabled={!interactive}
                    onClick={() => handlePlaceEdge("H", r, c)}
                    onMouseEnter={() =>
                      interactive &&
                      setHoverEdge({ orientation: "H", row: r, col: c })
                    }
                    onMouseLeave={() => setHoverEdge(null)}
                    onFocus={() =>
                      interactive &&
                      setHoverEdge({ orientation: "H", row: r, col: c })
                    }
                    onBlur={() => setHoverEdge(null)}
                    style={{
                      top: toPct(BOARD_PAD + r - HIT_BAND / 2),
                      left: toPct(BOARD_PAD + c + HIT_INSET),
                      width: toPct(1 - HIT_INSET * 2),
                      height: toPct(HIT_BAND),
                    }}
                    className={`group absolute z-20 flex items-center justify-center bg-transparent focus:outline-none ${
                      interactive ? "cursor-pointer" : "cursor-default"
                    }`}
                    aria-label={`Garis horizontal baris ${r + 1} kolom ${c + 1}${isClaimed ? " (sudah terisi)" : ""}`}
                  >
                    <span
                      style={{
                        width: `${((1 - EDGE_INSET * 2) / (1 - HIT_INSET * 2)) * 100}%`,
                        height: `${(EDGE_THICKNESS / HIT_BAND) * 100}%`,
                      }}
                      className={`block shrink-0 rounded-full transition-all duration-150 ${
                        isClaimed
                          ? `${style.edgeBg} shadow-sm ${
                              isLastMoveEdge
                                ? "ring-2 ring-[#fff4d4]/85"
                                : ""
                            }`
                          : isHovered
                            ? myStyle.edgePreviewBg
                            : interactive
                              ? "bg-white/[0.08] group-hover:bg-white/25"
                              : "bg-white/[0.05]"
                      }`}
                    />
                  </button>
                );
              })
            )}

            {/* Layer 3: Vertical Edges (5 rows x 6 cols) */}
            {Array.from({ length: DOTS_BOXES_GRID }).map((_, r) =>
              Array.from({ length: DOTS_GRID_POINTS }).map((__, c) => {
                const ownerId = view.vEdges[r]?.[c] ?? null;
                const isClaimed = ownerId !== null;
                const isHovered =
                  isMyTurn &&
                  !isClaimed &&
                  hoverEdge?.orientation === "V" &&
                  hoverEdge.row === r &&
                  hoverEdge.col === c;
                const isLastMoveEdge =
                  view.lastMove?.orientation === "V" &&
                  view.lastMove.row === r &&
                  view.lastMove.col === c;
                const ownerSeat: 0 | 1 =
                  (ownerId ? playerById.get(ownerId)?.seat : undefined) ?? 0;
                const style = getSeatStyle(ownerSeat);
                const interactive = isMyTurn && !isClaimed;

                return (
                  <button
                    key={`v-${r}-${c}`}
                    type="button"
                    disabled={!interactive}
                    onClick={() => handlePlaceEdge("V", r, c)}
                    onMouseEnter={() =>
                      interactive &&
                      setHoverEdge({ orientation: "V", row: r, col: c })
                    }
                    onMouseLeave={() => setHoverEdge(null)}
                    onFocus={() =>
                      interactive &&
                      setHoverEdge({ orientation: "V", row: r, col: c })
                    }
                    onBlur={() => setHoverEdge(null)}
                    style={{
                      top: toPct(BOARD_PAD + r + HIT_INSET),
                      left: toPct(BOARD_PAD + c - HIT_BAND / 2),
                      width: toPct(HIT_BAND),
                      height: toPct(1 - HIT_INSET * 2),
                    }}
                    className={`group absolute z-20 flex items-center justify-center bg-transparent focus:outline-none ${
                      interactive ? "cursor-pointer" : "cursor-default"
                    }`}
                    aria-label={`Garis vertikal baris ${r + 1} kolom ${c + 1}${isClaimed ? " (sudah terisi)" : ""}`}
                  >
                    <span
                      style={{
                        width: `${(EDGE_THICKNESS / HIT_BAND) * 100}%`,
                        height: `${((1 - EDGE_INSET * 2) / (1 - HIT_INSET * 2)) * 100}%`,
                      }}
                      className={`block shrink-0 rounded-full transition-all duration-150 ${
                        isClaimed
                          ? `${style.edgeBg} shadow-sm ${
                              isLastMoveEdge
                                ? "ring-2 ring-[#fff4d4]/85"
                                : ""
                            }`
                          : isHovered
                            ? myStyle.edgePreviewBg
                            : interactive
                              ? "bg-white/[0.08] group-hover:bg-white/25"
                              : "bg-white/[0.05]"
                      }`}
                    />
                  </button>
                );
              })
            )}

            {/* Layer 4: 6x6 Dots (always rendered cleanly above line endpoints) */}
            {Array.from({ length: DOTS_GRID_POINTS }).map((_, r) =>
              Array.from({ length: DOTS_GRID_POINTS }).map((__, c) => {
                const isAdjacentToHover =
                  hoverEdge !== null &&
                  ((hoverEdge.orientation === "H" &&
                    hoverEdge.row === r &&
                    (hoverEdge.col === c || hoverEdge.col + 1 === c)) ||
                    (hoverEdge.orientation === "V" &&
                      hoverEdge.col === c &&
                      (hoverEdge.row === r || hoverEdge.row + 1 === r)));

                return (
                  <div
                    key={`dot-${r}-${c}`}
                    style={{
                      top: toPct(BOARD_PAD + r - DOT_SIZE / 2),
                      left: toPct(BOARD_PAD + c - DOT_SIZE / 2),
                      width: toPct(DOT_SIZE),
                      height: toPct(DOT_SIZE),
                    }}
                    className={`pointer-events-none absolute z-30 rounded-full border transition-transform duration-150 ${
                      isAdjacentToHover
                        ? "scale-125 border-white bg-[#fff6e3] shadow-[0_0_10px_rgba(255,244,212,0.85)]"
                        : "border-[#ebe5d8]/40 bg-[#d8d1c2] shadow-[0_1px_4px_rgba(0,0,0,0.75)]"
                    }`}
                  />
                );
              })
            )}
          </div>
        </div>

        {/* Helper Hint Footer */}
        {view.phase === "PLAYING" && (
          <p className="text-center text-[11px] text-[#8d968d]">
            Tap celah di antara 2 titik untuk menarik garis. Menutup sisi ke-4 sebuah kotak memberi poin + giliran tambahan.
          </p>
        )}

        {/* Match End Banner */}
        {(room.phase === "MATCH_OVER" || view.phase === "MATCH_END") && (
          <div className="flex w-full max-w-[460px] flex-col items-center gap-3 rounded-xl border border-[#d4a24c]/35 bg-[#121915]/95 px-4 py-4 text-center">
            <div className="space-y-1">
              <p className="font-display text-xl text-[#f3dfb8] sm:text-2xl">
                {winner?.id === playerId
                  ? "Kamu Menang!"
                  : `${winner?.name ?? "Lawan"} Menang!`}
              </p>
              <p className="font-mono-tabular text-xs text-[#a9b5ab]">
                Skor akhir: {myScore} – {oppScore} • Rantai terbaikmu:{" "}
                {myBestChain}×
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

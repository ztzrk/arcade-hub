import { useEffect, useMemo, useState } from "react";
import { m } from "framer-motion";
import { Check, Footprints, Flag, Minus, RotateCw, ShieldAlert, X } from "lucide-react";
import {
  BLOCKABLE_SIZE,
  BLOCKABLE_WALL_GRID,
  BLOCKABLE_WALL_LIMIT,
  getLegalPawnMoves,
  validateWallPlacement,
  type BlockableOrientation,
  type BlockablePos,
  type BlockableView,
  type PublicPlayer,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

type InputMode = "MOVE" | "WALL_H" | "WALL_V";

interface PendingWall {
  row: number;
  col: number;
  orientation: BlockableOrientation;
}

const GAP_RATIO = 0.26;
const TOTAL_UNITS = BLOCKABLE_SIZE + (BLOCKABLE_SIZE - 1) * GAP_RATIO;

function toPct(units: number): string {
  return `${(units / TOTAL_UNITS) * 100}%`;
}

function toDisplayPos(pos: BlockablePos, rotated: boolean): BlockablePos {
  return rotated
    ? { row: BLOCKABLE_SIZE - 1 - pos.row, col: BLOCKABLE_SIZE - 1 - pos.col }
    : pos;
}

function toDisplayWall(
  wall: { row: number; col: number; orientation: BlockableOrientation },
  rotated: boolean
): { row: number; col: number; orientation: BlockableOrientation } {
  return rotated
    ? {
        row: BLOCKABLE_WALL_GRID - 1 - wall.row,
        col: BLOCKABLE_WALL_GRID - 1 - wall.col,
        orientation: wall.orientation,
      }
    : wall;
}

function getPawnStyle(seat: 0 | 1): {
  bg: string;
  ring: string;
  wallBg: string;
  cellHighlight: string;
  label: string;
} {
  if (seat === 0) {
    return {
      bg: "bg-gradient-to-br from-[#f3c96f] via-[#d4a24c] to-[#9b6f23]",
      ring: "border-[#fbe6b5]/85",
      wallBg: "bg-gradient-to-br from-[#e2b45d] to-[#b5812c]",
      cellHighlight: "border-[#f3c96f]/55 bg-[#d4a24c]/15",
      label: "Emas",
    };
  }
  return {
    bg: "bg-gradient-to-br from-[#f07368] via-[#d9483b] to-[#982920]",
    ring: "border-[#f9b5af]/85",
    wallBg: "bg-gradient-to-br from-[#e05d52] to-[#ad3228]",
    cellHighlight: "border-[#f07368]/55 bg-[#d9483b]/15",
    label: "Merah",
  };
}

function WallPips({ remaining, total }: { remaining: number; total: number }) {
  return (
    <div className="flex items-center gap-[2px] sm:gap-0.5" title={`${remaining}/${total} tembok tersisa`}>
      {Array.from({ length: total }).map((_, idx) => (
        <span
          key={idx}
          className={`h-2.5 w-1 rounded-[1.5px] transition-colors sm:h-3 sm:w-1.5 sm:rounded-[2px] ${
            idx < remaining
              ? "bg-[#d4a24c] shadow-[0_0_6px_rgba(212,162,76,0.35)]"
              : "bg-white/10"
          }`}
        />
      ))}
    </div>
  );
}

function PlayerStatusCard({
  player,
  isMe,
  isTurn,
  wallsRemaining,
  targetLabel,
}: {
  player: PublicPlayer | undefined;
  isMe: boolean;
  isTurn: boolean;
  wallsRemaining: number;
  targetLabel: string;
}) {
  const seat = player?.seat ?? 0;
  const style = getPawnStyle(seat);

  return (
    <div
      className={`flex flex-col justify-between gap-1.5 rounded-xl border px-2.5 py-2 transition-colors sm:flex-row sm:items-center sm:gap-2 sm:px-3 ${
        isTurn
          ? "border-[#d4a24c]/70 bg-[#1c2119]"
          : "border-white/10 bg-[#151814]"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`h-3.5 w-3.5 shrink-0 rounded-full border shadow-inner sm:h-4 sm:w-4 ${style.bg} ${style.ring}`}
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1 truncate text-xs font-medium text-[#ebe5d8] sm:text-sm">
            <span className="truncate">{player?.name ?? "Pemain"}</span>
            {isMe && <span className="shrink-0 text-[10px] text-[#9c9689] sm:text-[11px]">(kamu)</span>}
          </div>
          <p className="truncate text-[10px] text-[#8d968d]">{targetLabel}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-1.5 shrink-0 sm:flex-col sm:items-end sm:gap-1">
        <WallPips remaining={wallsRemaining} total={BLOCKABLE_WALL_LIMIT} />
        <span className="font-mono-tabular text-[10px] text-[#a9b5ab]">
          {wallsRemaining} <span className="hidden sm:inline">tembok</span>
        </span>
      </div>
    </div>
  );
}

/**
 * Interactive 9x9 Quoridor-style 1v1 board with personal bottom-to-top POV
 * and safe wall preview validation before confirmation.
 */
export function BlockableBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as BlockableView | null;
  const [mode, setMode] = useState<InputMode>("MOVE");
  const [selectedWall, setSelectedWall] = useState<PendingWall | null>(null);
  const [hoverWall, setHoverWall] = useState<PendingWall | null>(null);

  useEffect(() => {
    for (const ev of lastEvents) {
      if (ev.type === "PAWN_MOVED") soundManager.play("card");
      if (ev.type === "WALL_PLACED") soundManager.play("click");
      if (ev.type === "MATCH_WON") soundManager.play("win");
    }
  }, [lastEvents]);

  useEffect(() => {
    setSelectedWall(null);
    setHoverWall(null);
    setMode("MOVE");
  }, [view?.moveCount, view?.phase]);

  const me = room.players.find((p) => p.id === playerId);
  const opponent = room.players.find((p) => p.id !== playerId);
  const mySeat: 0 | 1 = me?.seat ?? 0;
  const isRotated = mySeat === 1;

  const seatByPlayerId = useMemo(() => {
    const map = new Map<string, 0 | 1>();
    for (const p of room.players) {
      map.set(p.id, p.seat);
    }
    return map;
  }, [room.players]);

  const myPlayerView = me ? view?.players[me.id] : undefined;
  const oppPlayerView = opponent ? view?.players[opponent.id] : undefined;
  const isMyTurn =
    Boolean(view) &&
    view?.phase === "PLAYING" &&
    view.currentTurnPlayerId === playerId;

  const legalMoveSet = useMemo(() => {
    const set = new Set<string>();
    if (!view || !isMyTurn || !myPlayerView || !oppPlayerView || mode !== "MOVE") {
      return set;
    }
    const legal = getLegalPawnMoves(
      myPlayerView.pos,
      oppPlayerView.pos,
      view.walls
    );
    for (const m of legal) {
      const disp = toDisplayPos(m, isRotated);
      set.add(`${disp.row},${disp.col}`);
    }
    return set;
  }, [view, isMyTurn, myPlayerView, oppPlayerView, mode, isRotated]);

  const activePreviewWall: PendingWall | null = useMemo(() => {
    if (!isMyTurn || mode === "MOVE") return null;
    const orientation: BlockableOrientation = mode === "WALL_H" ? "H" : "V";
    const candidate = selectedWall ?? hoverWall;
    if (!candidate) return null;
    return {
      row: candidate.row,
      col: candidate.col,
      orientation,
    };
  }, [isMyTurn, mode, selectedWall, hoverWall]);

  const wallValidation = useMemo(() => {
    if (!view || !activePreviewWall || !myPlayerView || !oppPlayerView) {
      return null;
    }
    return validateWallPlacement({
      row: activePreviewWall.row,
      col: activePreviewWall.col,
      orientation: activePreviewWall.orientation,
      wallsRemaining: myPlayerView.wallsRemaining,
      existingWalls: view.walls,
      pawns: [
        { pos: myPlayerView.pos, goalRow: myPlayerView.goalRow },
        { pos: oppPlayerView.pos, goalRow: oppPlayerView.goalRow },
      ],
    });
  }, [view, activePreviewWall, myPlayerView, oppPlayerView]);

  if (!view || !myPlayerView || !oppPlayerView) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#9c9689]">
        Menyiapkan papan Blockable...
      </div>
    );
  }

  const handleModeChange = (nextMode: InputMode) => {
    if (!isMyTurn) return;
    if (nextMode !== "MOVE" && myPlayerView.wallsRemaining <= 0) return;
    setMode(nextMode);
    if (nextMode === "MOVE") {
      setSelectedWall(null);
      setHoverWall(null);
    } else if (selectedWall) {
      setSelectedWall({
        ...selectedWall,
        orientation: nextMode === "WALL_H" ? "H" : "V",
      });
    }
  };

  const handleCellClick = (displayRow: number, displayCol: number) => {
    if (!isMyTurn || mode !== "MOVE") return;
    if (!legalMoveSet.has(`${displayRow},${displayCol}`)) return;
    const canonical = toDisplayPos({ row: displayRow, col: displayCol }, isRotated);
    onAction({ type: "MOVE_PAWN", row: canonical.row, col: canonical.col });
  };

  const handleIntersectionClick = (displayWr: number, displayWc: number) => {
    if (!isMyTurn || mode === "MOVE") return;
    const orientation: BlockableOrientation = mode === "WALL_H" ? "H" : "V";
    const canonical = toDisplayWall(
      { row: displayWr, col: displayWc, orientation },
      isRotated
    );

    const isSameSelected =
      selectedWall &&
      selectedWall.row === canonical.row &&
      selectedWall.col === canonical.col &&
      selectedWall.orientation === canonical.orientation;

    if (isSameSelected) {
      if (wallValidation?.valid) {
        onAction({
          type: "PLACE_WALL",
          row: canonical.row,
          col: canonical.col,
          orientation: canonical.orientation,
        });
        setSelectedWall(null);
        setHoverWall(null);
      }
      return;
    }

    setSelectedWall(canonical);
  };

  const handleConfirmWall = () => {
    if (!isMyTurn || !selectedWall || !wallValidation?.valid) return;
    onAction({
      type: "PLACE_WALL",
      row: selectedWall.row,
      col: selectedWall.col,
      orientation: selectedWall.orientation,
    });
    setSelectedWall(null);
    setHoverWall(null);
  };

  const myDispPos = toDisplayPos(myPlayerView.pos, isRotated);
  const oppDispPos = toDisplayPos(oppPlayerView.pos, isRotated);
  const myStyle = getPawnStyle(mySeat);
  const oppStyle = getPawnStyle(opponent?.seat ?? (mySeat === 0 ? 1 : 0));

  const winner = room.players.find((p) => p.id === view.winnerId);
  const bothReady =
    room.players.length === 2 && room.players.every((p) => p.ready);
  const isWallMode = mode !== "MOVE";

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-2.5 px-2.5 py-2.5 sm:gap-4 sm:px-4 sm:py-5">
      {/* Players & Walls Status */}
      <div className="grid grid-cols-2 gap-2">
        <PlayerStatusCard
          player={me}
          isMe
          isTurn={isMyTurn}
          wallsRemaining={myPlayerView.wallsRemaining}
          targetLabel="Target: atas ↑"
        />
        <PlayerStatusCard
          player={opponent}
          isMe={false}
          isTurn={view.phase === "PLAYING" && !isMyTurn}
          wallsRemaining={oppPlayerView.wallsRemaining}
          targetLabel="Target: bawah ↓"
        />
      </div>

      {/* Turn Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141714] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              view.phase === "MATCH_END"
                ? "bg-emerald-400"
                : isMyTurn
                  ? "animate-pulse bg-[#d4a24c]"
                  : "bg-[#68776c]"
            }`}
          />
          <span className="font-medium text-[#ebe5d8]">
            {view.phase === "MATCH_END"
              ? winner?.id === playerId
                ? "Kamu mencapai garis finish!"
                : `${winner?.name ?? "Lawan"} mencapai garis finish!`
              : isMyTurn
                ? isWallMode
                  ? "Pilih celah tembok, lalu konfirmasi"
                  : "Giliranmu: pilih kotak untuk melangkah"
                : `Menunggu ${opponent?.name ?? "lawan"}...`}
          </span>
        </div>
        <span className="font-mono-tabular text-[11px] text-[#9c9689]">
          Langkah #{view.moveCount}
        </span>
      </div>

      {/* Board Surface */}
      <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-white/10 bg-[#151916] p-2.5 shadow-xl sm:gap-3 sm:p-4">
        <div className="flex w-full max-w-[460px] items-center justify-between text-[11px] text-[#8d968d]">
          <span className="inline-flex items-center gap-1 text-[#d4a24c]">
            <Flag className="h-3 w-3" />
            Garis Finish Kamu
          </span>
          <span className="text-[10px] text-[#7c847c]">9×9 Grid</span>
        </div>

        <div className="relative aspect-square w-full max-w-[460px] select-none rounded-xl border border-[#2c3830] bg-[#0b0e0c] shadow-inner">
          <div className="absolute inset-2 sm:inset-2.5">
            {/* 9x9 Grid Cells */}
            {Array.from({ length: BLOCKABLE_SIZE }).map((_, dispR) =>
              Array.from({ length: BLOCKABLE_SIZE }).map((__, dispC) => {
                const isLegal = legalMoveSet.has(`${dispR},${dispC}`);
                const isMyFinishRow = dispR === 0;
                const isOppFinishRow = dispR === BLOCKABLE_SIZE - 1;
                const isMyCell =
                  myDispPos.row === dispR && myDispPos.col === dispC;
                const isOppCell =
                  oppDispPos.row === dispR && oppDispPos.col === dispC;
                const isLastMoveDest =
                  view.lastMove?.kind === "MOVE" &&
                  view.lastMove.to &&
                  toDisplayPos(view.lastMove.to, isRotated).row === dispR &&
                  toDisplayPos(view.lastMove.to, isRotated).col === dispC;

                return (
                  <button
                    key={`cell-${dispR}-${dispC}`}
                    type="button"
                    disabled={!isLegal}
                    onClick={() => handleCellClick(dispR, dispC)}
                    style={{
                      top: toPct(dispR * (1 + GAP_RATIO)),
                      left: toPct(dispC * (1 + GAP_RATIO)),
                      width: toPct(1),
                      height: toPct(1),
                    }}
                    className={`absolute flex items-center justify-center rounded-[5px] border transition-colors ${
                      isMyCell
                        ? myStyle.cellHighlight
                        : isOppCell
                          ? oppStyle.cellHighlight
                          : isMyFinishRow
                            ? "border-[#d4a24c]/30 bg-[#1a1f16]"
                            : isOppFinishRow
                              ? "border-[#d9483b]/20 bg-[#181414]"
                              : "border-white/6 bg-[#131814]"
                    } ${
                      isLegal
                        ? "cursor-pointer border-emerald-400/65 bg-emerald-500/18 hover:bg-emerald-500/28 active:scale-95"
                        : "cursor-default"
                    } ${
                      isLastMoveDest && !isLegal ? "ring-1 ring-white/25" : ""
                    }`}
                    aria-label={`Petak baris ${dispR + 1} kolom ${dispC + 1}`}
                  >
                    {isLegal && (
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                    )}
                  </button>
                );
              })
            )}

            {/* Placed Walls */}
            {view.walls.map((w) => {
              const dw = toDisplayWall(w, isRotated);
              const isHoriz = dw.orientation === "H";
              const seat = seatByPlayerId.get(w.ownerId) ?? 0;
              const style = getPawnStyle(seat);
              const isLatestWall =
                view.lastMove?.kind === "WALL" &&
                view.lastMove.wall?.row === w.row &&
                view.lastMove.wall?.col === w.col &&
                view.lastMove.wall?.orientation === w.orientation;

              const topUnits = isHoriz
                ? dw.row + 1 + dw.row * GAP_RATIO
                : dw.row * (1 + GAP_RATIO);
              const leftUnits = isHoriz
                ? dw.col * (1 + GAP_RATIO)
                : dw.col + 1 + dw.col * GAP_RATIO;
              const widthUnits = isHoriz ? 2 + GAP_RATIO : GAP_RATIO;
              const heightUnits = isHoriz ? GAP_RATIO : 2 + GAP_RATIO;

              return (
                <m.div
                  key={`wall-${w.row}-${w.col}-${w.orientation}`}
                  initial={isLatestWall ? { scale: 0.75, opacity: 0.5 } : false}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.18 }}
                  style={{
                    top: toPct(topUnits),
                    left: toPct(leftUnits),
                    width: toPct(widthUnits),
                    height: toPct(heightUnits),
                  }}
                  className={`pointer-events-none absolute z-10 rounded-full border border-white/25 shadow-md ${style.wallBg} ${
                    isLatestWall ? "ring-2 ring-[#fff4d4]/75" : ""
                  }`}
                />
              );
            })}

            {/* Preview Wall */}
            {activePreviewWall && wallValidation && (
              <div
                style={(() => {
                  const dw = toDisplayWall(activePreviewWall, isRotated);
                  const isHoriz = dw.orientation === "H";
                  const topUnits = isHoriz
                    ? dw.row + 1 + dw.row * GAP_RATIO
                    : dw.row * (1 + GAP_RATIO);
                  const leftUnits = isHoriz
                    ? dw.col * (1 + GAP_RATIO)
                    : dw.col + 1 + dw.col * GAP_RATIO;
                  return {
                    top: toPct(topUnits),
                    left: toPct(leftUnits),
                    width: toPct(isHoriz ? 2 + GAP_RATIO : GAP_RATIO),
                    height: toPct(isHoriz ? GAP_RATIO : 2 + GAP_RATIO),
                  };
                })()}
                className={`pointer-events-none absolute z-20 rounded-full border transition-all ${
                  wallValidation.valid
                    ? "border-emerald-200 bg-emerald-400/75 shadow-[0_0_12px_rgba(52,211,153,0.65)]"
                    : "border-rose-200 bg-rose-500/75 shadow-[0_0_12px_rgba(244,63,94,0.65)]"
                }`}
              />
            )}

            {/* Pawns */}
            <m.div
              initial={false}
              animate={{
                top: toPct(myDispPos.row * (1 + GAP_RATIO)),
                left: toPct(myDispPos.col * (1 + GAP_RATIO)),
              }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              style={{
                width: toPct(1),
                height: toPct(1),
              }}
              className="pointer-events-none absolute z-20 flex items-center justify-center"
            >
              <div
                className={`flex h-[76%] w-[76%] items-center justify-center rounded-full border-2 shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${myStyle.bg} ${myStyle.ring} ${
                  isMyTurn ? "ring-2 ring-[#fff7df]/90" : ""
                }`}
              >
                <span className="h-[36%] w-[36%] rounded-full bg-white/90 shadow-sm" />
              </div>
            </m.div>

            <m.div
              initial={false}
              animate={{
                top: toPct(oppDispPos.row * (1 + GAP_RATIO)),
                left: toPct(oppDispPos.col * (1 + GAP_RATIO)),
              }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              style={{
                width: toPct(1),
                height: toPct(1),
              }}
              className="pointer-events-none absolute z-20 flex items-center justify-center"
            >
              <div
                className={`flex h-[76%] w-[76%] items-center justify-center rounded-full border-2 shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${oppStyle.bg} ${oppStyle.ring} ${
                  view.phase === "PLAYING" && !isMyTurn
                    ? "ring-2 ring-[#fff7df]/70"
                    : ""
                }`}
              >
                <span className="h-[36%] w-[36%] rounded-full bg-black/40" />
              </div>
            </m.div>

            {/* Wall Intersection Hit Targets (only active in wall placement mode) */}
            {isMyTurn &&
              isWallMode &&
              Array.from({ length: BLOCKABLE_WALL_GRID }).map((_, dispWr) =>
                Array.from({ length: BLOCKABLE_WALL_GRID }).map((__, dispWc) => {
                  const orientation: BlockableOrientation =
                    mode === "WALL_H" ? "H" : "V";
                  const canonical = toDisplayWall(
                    { row: dispWr, col: dispWc, orientation },
                    isRotated
                  );
                  const isSelected =
                    selectedWall?.row === canonical.row &&
                    selectedWall?.col === canonical.col &&
                    selectedWall?.orientation === canonical.orientation;

                  const centerTop = dispWr + 1 + (dispWr + 0.5) * GAP_RATIO;
                  const centerLeft = dispWc + 1 + (dispWc + 0.5) * GAP_RATIO;
                  const hitSize = 1 + GAP_RATIO * 0.9;

                  return (
                    <button
                      key={`int-${dispWr}-${dispWc}`}
                      type="button"
                      onClick={() => handleIntersectionClick(dispWr, dispWc)}
                      onMouseEnter={() => setHoverWall(canonical)}
                      onMouseLeave={() => setHoverWall(null)}
                      style={{
                        top: toPct(centerTop - hitSize / 2),
                        left: toPct(centerLeft - hitSize / 2),
                        width: toPct(hitSize),
                        height: toPct(hitSize),
                      }}
                      className="group absolute z-30 flex cursor-pointer items-center justify-center bg-transparent focus:outline-none"
                      aria-label={`Persimpangan tembok ${dispWr + 1},${dispWc + 1}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full transition-transform ${
                          isSelected
                            ? "scale-125 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                            : "bg-white/20 group-hover:scale-125 group-hover:bg-white/60"
                        }`}
                      />
                    </button>
                  );
                })
              )}
          </div>
        </div>

        {/* Action Mode Controls */}
        {view.phase === "PLAYING" && (
          <div className="flex w-full max-w-[460px] flex-col gap-2">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={() => handleModeChange("MOVE")}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer disabled:cursor-default disabled:opacity-45 ${
                  mode === "MOVE"
                    ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-100"
                    : "border-white/12 bg-[#111512] text-[#cfc8ba] hover:bg-white/6"
                }`}
              >
                <Footprints className="h-3.5 w-3.5 shrink-0" />
                <span>Gerak Pion</span>
              </button>

              <button
                type="button"
                disabled={!isMyTurn || myPlayerView.wallsRemaining <= 0}
                onClick={() => handleModeChange("WALL_H")}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer disabled:cursor-default disabled:opacity-45 ${
                  mode === "WALL_H"
                    ? "border-[#d4a24c]/75 bg-[#d4a24c]/20 text-[#f6e3b9]"
                    : "border-white/12 bg-[#111512] text-[#cfc8ba] hover:bg-white/6"
                }`}
              >
                <Minus className="h-3.5 w-3.5 shrink-0" />
                <span>Tembok —</span>
              </button>

              <button
                type="button"
                disabled={!isMyTurn || myPlayerView.wallsRemaining <= 0}
                onClick={() => handleModeChange("WALL_V")}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer disabled:cursor-default disabled:opacity-45 ${
                  mode === "WALL_V"
                    ? "border-[#d4a24c]/75 bg-[#d4a24c]/20 text-[#f6e3b9]"
                    : "border-white/12 bg-[#111512] text-[#cfc8ba] hover:bg-white/6"
                }`}
              >
                <Minus className="h-3.5 w-3.5 shrink-0 rotate-90" />
                <span>Tembok |</span>
              </button>
            </div>

            {/* Wall Preview Confirmation Bar */}
            {isMyTurn && isWallMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#111512] px-3 py-2">
                {selectedWall && wallValidation ? (
                  <>
                    <div className="flex min-w-0 items-center gap-1.5 text-xs">
                      {wallValidation.valid ? (
                        <>
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span className="text-emerald-200">
                            Posisi tembok valid. Tap lagi atau klik Pasang.
                          </span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                          <span className="text-rose-200">
                            {wallValidation.message}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleModeChange(
                            mode === "WALL_H" ? "WALL_V" : "WALL_H"
                          )
                        }
                        className="flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-2.5 text-[11px] text-[#ebe5d8] hover:bg-white/8 cursor-pointer"
                        title="Putar orientasi tembok"
                      >
                        <RotateCw className="h-3 w-3" />
                        Putar
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedWall(null)}
                        className="flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 px-2.5 text-[11px] text-[#cfc8ba] hover:bg-white/8 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        Batal
                      </button>

                      <button
                        type="button"
                        disabled={!wallValidation.valid}
                        onClick={handleConfirmWall}
                        className="min-h-[34px] rounded-lg bg-[#d4a24c] px-3 text-xs font-semibold text-[#111210] hover:bg-[#dfb263] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        Pasang Tembok
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#9c9689]">
                    {wallValidation && !wallValidation.valid
                      ? wallValidation.message
                      : "Tap titik persimpangan di celah papan untuk preview tembok."}
                  </p>
                )}
              </div>
            )}
          </div>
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
              <p className="text-xs text-[#a9b5ab]">
                Selesai dalam {view.moveCount} langkah.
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

import type { ReactNode } from "react";
import {
  BATTLESHIP_FLEET,
  BATTLESHIP_GRID_SIZE,
  coordKey,
  getShipCells,
  type PlacedShip,
} from "@arcade-hub/shared";

export const COL_LABELS = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
] as const;

export function formatCoordLabel(row: number, col: number): string {
  return `${COL_LABELS[col] ?? "?"}${row + 1}`;
}

export interface ShipCellSegment {
  ship: PlacedShip;
  index: number;
  length: number;
  shortName: string;
}

export function buildShipSegmentMap(
  ships: readonly PlacedShip[]
): Map<string, ShipCellSegment> {
  const map = new Map<string, ShipCellSegment>();
  for (const ship of ships) {
    const cells = getShipCells(ship);
    const shortName =
      BATTLESHIP_FLEET.find((f) => f.id === ship.id)?.shortName ?? "";
    cells.forEach((cell, idx) => {
      map.set(coordKey(cell.row, cell.col), {
        ship,
        index: idx,
        length: cells.length,
        shortName,
      });
    });
  }
  return map;
}

export function getShipSegmentRadiusClass(seg: ShipCellSegment): string {
  if (seg.length <= 1) return "rounded-md";
  const isFirst = seg.index === 0;
  const isLast = seg.index === seg.length - 1;
  if (seg.ship.orientation === "H") {
    if (isFirst) return "rounded-l-lg rounded-r-[2px]";
    if (isLast) return "rounded-r-lg rounded-l-[2px]";
    return "rounded-[2px]";
  }
  if (isFirst) return "rounded-t-lg rounded-b-[2px]";
  if (isLast) return "rounded-b-lg rounded-t-[2px]";
  return "rounded-[2px]";
}

export function SeaGrid({
  renderCell,
  onMouseLeave,
}: {
  renderCell: (row: number, col: number) => ReactNode;
  onMouseLeave?: () => void;
}) {
  return (
    <div onMouseLeave={onMouseLeave} className="mx-auto w-full max-w-[440px] select-none">
      <div className="mb-1 grid grid-cols-[18px_repeat(10,minmax(0,1fr))] gap-[3px] text-center font-mono-tabular text-[10px] font-medium text-[#7b8794] sm:gap-1">
        <span />
        {COL_LABELS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="space-y-[3px] sm:space-y-1">
        {Array.from({ length: BATTLESHIP_GRID_SIZE }).map((_, r) => (
          <div
            key={r}
            className="grid grid-cols-[18px_repeat(10,minmax(0,1fr))] items-center gap-[3px] sm:gap-1"
          >
            <span className="pr-0.5 text-right font-mono-tabular text-[10px] font-medium text-[#7b8794]">
              {r + 1}
            </span>
            {Array.from({ length: BATTLESHIP_GRID_SIZE }).map((__, c) =>
              renderCell(r, c)
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

import { Anchor, Crosshair, Radar } from "lucide-react";
import { BATTLESHIP_FLEET, type ShipId } from "@arcade-hub/shared";

interface FleetStatusStripProps {
  label: string;
  sunkShipIds: readonly ShipId[];
  tone: "self" | "opponent";
  compact?: boolean;
}

export function FleetStatusStrip({
  label,
  sunkShipIds,
  tone,
  compact = false,
}: FleetStatusStripProps) {
  const sunkSet = new Set(sunkShipIds);
  const aliveCount = BATTLESHIP_FLEET.length - sunkSet.size;

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-[#0d1217] px-2.5 py-1.5">
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9c9689]">
          {label}
        </span>
        <span
          className={`font-mono-tabular text-[11px] font-bold ${
            tone === "self" ? "text-emerald-400" : "text-rose-400"
          }`}
        >
          {aliveCount}/{BATTLESHIP_FLEET.length}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {BATTLESHIP_FLEET.map((spec) => {
          const isSunk = sunkSet.has(spec.id);
          return (
            <div
              key={spec.id}
              title={`${spec.name} (${spec.size} petak)${
                spec.skillName ? ` • Skill: ${spec.skillName}` : ""
              }${isSunk ? " — TENGGELAM" : ""}`}
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold transition-opacity ${
                isSunk
                  ? "border-rose-500/35 bg-rose-950/40 text-rose-300/65 line-through opacity-65"
                  : tone === "self"
                    ? "border-emerald-500/30 bg-emerald-950/35 text-emerald-200"
                    : "border-sky-400/25 bg-sky-950/35 text-sky-100"
              }`}
            >
              <span>{spec.shortName}</span>
              {!compact && (
                <span className="flex items-center gap-[1.5px]">
                  {Array.from({ length: spec.size }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 w-1.5 rounded-[1px] ${
                        isSunk
                          ? "bg-rose-400/50"
                          : tone === "self"
                            ? "bg-emerald-400"
                            : "bg-sky-300"
                      }`}
                    />
                  ))}
                </span>
              )}
              {spec.skillId === "SONAR_PING" && (
                <Radar className="h-2.5 w-2.5 text-[#38bdf8]" />
              )}
              {spec.skillId === "CROSS_STRIKE" && (
                <Crosshair className="h-2.5 w-2.5 text-[#f97316]" />
              )}
              {spec.skillId === "SHIFT_SHIP" && (
                <Anchor className="h-2.5 w-2.5 text-emerald-400" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

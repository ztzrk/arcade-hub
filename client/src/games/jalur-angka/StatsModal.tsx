import { Award, Clock, Flame, Trophy, X } from "lucide-react";
import { formatJalurDuration, type JalurGridSize } from "@arcade-hub/shared";
import { JALUR_BADGES, type JalurCollection } from "./collection";

interface StatsModalProps {
  open: boolean;
  collection: JalurCollection;
  activeStreak: number;
  onClose: () => void;
}

export function StatsModal({
  open,
  collection,
  activeStreak,
  onClose,
}: StatsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/12 bg-[#161714] p-5 text-[#ebe5d8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#d4a24c]" />
            <h2 className="font-display text-xl font-bold">
              Catatan &amp; Lencana Jalur Angka
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#9c9689] hover:bg-white/8 hover:text-[#ebe5d8] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center">
            <span className="block text-[10px] text-[#9c9689]">Selesai</span>
            <span className="font-mono-tabular text-lg font-bold text-emerald-400">
              {collection.wins}
            </span>
          </div>
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center">
            <span className="block text-[10px] text-[#9c9689]">Tanpa Hint</span>
            <span className="font-mono-tabular text-lg font-bold text-[#d4a24c]">
              {collection.noHintWins}
            </span>
          </div>
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center">
            <span className="flex items-center justify-center gap-1 text-[10px] text-[#9c9689]">
              <Flame className="h-3 w-3 shrink-0 text-[#f97316]" />
              Streak
            </span>
            <span className="font-mono-tabular text-lg font-bold text-[#f97316]">
              {activeStreak}
            </span>
          </div>
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center">
            <span className="block text-[10px] text-[#9c9689]">Max Streak</span>
            <span className="font-mono-tabular text-lg font-bold text-[#ebe5d8]">
              {collection.maxDailyStreak}
            </span>
          </div>
        </div>

        {/* Best Times per Size */}
        <div className="mt-4 rounded-lg border border-white/10 bg-[#111210] p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9c9689]">
            <Clock className="h-3.5 w-3.5 text-[#d4a24c]" />
            Waktu Tercepat (Best Time)
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([5, 6, 7] as JalurGridSize[]).map((sz) => {
              const ms = collection.bestTimesMs[sz];
              return (
                <div
                  key={sz}
                  className="rounded-md border border-white/8 bg-[#171815] px-2.5 py-1.5 text-center"
                >
                  <span className="block text-[10px] text-[#9c9689]">
                    Papan {sz}×{sz}
                  </span>
                  <span className="font-mono-tabular text-sm font-bold text-[#ebe5d8]">
                    {ms !== undefined ? formatJalurDuration(ms) : "--:--"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Badges */}
        <div className="mt-5">
          <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#9c9689]">
            <Award className="h-3.5 w-3.5 text-[#d4a24c]" />
            Lencana ({collection.unlockedBadgeIds.length}/{JALUR_BADGES.length})
          </h3>
          <div className="space-y-2">
            {JALUR_BADGES.map((badge) => {
              const unlocked = collection.unlockedBadgeIds.includes(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`flex items-start gap-3 rounded-lg border px-3.5 py-2.5 ${
                    unlocked
                      ? "border-[#d4a24c]/35 bg-[#1e1a12]"
                      : "border-white/8 bg-[#121311] opacity-55"
                  }`}
                >
                  <Award
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      unlocked ? "text-[#d4a24c]" : "text-[#6b665d]"
                    }`}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#ebe5d8]">
                      {badge.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#9c9689]">
                      {badge.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

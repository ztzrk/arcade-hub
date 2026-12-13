import { Award, Flame, Trophy, X } from "lucide-react";
import { KONEKSI_BADGES, type KoneksiCollection } from "./collection";

interface StatsModalProps {
  open: boolean;
  collection: KoneksiCollection;
  activeStreak: number;
  totalPuzzles: number;
  onClose: () => void;
}

export function StatsModal({
  open,
  collection,
  activeStreak,
  totalPuzzles,
  onClose,
}: StatsModalProps) {
  if (!open) return null;

  const winRate =
    collection.gamesPlayed > 0
      ? Math.round((collection.wins / collection.gamesPlayed) * 100)
      : 0;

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
              Catatan &amp; Lencana Koneksi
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
            <span className="block text-[10px] text-[#9c9689]">Main</span>
            <span className="font-mono-tabular text-lg font-bold text-[#ebe5d8]">
              {collection.gamesPlayed}
            </span>
          </div>
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center">
            <span className="block text-[10px] text-[#9c9689]">Win %</span>
            <span className="font-mono-tabular text-lg font-bold text-emerald-400">
              {winRate}%
            </span>
          </div>
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center">
            <span className="flex items-center justify-center gap-1 text-[10px] text-[#9c9689]">
              <Flame className="h-3 w-3 shrink-0 text-[#f97316]" />
              Streak
            </span>
            <span className="font-mono-tabular text-lg font-bold text-[#d4a24c]">
              {activeStreak}
            </span>
          </div>
          <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center">
            <span className="block text-[10px] text-[#9c9689]">Max Streak</span>
            <span className="font-mono-tabular text-lg font-bold text-[#f97316]">
              {collection.maxDailyStreak}
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs text-[#9c9689]">
          Arsip terpecahkan:{" "}
          <span className="font-mono-tabular font-semibold text-[#ebe5d8]">
            {collection.solvedPuzzleIds.length}/{totalPuzzles}
          </span>{" "}
          • Sempurna (0 salah):{" "}
          <span className="font-mono-tabular font-semibold text-[#d4a24c]">
            {collection.perfectWins}
          </span>
        </p>

        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#9c9689]">
              <Award className="h-3.5 w-3.5 text-[#d4a24c]" />
              Lencana ({collection.unlockedBadgeIds.length}/{KONEKSI_BADGES.length})
            </h3>
          </div>
          <div className="space-y-2">
            {KONEKSI_BADGES.map((badge) => {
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

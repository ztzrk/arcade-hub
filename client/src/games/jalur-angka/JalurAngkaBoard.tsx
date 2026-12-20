import { useEffect, useMemo, useRef, useState } from "react";
import { m } from "framer-motion";
import {
  Award,
  BadgeCheck,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Download,
  Flame,
  HelpCircle,
  Lightbulb,
  MessageCircle,
  RotateCcw,
  Route,
  Sparkles,
  Trophy,
  Undo2,
} from "lucide-react";
import {
  JALUR_DIFFICULTIES,
  applyJalurMove,
  computeSmartHint,
  formatJalurDuration,
  generateJalurPuzzle,
  getDailyChallengeKey,
  getHighestVisitedCheckpoint,
  getStartCellIndex,
  isJalurSolved,
  type JalurGridSize,
  type JalurPuzzle,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import {
  getActiveJalurStreak,
  loadJalurCollection,
  loadJalurDailyProgress,
  recordJalurWin,
  saveJalurDailyProgress,
  type JalurBadgeMeta,
  type JalurCollection,
} from "./collection";
import {
  buildJalurVerificationCode,
  buildJalurWhatsAppShareText,
  downloadJalurResultCard,
} from "./shareResult";
import { StatsModal } from "./StatsModal";
import { GuideModal } from "./GuideModal";

const GUIDE_SEEN_KEY = "arcade-hub:jalur-angka-guide-seen";

function hasSeenGuide(): boolean {
  try {
    return localStorage.getItem(GUIDE_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markGuideSeen(): void {
  try {
    localStorage.setItem(GUIDE_SEEN_KEY, "1");
  } catch {
    // ignore
  }
}

type RunMode = "daily" | "free";
type GamePhase = "SETUP" | "PLAYING" | "SUMMARY";

interface JalurAngkaBoardProps {
  onExit?: () => void;
}

export function JalurAngkaBoard({ onExit }: JalurAngkaBoardProps) {
  const dailyKey = useMemo(() => getDailyChallengeKey(), []);
  const dailyPuzzle = useMemo(
    () => generateJalurPuzzle(6, `daily-${dailyKey}`, `daily-${dailyKey}`),
    [dailyKey]
  );

  const [collection, setCollection] = useState<JalurCollection>(() =>
    loadJalurCollection()
  );
  const [phase, setPhase] = useState<GamePhase>("SETUP");
  const [runMode, setRunMode] = useState<RunMode>("daily");
  const [freeSize, setFreeSize] = useState<JalurGridSize>(6);
  const [puzzle, setPuzzle] = useState<JalurPuzzle>(dailyPuzzle);
  const [path, setPath] = useState<number[]>(() => [
    getStartCellIndex(dailyPuzzle),
  ]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [solved, setSolved] = useState(false);
  const [completedAt, setCompletedAt] = useState<Date>(() => new Date());
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<
    JalurBadgeMeta[]
  >([]);
  const [isNewBestTime, setIsNewBestTime] = useState(false);
  const [toast, setToast] = useState<{
    text: string;
    tone: "info" | "warn" | "good";
  } | null>(null);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [isFirstTimeGuide, setIsFirstTimeGuide] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const isDraggingRef = useRef(false);
  const lastDragCellRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const outcomeRecordedRef = useRef(false);
  const elapsedRef = useRef(0);
  const pathRef = useRef<number[]>(path);
  const hintsRef = useRef(0);

  elapsedRef.current = elapsedMs;
  pathRef.current = path;
  hintsRef.current = hintsUsed;

  const activeStreak = useMemo(
    () => getActiveJalurStreak(collection, dailyKey),
    [collection, dailyKey]
  );

  const todayDailyDone =
    collection.dailyRecord?.dateKey === dailyKey
      ? collection.dailyRecord
      : null;

  // Timer tick
  useEffect(() => {
    if (phase !== "PLAYING" || !timerActive || solved) return;
    let lastTick = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTick;
      lastTick = now;
      setElapsedMs((prev) => prev + delta);
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, timerActive, solved]);

  // Global pointer up to cleanly end drag
  useEffect(() => {
    const handleUp = () => {
      isDraggingRef.current = false;
      lastDragCellRef.current = null;
    };
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (text: string, tone: "info" | "warn" | "good") => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  const openGuide = (firstTime = false) => {
    setIsFirstTimeGuide(firstTime);
    setShowGuideModal(true);
  };

  const closeGuide = () => {
    markGuideSeen();
    setShowGuideModal(false);
    setIsFirstTimeGuide(false);
  };

  const maybeOpenFirstTimeGuide = () => {
    if (collection.gamesPlayed === 0 && !hasSeenGuide()) {
      openGuide(true);
    }
  };

  const persistDaily = (
    nextPath: number[],
    nextElapsed: number,
    nextHints: number,
    status: "PLAYING" | "WON",
    completedAtMs?: number
  ) => {
    if (runMode !== "daily") return;
    saveJalurDailyProgress({
      dateKey: dailyKey,
      path: nextPath,
      elapsedMs: nextElapsed,
      hintsUsed: nextHints,
      status,
      completedAtMs,
    });
  };

  const startDailyRun = () => {
    soundManager.play("reveal");
    setRunMode("daily");
    setCopiedShare(false);
    setNewlyUnlockedBadges([]);
    setIsNewBestTime(false);
    setToast(null);
    setPuzzle(dailyPuzzle);

    const saved = loadJalurDailyProgress(dailyKey);
    if (saved) {
      setPath(
        saved.path.length > 0 ? saved.path : [getStartCellIndex(dailyPuzzle)]
      );
      setElapsedMs(saved.elapsedMs);
      setHintsUsed(saved.hintsUsed);
      if (saved.status === "WON") {
        outcomeRecordedRef.current = true;
        setSolved(true);
        setTimerActive(false);
        setCompletedAt(new Date(saved.completedAtMs ?? Date.now()));
        setPhase("SUMMARY");
        return;
      }
      outcomeRecordedRef.current = false;
      setSolved(false);
      setTimerActive(saved.elapsedMs > 0);
      setPhase("PLAYING");
      maybeOpenFirstTimeGuide();
      return;
    }

    if (todayDailyDone) {
      outcomeRecordedRef.current = true;
      setPath(dailyPuzzle.solutionPath);
      setElapsedMs(todayDailyDone.elapsedMs);
      setHintsUsed(todayDailyDone.hintsUsed);
      setSolved(true);
      setTimerActive(false);
      setCompletedAt(new Date(todayDailyDone.completedAtMs));
      setPhase("SUMMARY");
      return;
    }

    const startPath = [getStartCellIndex(dailyPuzzle)];
    outcomeRecordedRef.current = false;
    setPath(startPath);
    setElapsedMs(0);
    setHintsUsed(0);
    setSolved(false);
    setTimerActive(false);
    saveJalurDailyProgress({
      dateKey: dailyKey,
      path: startPath,
      elapsedMs: 0,
      hintsUsed: 0,
      status: "PLAYING",
    });
    setPhase("PLAYING");
    maybeOpenFirstTimeGuide();
  };

  const startFreeRun = (size: JalurGridSize = freeSize) => {
    soundManager.play("reveal");
    setRunMode("free");
    setFreeSize(size);
    setCopiedShare(false);
    setNewlyUnlockedBadges([]);
    setIsNewBestTime(false);
    setToast(null);
    outcomeRecordedRef.current = false;

    const seed = `free-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const nextPuzzle = generateJalurPuzzle(size, seed, seed);
    setPuzzle(nextPuzzle);
    setPath([getStartCellIndex(nextPuzzle)]);
    setElapsedMs(0);
    setHintsUsed(0);
    setSolved(false);
    setTimerActive(false);
    setPhase("PLAYING");
    maybeOpenFirstTimeGuide();
  };

  const handleWin = (finalPath: number[], finalHints: number) => {
    const finishDate = new Date();
    const finalElapsed = elapsedRef.current;
    setSolved(true);
    setTimerActive(false);
    setCompletedAt(finishDate);
    isDraggingRef.current = false;

    soundManager.play("win");
    window.setTimeout(() => soundManager.play("cheer"), 180);
    showToast("Sempurna! Semua kotak & angka terhubung!", "good");

    if (!outcomeRecordedRef.current) {
      outcomeRecordedRef.current = true;
      const result = recordJalurWin(collection, {
        size: puzzle.size,
        elapsedMs: finalElapsed,
        hintsUsed: finalHints,
        dailyKey: runMode === "daily" ? dailyKey : null,
        completedAtMs: finishDate.getTime(),
      });
      setCollection(result.collection);
      setNewlyUnlockedBadges(result.newlyUnlockedBadges);
      setIsNewBestTime(result.isNewBestTime);
    }

    persistDaily(finalPath, finalElapsed, finalHints, "WON", finishDate.getTime());

    window.setTimeout(() => {
      setPhase("SUMMARY");
    }, 650);
  };

  const stepToCell = (targetIdx: number) => {
    if (solved) return;
    if (!timerActive) setTimerActive(true);

    const current = pathRef.current;
    const res = applyJalurMove(puzzle, current, targetIdx);

    if (!res.changed) {
      if (res.blockedReason === "WALL") {
        showToast("Terhalang dinding pemisah!", "warn");
      } else if (res.blockedReason === "WRONG_ORDER") {
        const expected = getHighestVisitedCheckpoint(puzzle, current) + 1;
        showToast(`Lewati angka ${expected} terlebih dahulu!`, "warn");
      } else if (res.blockedReason === "AT_END") {
        const remaining = puzzle.size * puzzle.size - current.length;
        if (remaining > 0) {
          showToast(
            `Masih ada ${remaining} kotak kosong! Mundur untuk mengisinya.`,
            "warn"
          );
        }
      }
      return;
    }

    const wentBack = res.path.length < current.length;
    soundManager.play(wentBack ? "click" : "card");
    setPath(res.path);
    pathRef.current = res.path;
    persistDaily(res.path, elapsedRef.current, hintsRef.current, "PLAYING");

    if (isJalurSolved(puzzle, res.path)) {
      handleWin(res.path, hintsRef.current);
    } else if (
      puzzle.checkpoints[res.path[res.path.length - 1]!] === puzzle.maxNumber
    ) {
      const remaining = puzzle.size * puzzle.size - res.path.length;
      if (remaining > 0) {
        showToast(
          `Angka terakhir tercapai, tapi masih ada ${remaining} kotak kosong!`,
          "warn"
        );
      }
    }
  };

  const handleUndo = () => {
    if (solved || path.length <= 1) return;
    soundManager.play("click");
    const next = path.slice(0, -1);
    setPath(next);
    pathRef.current = next;
    persistDaily(next, elapsedRef.current, hintsRef.current, "PLAYING");
  };

  const handleReset = () => {
    if (solved || path.length <= 1) return;
    soundManager.play("click");
    const next = [getStartCellIndex(puzzle)];
    setPath(next);
    pathRef.current = next;
    persistDaily(next, elapsedRef.current, hintsRef.current, "PLAYING");
  };

  const handleHint = () => {
    if (solved) return;
    if (!timerActive) setTimerActive(true);
    const hint = computeSmartHint(puzzle, path);
    const nextHints = hintsUsed + 1;
    setHintsUsed(nextHints);
    hintsRef.current = nextHints;
    setPath(hint.nextPath);
    pathRef.current = hint.nextPath;
    soundManager.play("reveal");

    if (hint.backtracked) {
      showToast("Hint: jalur disesuaikan & dilanjutkan 2 langkah!", "info");
    } else {
      showToast("Hint: +2 langkah berikutnya dibuka!", "info");
    }

    persistDaily(hint.nextPath, elapsedRef.current, nextHints, "PLAYING");

    if (isJalurSolved(puzzle, hint.nextPath)) {
      handleWin(hint.nextPath, nextHints);
    }
  };

  const shareParams = useMemo(
    () => ({
      size: puzzle.size,
      elapsedMs,
      hintsUsed,
      dailyKey: runMode === "daily" ? dailyKey : null,
      streak: activeStreak,
      completedAt,
    }),
    [puzzle.size, elapsedMs, hintsUsed, runMode, dailyKey, activeStreak, completedAt]
  );

  const verificationCode = useMemo(
    () => buildJalurVerificationCode(shareParams),
    [shareParams]
  );

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(
        buildJalurWhatsAppShareText(shareParams, verificationCode)
      );
      setCopiedShare(true);
      soundManager.play("click");
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCard = () => {
    soundManager.play("card");
    downloadJalurResultCard(
      {
        ...shareParams,
        board: {
          solvedPath: solvedDisplayPath,
          walls: puzzle.walls,
          checkpoints: puzzle.checkpoints,
        },
      },
      verificationCode
    );
  };

  // Precompute wall SVG lines in 0..(size*100) coordinate space
  const wallLines = useMemo(() => {
    const s = puzzle.size;
    return puzzle.walls.map((key) => {
      const [aStr, bStr] = key.split("-");
      const a = Number(aStr);
      const b = Number(bStr);
      const ra = Math.floor(a / s);
      const ca = a % s;
      const rb = Math.floor(b / s);
      const cb = b % s;
      if (ra === rb) {
        // Vertical wall between (ra, ca) and (ra, cb)
        const x = Math.max(ca, cb) * 100;
        return { key, x1: x, y1: ra * 100 + 8, x2: x, y2: (ra + 1) * 100 - 8 };
      }
      // Horizontal wall between (ra, ca) and (rb, ca)
      const y = Math.max(ra, rb) * 100;
      return { key, x1: ca * 100 + 8, y1: y, x2: (ca + 1) * 100 - 8, y2: y };
    });
  }, [puzzle]);

  // Precompute polyline points for current path (or full solution on summary)
  const solvedDisplayPath =
    path.length === puzzle.size * puzzle.size ? path : puzzle.solutionPath;

  const pathPoints = useMemo(() => {
    const s = puzzle.size;
    return path
      .map((idx) => {
        const r = Math.floor(idx / s);
        const c = idx % s;
        return `${c * 100 + 50},${r * 100 + 50}`;
      })
      .join(" ");
  }, [path, puzzle.size]);

  const solvedPathPoints = useMemo(() => {
    const s = puzzle.size;
    return solvedDisplayPath
      .map((idx) => {
        const r = Math.floor(idx / s);
        const c = idx % s;
        return `${c * 100 + 50},${r * 100 + 50}`;
      })
      .join(" ");
  }, [solvedDisplayPath, puzzle.size]);

  /* ------------------------------------------------------------------------ */
  /*  SETUP VIEW                                                              */
  /* ------------------------------------------------------------------------ */
  if (phase === "SETUP") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="border-b border-white/12 pb-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono-tabular text-xs font-medium tracking-wider text-[#34d399]">
                LOGIC PATH PUZZLE • DAILY 6×6 &amp; FREE PLAY
              </p>
              <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[#ebe5d8] sm:text-5xl">
                Jalur Angka
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9c9689]">
                Tarik 1 jalur menyambung dari angka 1 hingga angka terakhir
                secara berurutan dan isi seluruh kotak papan tanpa menabrak
                dinding pemisah.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-end">
              <button
                type="button"
                onClick={() => openGuide(false)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#d4a24c]/40 bg-[#1e1a12] px-3.5 py-2 text-xs font-semibold text-[#d4a24c] hover:border-[#d4a24c] hover:bg-[#272115] transition-colors cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>Panduan</span>
              </button>

              <button
                type="button"
                onClick={() => setShowStatsModal(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/15 bg-[#171815] px-3.5 py-2 text-xs font-semibold text-[#ebe5d8] hover:border-[#d4a24c]/50 hover:text-[#d4a24c] transition-colors cursor-pointer"
              >
                <Award className="h-4 w-4 text-[#d4a24c]" />
                <span>Lencana ({collection.unlockedBadgeIds.length}/8)</span>
              </button>

              <div className="flex items-center divide-x divide-white/12 rounded-md border border-white/12 bg-[#161714]">
                <div className="px-3 py-1.5 text-center">
                  <span className="block text-[10px] text-[#9c9689]">Streak</span>
                  <span className="font-mono-tabular flex items-center justify-center gap-1 text-sm font-bold text-[#f97316]">
                    <Flame className="h-3.5 w-3.5" />
                    {activeStreak}
                  </span>
                </div>
                <div className="px-3 py-1.5 text-center">
                  <span className="block text-[10px] text-[#9c9689]">Solved</span>
                  <span className="font-mono-tabular text-sm font-bold text-emerald-400">
                    {collection.wins}
                  </span>
                </div>
                <div className="px-3 py-1.5 text-center">
                  <span className="block text-[10px] text-[#9c9689]">Best 6×6</span>
                  <span className="font-mono-tabular text-sm font-bold text-[#d4a24c]">
                    {collection.bestTimesMs[6] !== undefined
                      ? formatJalurDuration(collection.bestTimesMs[6])
                      : "--:--"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {/* Daily Challenge Card */}
          <div className="flex flex-col justify-between rounded-xl border border-[#34d399]/40 bg-[#121c17] p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34d399]/40 bg-[#34d399]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#34d399]">
                  <Calendar className="h-3.5 w-3.5" />
                  DAILY CHALLENGE • 6×6
                </span>
                <span className="font-mono-tabular shrink-0 whitespace-nowrap text-xs text-[#9c9689]">
                  {dailyKey}
                </span>
              </div>

              <h2 className="font-display mt-3 text-2xl font-bold text-[#ebe5d8]">
                Papan Harian 6×6
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9c9689]">
                Semua pemain mendapatkan susunan angka &amp; dinding pemisah
                yang sama persis hari ini. Adu waktu tercepat tanpa Hint!
              </p>

              {todayDailyDone && (
                <div className="mt-4 rounded-lg border border-white/10 bg-[#101613] px-3.5 py-2.5">
                  <p className="text-xs font-semibold text-emerald-300">
                    ✓ Selesai hari ini •{" "}
                    {formatJalurDuration(todayDailyDone.elapsedMs)} (
                    {todayDailyDone.hintsUsed === 0
                      ? "Tanpa Hint"
                      : `${todayDailyDone.hintsUsed}× Hint`}
                    )
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={startDailyRun}
              className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#34d399] px-5 py-2.5 text-sm font-bold text-[#0e1511] hover:bg-[#52e0ad] transition-colors cursor-pointer"
            >
              <Calendar className="h-4 w-4" />
              <span>
                {todayDailyDone
                  ? "Lihat Hasil Daily Hari Ini"
                  : "Mainkan Daily Challenge"}
              </span>
            </button>
          </div>

          {/* Free Play Card */}
          <div className="flex flex-col justify-between rounded-xl border border-white/12 bg-[#161714] p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-[#ebe5d8]">
                  <Sparkles className="h-3.5 w-3.5 text-[#d4a24c]" />
                  FREE PLAY TANPA BATAS
                </span>
              </div>

              <h2 className="font-display mt-3 text-2xl font-bold text-[#ebe5d8]">
                Pilih Ukuran &amp; Latihan
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9c9689]">
                Papan baru dibuat otomatis dengan jalur solusi terjamin unik dan
                dinding pemisah strategis.
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {([5, 6, 7] as JalurGridSize[]).map((sz) => {
                  const active = freeSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        soundManager.play("click");
                        setFreeSize(sz);
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-center transition-colors cursor-pointer ${
                        active
                          ? "border-[#d4a24c] bg-[#221d12] text-[#f3dfb8]"
                          : "border-white/12 bg-[#121310] text-[#9c9689] hover:border-white/25"
                      }`}
                    >
                      <span className="font-mono-tabular block text-sm font-bold">
                        {sz}×{sz}
                      </span>
                      <span className="text-[10px]">
                        {sz === 5 ? "Mudah" : sz === 6 ? "Standar" : "Sulit"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startFreeRun(freeSize)}
              className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-white/18 bg-[#22241f] px-5 py-2.5 text-sm font-semibold text-[#ebe5d8] hover:border-white/30 hover:bg-[#2b2e28] transition-colors cursor-pointer"
            >
              <Route className="h-4 w-4 text-[#d4a24c]" />
              <span>Main {JALUR_DIFFICULTIES[freeSize].label}</span>
            </button>
          </div>
        </div>

        <StatsModal
          open={showStatsModal}
          collection={collection}
          activeStreak={activeStreak}
          onClose={() => setShowStatsModal(false)}
        />
        <GuideModal
          open={showGuideModal}
          isFirstTime={isFirstTimeGuide}
          onClose={closeGuide}
        />
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /*  PLAYING VIEW                                                            */
  /* ------------------------------------------------------------------------ */
  if (phase === "PLAYING") {
    const totalCells = puzzle.size * puzzle.size;
    const highestCheckpoint = getHighestVisitedCheckpoint(puzzle, path);
    const tailCell = path[path.length - 1]!;
    const pathSet = new Set(path);

    return (
      <div className="mx-auto max-w-xl px-3.5 py-5 sm:px-5 sm:py-8">
        {/* Top Meta Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                runMode === "daily"
                  ? "border-[#34d399]/40 bg-[#34d399]/15 text-[#34d399]"
                  : "border-white/15 bg-white/5 text-[#ebe5d8]"
              }`}
            >
              {runMode === "daily" ? (
                <>
                  <Calendar className="h-3 w-3" />
                  Daily {dailyKey}
                </>
              ) : (
                `Free Play ${puzzle.size}×${puzzle.size}`
              )}
            </span>

            <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#151714] px-2 py-0.5 font-mono-tabular text-xs font-bold text-[#d4a24c]">
              <Clock className="h-3 w-3" />
              {formatJalurDuration(elapsedMs)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openGuide(false)}
              className="inline-flex items-center gap-1 rounded-md border border-[#d4a24c]/35 bg-[#1e1a12] px-2.5 py-1 text-xs font-medium text-[#d4a24c] hover:border-[#d4a24c] cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Panduan</span>
            </button>
            <button
              type="button"
              onClick={() => setPhase("SETUP")}
              className="rounded-md border border-white/12 bg-[#171815] px-2.5 py-1 text-xs text-[#9c9689] hover:text-[#ebe5d8] cursor-pointer"
            >
              Menu
            </button>
          </div>
        </div>

        {/* Status & Toast */}
        <div className="mb-3 flex min-h-[32px] items-center justify-between gap-2 text-xs">
          {toast ? (
            <m.div
              key={toast.text}
              initial={{ opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mx-auto rounded-full border px-3.5 py-1 text-xs font-semibold ${
                toast.tone === "good"
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                  : toast.tone === "warn"
                    ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                    : "border-white/20 bg-white/10 text-[#ebe5d8]"
              }`}
            >
              {toast.text}
            </m.div>
          ) : (
            <>
              <span className="text-[#9c9689]">
                Kotak:{" "}
                <strong className="font-mono-tabular text-[#ebe5d8]">
                  {path.length}/{totalCells}
                </strong>
              </span>
              <span className="text-[#9c9689]">
                Angka:{" "}
                <strong className="font-mono-tabular text-[#34d399]">
                  {highestCheckpoint}/{puzzle.maxNumber}
                </strong>
              </span>
              <span className="text-[#9c9689]">
                Hint:{" "}
                <strong className="font-mono-tabular text-[#d4a24c]">
                  {hintsUsed}
                </strong>
              </span>
            </>
          )}
        </div>

        {/* Interactive Puzzle Grid */}
        <div
          className="relative mx-auto aspect-square w-full max-w-[460px] touch-none select-none overflow-hidden rounded-2xl border-2 border-white/15 bg-[#121512] p-1.5 shadow-2xl"
          onPointerMove={(e) => {
            if (!isDraggingRef.current || solved) return;
            const el = document.elementFromPoint(e.clientX, e.clientY);
            const cellEl = el?.closest<HTMLElement>("[data-cell-idx]");
            if (!cellEl) return;
            const idx = Number(cellEl.dataset.cellIdx);
            if (!Number.isNaN(idx) && idx !== lastDragCellRef.current) {
              lastDragCellRef.current = idx;
              stepToCell(idx);
            }
          }}
        >
          <div className="relative h-full w-full">
            {/* Cells Grid */}
            <div
              className="grid h-full w-full"
              style={{
                gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalCells }).map((_, idx) => {
                const isVisited = pathSet.has(idx);
                const isHead = idx === tailCell;
                const checkpointNum = puzzle.checkpoints[idx];
                return (
                  <div
                    key={idx}
                    data-cell-idx={idx}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      if (solved) return;
                      isDraggingRef.current = true;
                      lastDragCellRef.current = idx;
                      stepToCell(idx);
                    }}
                    className={`relative flex items-center justify-center border border-white/8 transition-colors cursor-pointer ${
                      isVisited ? "bg-[#1a241d]/70" : "bg-[#151814] hover:bg-[#1c201b]"
                    }`}
                  >
                    {checkpointNum !== undefined && (
                      <div
                        className={`relative z-20 flex items-center justify-center rounded-full font-mono-tabular font-black shadow-md transition-transform ${
                          puzzle.size === 7
                            ? "h-7 w-7 text-xs sm:h-8 sm:w-8 sm:text-sm"
                            : "h-8 w-8 text-sm sm:h-10 sm:w-10 sm:text-base"
                        } ${
                          isHead
                            ? "scale-110 border-2 border-white bg-[#d4a24c] text-[#111210]"
                            : isVisited
                              ? "border-2 border-[#34d399] bg-[#10291e] text-[#6ee7b7]"
                              : checkpointNum === 1
                                ? "border-2 border-[#d4a24c] bg-[#261f12] text-[#f3dfb8]"
                                : "border-2 border-white/30 bg-[#1d201c] text-[#ebe5d8]"
                        }`}
                      >
                        {checkpointNum}
                      </div>
                    )}

                    {/* Active head indicator on non-checkpoint cells */}
                    {isHead && checkpointNum === undefined && (
                      <div className="relative z-20 h-3.5 w-3.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.85)]" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* SVG Path & Walls Overlay */}
            <svg
              viewBox={`0 0 ${puzzle.size * 100} ${puzzle.size * 100}`}
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            >
              <defs>
                <linearGradient
                  id="jalur-path-grad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#d4a24c" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>

              {/* Continuous Path */}
              {path.length >= 2 && (
                <polyline
                  points={pathPoints}
                  fill="none"
                  stroke="url(#jalur-path-grad)"
                  strokeWidth="34"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.9"
                />
              )}

              {/* Walls (Dinding Pemisah) */}
              {wallLines.map((w) => (
                <line
                  key={w.key}
                  x1={w.x1}
                  y1={w.y1}
                  x2={w.x2}
                  y2={w.y2}
                  stroke="#f3dfb8"
                  strokeWidth="10"
                  strokeLinecap="round"
                />
              ))}
            </svg>
          </div>
        </div>

        {/* Action Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={solved || path.length <= 1}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/18 bg-[#171815] px-4 py-2 text-xs font-semibold text-[#ebe5d8] hover:border-white/35 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={solved || path.length <= 1}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/18 bg-[#171815] px-4 py-2 text-xs font-semibold text-[#ebe5d8] hover:border-white/35 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={handleHint}
            disabled={solved}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#d4a24c]/45 bg-[#221d12] px-5 py-2 text-xs font-bold text-[#f3dfb8] hover:bg-[#2c2516] disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="h-3.5 w-3.5 text-[#d4a24c]" />
            Hint (+2 langkah)
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] text-[#7f847c]">
          Geser (drag) atau klik kotak bertetangga. Klik kotak di jalur untuk
          mundur cepat.
        </p>

        <GuideModal
          open={showGuideModal}
          isFirstTime={isFirstTimeGuide}
          onClose={closeGuide}
        />
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /*  SUMMARY VIEW                                                            */
  /* ------------------------------------------------------------------------ */
  return (
    <div className="mx-auto max-w-2xl px-3.5 py-6 sm:px-5 sm:py-10">
      <div className="rounded-2xl border border-white/12 bg-[#161714] p-5 sm:p-7">
        <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono-tabular text-xs font-semibold text-[#34d399]">
              {runMode === "daily"
                ? `DAILY CHALLENGE • ${dailyKey}`
                : `FREE PLAY • PAPAN ${puzzle.size}×${puzzle.size}`}
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold text-[#ebe5d8] sm:text-3xl">
              {hintsUsed === 0
                ? "Jalur Terhubung Tanpa Hint!"
                : "Papan Berhasil Diselesaikan!"}
            </h1>
            <p className="mt-1 text-xs text-[#9c9689]">
              Papan {puzzle.size}×{puzzle.size} •{" "}
              {completedAt.toLocaleString("id-ID", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            {isNewBestTime && (
              <p className="mt-1 text-xs font-semibold text-[#d4a24c]">
                ⚡ Rekor waktu tercepat baru untuk papan {puzzle.size}×
                {puzzle.size}!
              </p>
            )}
          </div>

          <span className="inline-flex shrink-0 self-start items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-emerald-300">
            <BadgeCheck className="h-3.5 w-3.5" />
            {verificationCode}
          </span>
        </div>

        {newlyUnlockedBadges.length > 0 && (
          <div className="mt-4 rounded-xl border border-[#d4a24c]/40 bg-[#211c12] p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#d4a24c]">
              <Trophy className="h-4 w-4" />
              Lencana Baru Terbuka!
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {newlyUnlockedBadges.map((b) => (
                <span
                  key={b.id}
                  className="rounded-md border border-[#d4a24c]/30 bg-[#14120c] px-2.5 py-1 text-xs font-medium text-[#ebe5d8]"
                >
                  {b.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-stretch">
          <div className="grid grid-cols-3 gap-2">
            <div className="flex min-w-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-[#111210] px-2 py-2.5 text-center sm:p-3">
              <span className="block text-[10px] leading-tight text-[#9c9689]">
                Waktu
              </span>
              <span className="font-mono-tabular mt-1 block whitespace-nowrap text-base font-bold text-[#d4a24c] sm:text-xl">
                {formatJalurDuration(elapsedMs)}
              </span>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-[#111210] px-2 py-2.5 text-center sm:p-3">
              <span className="block text-[10px] leading-tight text-[#9c9689]">
                Hint
              </span>
              <span
                className={`font-mono-tabular mt-1 block whitespace-nowrap text-base font-bold sm:text-xl ${
                  hintsUsed === 0 ? "text-emerald-400" : "text-amber-300"
                }`}
              >
                {hintsUsed === 0 ? "0 ✨" : `${hintsUsed}×`}
              </span>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-[#111210] px-2 py-2.5 text-center sm:p-3">
              <span className="block text-[10px] leading-tight text-[#9c9689]">
                Streak
              </span>
              <span className="font-mono-tabular mt-1 block whitespace-nowrap text-base font-bold text-[#f97316] sm:text-xl">
                {activeStreak}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-lg border border-white/10 bg-[#111210] px-4 py-3">
            <span className="mb-2 text-[10px] font-medium tracking-wider text-[#9c9689]">
              JALUR SELESAI ({puzzle.size}×{puzzle.size})
            </span>
            <div className="relative aspect-square w-36 overflow-hidden rounded-lg border border-white/12 bg-[#141714] p-1 sm:w-32">
              <svg
                viewBox={`0 0 ${puzzle.size * 100} ${puzzle.size * 100}`}
                className="h-full w-full"
              >
                <defs>
                  <linearGradient
                    id="jalur-summary-grad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#d4a24c" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                </defs>
                {Array.from({ length: puzzle.size * puzzle.size }).map((_, idx) => {
                  const r = Math.floor(idx / puzzle.size);
                  const c = idx % puzzle.size;
                  return (
                    <rect
                      key={idx}
                      x={c * 100 + 2}
                      y={r * 100 + 2}
                      width={96}
                      height={96}
                      rx={8}
                      fill="#1a241d"
                      stroke="rgba(255,255,255,0.06)"
                      strokeWidth={2}
                    />
                  );
                })}
                <polyline
                  points={solvedPathPoints}
                  fill="none"
                  stroke="url(#jalur-summary-grad)"
                  strokeWidth="30"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {wallLines.map((w) => (
                  <line
                    key={w.key}
                    x1={w.x1}
                    y1={w.y1}
                    x2={w.x2}
                    y2={w.y2}
                    stroke="#f3dfb8"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                ))}
                {Object.entries(puzzle.checkpoints).map(([idxStr, num]) => {
                  const idx = Number(idxStr);
                  const r = Math.floor(idx / puzzle.size);
                  const c = idx % puzzle.size;
                  return (
                    <g key={idxStr}>
                      <circle
                        cx={c * 100 + 50}
                        cy={r * 100 + 50}
                        r={26}
                        fill="#10291e"
                        stroke="#34d399"
                        strokeWidth={5}
                      />
                      <text
                        x={c * 100 + 50}
                        y={r * 100 + 59}
                        textAnchor="middle"
                        fill="#ebe5d8"
                        fontSize="28"
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        {num}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>

        {/* Share Actions */}
        <div className="mt-6 flex flex-col gap-2.5 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#34d399] px-4 py-2.5 text-xs font-bold text-[#0e1511] hover:bg-[#52e0ad] transition-colors cursor-pointer sm:flex-1"
          >
            {copiedShare ? (
              <>
                <Check className="h-4 w-4 shrink-0" />
                Tersalin untuk WA!
              </>
            ) : (
              <>
                <MessageCircle className="h-4 w-4 shrink-0" />
                Salin Hasil WhatsApp
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadCard}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#20221d] px-4 py-2.5 text-xs font-semibold text-[#ebe5d8] hover:border-white/30 cursor-pointer sm:w-auto"
          >
            <Download className="h-4 w-4 shrink-0 text-[#d4a24c]" />
            Kartu PNG
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => startFreeRun(freeSize)}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#141512] px-4 py-2 text-xs font-semibold text-[#ebe5d8] hover:border-white/25 cursor-pointer sm:flex-1"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#34d399]" />
            Main Free Play ({freeSize}×{freeSize})
          </button>

          <div className={`grid gap-2.5 sm:flex sm:items-center ${onExit ? "grid-cols-2" : "grid-cols-1"}`}>
            <button
              type="button"
              onClick={() => setPhase("SETUP")}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-white/12 bg-[#141512] px-4 py-2 text-xs font-medium text-[#9c9689] hover:text-[#ebe5d8] cursor-pointer"
            >
              Menu Jalur
            </button>

            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-white/12 bg-[#141512] px-4 py-2 text-xs font-medium text-[#9c9689] hover:text-[#ebe5d8] cursor-pointer"
              >
                Keluar
              </button>
            )}
          </div>
        </div>
      </div>

      <StatsModal
        open={showStatsModal}
        collection={collection}
        activeStreak={activeStreak}
        onClose={() => setShowStatsModal(false)}
      />
    </div>
  );
}

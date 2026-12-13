import { useEffect, useMemo, useRef, useState } from "react";
import { m } from "framer-motion";
import {
  Award,
  BadgeCheck,
  BookOpen,
  Calendar,
  Check,
  Download,
  Flame,
  HelpCircle,
  MessageCircle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import {
  KONEKSI_LEVEL_META,
  KONEKSI_MAX_MISTAKES,
  buildInitialBoardWords,
  createSeededRng,
  evaluateKoneksiGuess,
  getDailyChallengeKey,
  pickDailyKoneksiIndex,
  shuffleWithRng,
  type KoneksiGroup,
  type KoneksiGuessRecord,
  type KoneksiLevel,
  type KoneksiPuzzle,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import puzzlesJson from "./puzzles.json";
import {
  getActiveDailyStreak,
  loadDailyProgress,
  loadKoneksiCollection,
  recordKoneksiOutcome,
  saveDailyProgress,
  type KoneksiBadgeMeta,
  type KoneksiCollection,
} from "./collection";
import {
  buildEmojiGridLines,
  buildKoneksiVerificationCode,
  buildKoneksiWhatsAppShareText,
  downloadKoneksiResultCard,
  formatKoneksiTimestamp,
} from "./shareResult";
import { StatsModal } from "./StatsModal";
import { GuideModal } from "./GuideModal";

const PUZZLES = puzzlesJson as KoneksiPuzzle[];
const GUIDE_SEEN_KEY = "arcade-hub:koneksi-4x4-guide-seen";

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
    // ignore storage errors
  }
}

type RunMode = "daily" | "free";
type GamePhase = "SETUP" | "PLAYING" | "SUMMARY";

interface Koneksi4x4BoardProps {
  onExit?: () => void;
}

function getWordTileTextSize(word: string): string {
  const longestChunk = Math.max(
    0,
    ...word.split(/\s+/).map((part) => part.length)
  );
  if (longestChunk >= 10 || word.length >= 13) {
    return "text-[10px] sm:text-xs leading-tight";
  }
  if (longestChunk >= 8 || word.length >= 10) {
    return "text-[11px] sm:text-sm leading-tight";
  }
  return "text-xs sm:text-sm leading-tight";
}

export function Koneksi4x4Board({ onExit }: Koneksi4x4BoardProps) {
  const dailyKey = useMemo(() => getDailyChallengeKey(), []);
  const dailyPuzzleIndex = useMemo(
    () => pickDailyKoneksiIndex(PUZZLES.length, dailyKey),
    [dailyKey]
  );
  const dailyPuzzle = PUZZLES[dailyPuzzleIndex] ?? PUZZLES[0]!;

  const [collection, setCollection] = useState<KoneksiCollection>(() =>
    loadKoneksiCollection()
  );
  const [phase, setPhase] = useState<GamePhase>("SETUP");
  const [runMode, setRunMode] = useState<RunMode>("daily");
  const [activePuzzle, setActivePuzzle] = useState<KoneksiPuzzle>(dailyPuzzle);
  const [boardWords, setBoardWords] = useState<string[]>([]);
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [solvedLevels, setSolvedLevels] = useState<KoneksiLevel[]>([]);
  const [guesses, setGuesses] = useState<KoneksiGuessRecord[]>([]);
  const [guessKeys, setGuessKeys] = useState<string[]>([]);
  const [mistakesUsed, setMistakesUsed] = useState(0);
  const [gameStatus, setGameStatus] = useState<"PLAYING" | "WON" | "LOST">(
    "PLAYING"
  );
  const [feedbackBanner, setFeedbackBanner] = useState<{
    text: string;
    tone: "info" | "warn" | "good";
  } | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [completedAt, setCompletedAt] = useState<Date>(() => new Date());
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<
    KoneksiBadgeMeta[]
  >([]);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [isFirstTimeGuide, setIsFirstTimeGuide] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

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

  const feedbackTimerRef = useRef<number | null>(null);
  const outcomeRecordedRef = useRef(false);

  const activeStreak = useMemo(
    () => getActiveDailyStreak(collection, dailyKey),
    [collection, dailyKey]
  );

  const todayDailyDone =
    collection.dailyRecord?.dateKey === dailyKey ? collection.dailyRecord : null;

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showToast = (text: string, tone: "info" | "warn" | "good") => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setFeedbackBanner({ text, tone });
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackBanner(null);
      feedbackTimerRef.current = null;
    }, 2400);
  };

  const startDailyRun = () => {
    soundManager.play("reveal");
    setRunMode("daily");
    setCopiedShare(false);
    setNewlyUnlockedBadges([]);
    setFeedbackBanner(null);
    setSelectedWords([]);

    const saved = loadDailyProgress(dailyKey);
    if (saved && saved.puzzleId === dailyPuzzle.id) {
      setActivePuzzle(dailyPuzzle);
      setBoardWords(saved.boardWords);
      setSolvedLevels(saved.solvedLevels);
      setGuesses(saved.guesses);
      setGuessKeys(saved.guessKeys);
      setMistakesUsed(saved.mistakesUsed);
      setGameStatus(saved.status);
      if (saved.status === "PLAYING") {
        outcomeRecordedRef.current = false;
        setPhase("PLAYING");
        maybeOpenFirstTimeGuide();
      } else {
        outcomeRecordedRef.current = true;
        setCompletedAt(new Date(saved.completedAtMs ?? Date.now()));
        setPhase("SUMMARY");
      }
      return;
    }

    if (todayDailyDone) {
      outcomeRecordedRef.current = true;
      setActivePuzzle(dailyPuzzle);
      setBoardWords([]);
      setSolvedLevels(todayDailyDone.won ? [1, 2, 3, 4] : []);
      setGuesses(todayDailyDone.guesses);
      setGuessKeys([]);
      setMistakesUsed(todayDailyDone.mistakesUsed);
      setGameStatus(todayDailyDone.won ? "WON" : "LOST");
      setCompletedAt(new Date(todayDailyDone.completedAtMs));
      setPhase("SUMMARY");
      return;
    }

    const initialWords = buildInitialBoardWords(
      dailyPuzzle,
      createSeededRng(`koneksi-daily-board:${dailyKey}`)
    );
    outcomeRecordedRef.current = false;
    setActivePuzzle(dailyPuzzle);
    setBoardWords(initialWords);
    setSolvedLevels([]);
    setGuesses([]);
    setGuessKeys([]);
    setMistakesUsed(0);
    setGameStatus("PLAYING");
    saveDailyProgress({
      dateKey: dailyKey,
      puzzleId: dailyPuzzle.id,
      boardWords: initialWords,
      solvedLevels: [],
      guesses: [],
      guessKeys: [],
      mistakesUsed: 0,
      status: "PLAYING",
    });
    setPhase("PLAYING");
    maybeOpenFirstTimeGuide();
  };

  const startFreeRun = () => {
    soundManager.play("reveal");
    setRunMode("free");
    setCopiedShare(false);
    setNewlyUnlockedBadges([]);
    setFeedbackBanner(null);
    setSelectedWords([]);
    outcomeRecordedRef.current = false;

    const solvedSet = new Set(collection.solvedPuzzleIds);
    const unsolvedPool = PUZZLES.filter(
      (p) => p.id !== dailyPuzzle.id && !solvedSet.has(p.id)
    );
    const pool = unsolvedPool.length > 0 ? unsolvedPool : PUZZLES;
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? PUZZLES[0]!;
    const initialWords = buildInitialBoardWords(chosen, Math.random);

    setActivePuzzle(chosen);
    setBoardWords(initialWords);
    setSolvedLevels([]);
    setGuesses([]);
    setGuessKeys([]);
    setMistakesUsed(0);
    setGameStatus("PLAYING");
    setPhase("PLAYING");
    maybeOpenFirstTimeGuide();
  };

  const toggleWord = (word: string) => {
    if (gameStatus !== "PLAYING") return;
    setSelectedWords((prev) => {
      if (prev.includes(word)) {
        soundManager.play("click");
        return prev.filter((w) => w !== word);
      }
      if (prev.length >= 4) {
        return prev;
      }
      soundManager.play("card");
      return [...prev, word];
    });
  };

  const handleShuffle = () => {
    if (gameStatus !== "PLAYING") return;
    soundManager.play("click");
    setBoardWords((prev) => shuffleWithRng(prev, Math.random));
  };

  const handleDeselect = () => {
    if (selectedWords.length === 0) return;
    soundManager.play("click");
    setSelectedWords([]);
  };

  const finalizeRun = (
    won: boolean,
    nextMistakes: number,
    nextSolved: KoneksiLevel[],
    nextGuesses: KoneksiGuessRecord[],
    nextGuessKeys: string[],
    nextBoard: string[]
  ) => {
    const finishDate = new Date();
    setCompletedAt(finishDate);
    setGameStatus(won ? "WON" : "LOST");

    if (!outcomeRecordedRef.current) {
      outcomeRecordedRef.current = true;
      const result = recordKoneksiOutcome(collection, {
        puzzleId: activePuzzle.id,
        won,
        mistakesUsed: nextMistakes,
        maxMistakes: KONEKSI_MAX_MISTAKES,
        solvedOrder: nextSolved,
        guesses: nextGuesses,
        dailyKey: runMode === "daily" ? dailyKey : null,
        completedAtMs: finishDate.getTime(),
      });
      setCollection(result.collection);
      setNewlyUnlockedBadges(result.newlyUnlockedBadges);
    }

    if (runMode === "daily") {
      saveDailyProgress({
        dateKey: dailyKey,
        puzzleId: activePuzzle.id,
        boardWords: nextBoard,
        solvedLevels: nextSolved,
        guesses: nextGuesses,
        guessKeys: nextGuessKeys,
        mistakesUsed: nextMistakes,
        status: won ? "WON" : "LOST",
        completedAtMs: finishDate.getTime(),
      });
    }

    if (won) {
      soundManager.play("win");
      window.setTimeout(() => soundManager.play("cheer"), 180);
    }

    window.setTimeout(() => {
      setPhase("SUMMARY");
    }, won ? 750 : 950);
  };

  const handleSubmit = () => {
    if (gameStatus !== "PLAYING" || selectedWords.length !== 4) return;

    const evaluation = evaluateKoneksiGuess(
      activePuzzle,
      selectedWords,
      guessKeys
    );

    if (evaluation.kind === "INVALID") {
      showToast(evaluation.reason, "warn");
      return;
    }

    if (evaluation.kind === "DUPLICATE") {
      soundManager.play("click");
      showToast("Kombinasi 4 kata ini sudah pernah dicoba!", "info");
      return;
    }

    const nextGuessKeys = [...guessKeys, evaluation.selectionKey];
    const nextGuesses = [...guesses, evaluation.record];
    setGuessKeys(nextGuessKeys);
    setGuesses(nextGuesses);

    if (evaluation.kind === "CORRECT") {
      const matched = evaluation.matchedGroup;
      const solvedSet = new Set(matched.words);
      const nextBoard = boardWords.filter((w) => !solvedSet.has(w));
      const nextSolved = [...solvedLevels, matched.level];

      setBoardWords(nextBoard);
      setSolvedLevels(nextSolved);
      setSelectedWords([]);

      if (nextSolved.length === 4) {
        showToast("Semua 4 kategori terpecahkan!", "good");
        finalizeRun(
          true,
          mistakesUsed,
          nextSolved,
          nextGuesses,
          nextGuessKeys,
          nextBoard
        );
      } else {
        soundManager.play("reveal");
        showToast(`${matched.category} — Benar!`, "good");
        if (runMode === "daily") {
          saveDailyProgress({
            dateKey: dailyKey,
            puzzleId: activePuzzle.id,
            boardWords: nextBoard,
            solvedLevels: nextSolved,
            guesses: nextGuesses,
            guessKeys: nextGuessKeys,
            mistakesUsed,
            status: "PLAYING",
          });
        }
      }
      return;
    }

    // Wrong or One Away
    soundManager.play("wrong");
    setShakeKey((k) => k + 1);
    const nextMistakes = mistakesUsed + 1;
    setMistakesUsed(nextMistakes);

    if (nextMistakes >= KONEKSI_MAX_MISTAKES) {
      setSelectedWords([]);
      showToast("Nyawa habis! Membuka semua jawaban...", "warn");
      finalizeRun(
        false,
        nextMistakes,
        solvedLevels,
        nextGuesses,
        nextGuessKeys,
        boardWords
      );
      return;
    }

    if (evaluation.kind === "ONE_AWAY") {
      showToast("One away! (3 dari 4 kata sudah satu grup)", "warn");
    } else {
      showToast("Belum tepat. Coba perhatikan pola lain!", "warn");
    }

    if (runMode === "daily") {
      saveDailyProgress({
        dateKey: dailyKey,
        puzzleId: activePuzzle.id,
        boardWords,
        solvedLevels,
        guesses: nextGuesses,
        guessKeys: nextGuessKeys,
        mistakesUsed: nextMistakes,
        status: "PLAYING",
      });
    }
  };

  const solvedGroupsInOrder: KoneksiGroup[] = useMemo(() => {
    return solvedLevels
      .map((lv) => activePuzzle.groups.find((g) => g.level === lv))
      .filter((g): g is KoneksiGroup => Boolean(g));
  }, [solvedLevels, activePuzzle]);

  const allGroupsSorted: KoneksiGroup[] = useMemo(() => {
    return [...activePuzzle.groups].sort((a, b) => a.level - b.level);
  }, [activePuzzle]);

  const mistakesRemaining = Math.max(0, KONEKSI_MAX_MISTAKES - mistakesUsed);

  const shareParams = useMemo(
    () => ({
      puzzle: activePuzzle,
      won: gameStatus === "WON",
      mistakesUsed,
      guesses,
      dailyKey: runMode === "daily" ? dailyKey : null,
      streak: activeStreak,
      completedAt,
    }),
    [
      activePuzzle,
      gameStatus,
      mistakesUsed,
      guesses,
      runMode,
      dailyKey,
      activeStreak,
      completedAt,
    ]
  );

  const verificationCode = useMemo(
    () => buildKoneksiVerificationCode(shareParams),
    [shareParams]
  );

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(
        buildKoneksiWhatsAppShareText(shareParams, verificationCode)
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
    downloadKoneksiResultCard(shareParams, verificationCode);
  };

  /* ------------------------------------------------------------------------ */
  /*  SETUP / HOME VIEW                                                       */
  /* ------------------------------------------------------------------------ */
  if (phase === "SETUP") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="border-b border-white/12 pb-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono-tabular text-xs font-medium tracking-wider text-[#d4a24c]">
                ENGLISH CONNECTIONS • {PUZZLES.length} PUZZLES
              </p>
              <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[#ebe5d8] sm:text-5xl">
                Koneksi 4x4
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9c9689]">
                Temukan 4 kelompok beranggotakan 4 kata bahasa Inggris yang saling
                terhubung. Hati-hati dengan kata pengecoh — kamu hanya punya 4
                nyawa.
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
                <span>
                  Lencana ({collection.unlockedBadgeIds.length}/8)
                </span>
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
                    {collection.solvedPuzzleIds.length}
                  </span>
                </div>
                <div className="px-3 py-1.5 text-center">
                  <span className="block text-[10px] text-[#9c9689]">0 Salah</span>
                  <span className="font-mono-tabular text-sm font-bold text-[#d4a24c]">
                    {collection.perfectWins}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {/* Daily Challenge Card */}
          <div className="flex flex-col justify-between rounded-xl border border-[#d4a24c]/40 bg-[#1a1812] p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4a24c]/40 bg-[#d4a24c]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#d4a24c]">
                  <Calendar className="h-3.5 w-3.5" />
                  DAILY CHALLENGE
                </span>
                <span className="font-mono-tabular shrink-0 whitespace-nowrap text-xs text-[#9c9689]">
                  {dailyKey}
                </span>
              </div>

              <h2 className="font-display mt-3 text-2xl font-bold text-[#ebe5d8]">
                Puzzle Harian #{dailyPuzzle.id}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9c9689]">
                Semua pemain mendapatkan papan &amp; susunan awal yang sama persis
                hari ini. Pertahankan Daily Streak dan bagikan grid hasilmu!
              </p>

              {todayDailyDone && (
                <div className="mt-4 rounded-lg border border-white/10 bg-[#121310] px-3.5 py-2.5">
                  <p className="text-xs font-semibold text-[#ebe5d8]">
                    {todayDailyDone.won
                      ? `✓ Selesai hari ini (${KONEKSI_MAX_MISTAKES - todayDailyDone.mistakesUsed}/${KONEKSI_MAX_MISTAKES} nyawa tersisa)`
                      : "✕ Percobaan hari ini selesai"}
                  </p>
                  <p className="mt-1 font-mono-tabular text-xs tracking-wider">
                    {buildEmojiGridLines(todayDailyDone.guesses).join("  ")}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={startDailyRun}
              className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#d4a24c] px-5 py-2.5 text-sm font-bold text-[#111210] hover:bg-[#e1b35f] transition-colors cursor-pointer"
            >
              <Calendar className="h-4 w-4" />
              <span>
                {todayDailyDone ? "Lihat Hasil Daily Hari Ini" : "Mainkan Daily Challenge"}
              </span>
            </button>
          </div>

          {/* Free Play Card */}
          <div className="flex flex-col justify-between rounded-xl border border-white/12 bg-[#161714] p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-[#ebe5d8]">
                  <Sparkles className="h-3.5 w-3.5 text-[#34d399]" />
                  FREE PLAY ARCHIVE
                </span>
                <span className="font-mono-tabular text-xs text-[#9c9689]">
                  {collection.solvedPuzzleIds.length}/{PUZZLES.length}
                </span>
              </div>

              <h2 className="font-display mt-3 text-2xl font-bold text-[#ebe5d8]">
                Main Bebas Tanpa Batas
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9c9689]">
                Latihan atau habiskan waktu dengan mengambil puzzle acak dari
                arsip {PUZZLES.length} papan NYT Connections berbahasa Inggris yang
                belum kamu pecahkan.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {([1, 2, 3, 4] as KoneksiLevel[]).map((lv) => {
                  const meta = KONEKSI_LEVEL_META[lv];
                  return (
                    <div
                      key={lv}
                      className="rounded-md px-2 py-1.5 text-center text-[10px] font-bold"
                      style={{
                        backgroundColor: meta.bgHex,
                        color: meta.textHex,
                      }}
                    >
                      {meta.englishLabel}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={startFreeRun}
              className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-white/18 bg-[#22241f] px-5 py-2.5 text-sm font-semibold text-[#ebe5d8] hover:border-white/30 hover:bg-[#2b2e28] transition-colors cursor-pointer"
            >
              <Shuffle className="h-4 w-4 text-[#34d399]" />
              <span>Acak Papan Baru</span>
            </button>
          </div>
        </div>

        {/* How to play collapsible + interactive guide CTA */}
        <div className="mt-5 rounded-xl border border-white/10 bg-[#151613] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowHowTo((v) => !v)}
              className="flex flex-1 items-center justify-between text-left text-xs font-semibold text-[#ebe5d8] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#d4a24c]" />
                Bingung cara mainnya? Ringkasan &amp; Panduan Koneksi 4x4
              </span>
              <span className="ml-2 text-[#9c9689]">
                {showHowTo ? "Tutup" : "Ringkasan"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => openGuide(false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#d4a24c]/40 bg-[#d4a24c]/12 px-3 py-1.5 text-[11px] font-semibold text-[#d4a24c] hover:bg-[#d4a24c]/20 transition-colors cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Buka Panduan &amp; Latihan Mini
            </button>
          </div>
          {showHowTo && (
            <ul className="mt-3 space-y-1.5 border-t border-white/8 pt-3 text-xs leading-relaxed text-[#9c9689]">
              <li>
                • Pilih <strong>4 kata</strong> yang menurutmu berada dalam satu
                kategori yang sama lalu tekan <strong>Submit</strong>.
              </li>
              <li>
                • Jika <strong>3 dari 4</strong> kata sudah benar, muncul petunjuk{" "}
                <em>&ldquo;One away!&rdquo;</em> — artinya tinggal ganti 1 kata
                pengecoh.
              </li>
              <li>
                • Warna kategori menunjukkan tingkat kelicikan:{" "}
                <span className="text-[#facc15]">Kuning (lurus)</span> →{" "}
                <span className="text-[#4ade80]">Hijau</span> →{" "}
                <span className="text-[#60a5fa]">Biru</span> →{" "}
                <span className="text-[#c084fc]">Ungu (wordplay / tersulit)</span>.
              </li>
              <li>
                • Kamu punya <strong>4 nyawa kesalahan</strong>. Menebak kombinasi
                yang sama persis tidak mengurangi nyawa.
              </li>
            </ul>
          )}
        </div>

        <StatsModal
          open={showStatsModal}
          collection={collection}
          activeStreak={activeStreak}
          totalPuzzles={PUZZLES.length}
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
    return (
      <div className="mx-auto max-w-2xl px-3.5 py-5 sm:px-5 sm:py-8">
        {/* Top Meta Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                runMode === "daily"
                  ? "border-[#d4a24c]/40 bg-[#d4a24c]/15 text-[#d4a24c]"
                  : "border-white/15 bg-white/5 text-[#ebe5d8]"
              }`}
            >
              {runMode === "daily" ? (
                <>
                  <Calendar className="h-3 w-3" />
                  Daily {dailyKey}
                </>
              ) : (
                `Free Play #${activePuzzle.id}`
              )}
            </span>
            <span className="font-mono-tabular text-xs text-[#9c9689]">
              #{activePuzzle.id}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openGuide(false)}
              className="inline-flex items-center gap-1 rounded-md border border-[#d4a24c]/35 bg-[#1e1a12] px-2.5 py-1 text-xs font-medium text-[#d4a24c] hover:border-[#d4a24c] hover:bg-[#272115] cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Panduan</span>
            </button>
            <button
              type="button"
              onClick={() => setShowStatsModal(true)}
              className="rounded-md border border-white/12 bg-[#171815] px-2.5 py-1 text-xs text-[#9c9689] hover:text-[#ebe5d8] cursor-pointer"
            >
              Lencana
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

        {/* Toast feedback */}
        <div className="mb-3 flex min-h-[34px] items-center justify-center">
          {feedbackBanner ? (
            <m.div
              key={feedbackBanner.text + shakeKey}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-full border px-3.5 py-1 text-xs font-semibold ${
                feedbackBanner.tone === "good"
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                  : feedbackBanner.tone === "warn"
                    ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                    : "border-white/20 bg-white/10 text-[#ebe5d8]"
              }`}
            >
              {feedbackBanner.text}
            </m.div>
          ) : (
            <p className="text-xs text-[#9c9689]">
              Buat 4 kelompok berisi 4 kata yang saling berhubungan
            </p>
          )}
        </div>

        {/* Solved Group Banners */}
        {solvedGroupsInOrder.length > 0 && (
          <div className="mb-2.5 space-y-2">
            {solvedGroupsInOrder.map((group) => {
              const meta = KONEKSI_LEVEL_META[group.level];
              return (
                <m.div
                  key={group.level}
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="rounded-xl px-4 py-3 text-center shadow-sm"
                  style={{
                    backgroundColor: meta.bgHex,
                    color: meta.textHex,
                  }}
                >
                  <p className="text-xs font-extrabold uppercase tracking-wide sm:text-sm">
                    {group.category}
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-[11px] font-semibold sm:text-xs">
                    {group.words.join(", ")}
                  </p>
                </m.div>
              );
            })}
          </div>
        )}

        {/* Remaining 4-column Word Grid */}
        {boardWords.length > 0 && (
          <m.div
            key={shakeKey}
            animate={
              shakeKey > 0 ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }
            }
            transition={{ duration: 0.32 }}
            className="grid grid-cols-4 gap-1.5 sm:gap-2.5"
          >
            {boardWords.map((word) => {
              const isSelected = selectedWords.includes(word);
              return (
                <button
                  key={word}
                  type="button"
                  onClick={() => toggleWord(word)}
                  disabled={gameStatus !== "PLAYING"}
                  className={`flex min-h-[60px] sm:min-h-[72px] items-center justify-center rounded-xl border px-1.5 py-2 text-center font-bold uppercase break-words [overflow-wrap:anywhere] transition-all select-none cursor-pointer ${getWordTileTextSize(
                    word
                  )} ${
                    isSelected
                      ? "scale-[0.97] border-[#f3d18a] bg-[#d4a24c] text-[#111210] shadow-md"
                      : "border-white/12 bg-[#1b1c18] text-[#ebe5d8] hover:border-white/28 hover:bg-[#232520]"
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </m.div>
        )}

        {/* Mistakes Indicator */}
        <div className="mt-5 flex items-center justify-center gap-2.5 text-xs text-[#9c9689]">
          <span>Sisa nyawa:</span>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: KONEKSI_MAX_MISTAKES }).map((_, idx) => {
              const alive = idx < mistakesRemaining;
              return (
                <span
                  key={idx}
                  className={`h-3 w-3 rounded-full transition-all ${
                    alive
                      ? "bg-[#d4a24c] shadow-[0_0_8px_rgba(212,162,76,0.5)]"
                      : "border border-white/20 bg-transparent"
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Action Controls */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleShuffle}
            disabled={gameStatus !== "PLAYING"}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/18 bg-[#171815] px-4 py-2 text-xs font-semibold text-[#ebe5d8] hover:border-white/35 disabled:opacity-40 cursor-pointer"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Acak
          </button>

          <button
            type="button"
            onClick={handleDeselect}
            disabled={gameStatus !== "PLAYING" || selectedWords.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/18 bg-[#171815] px-4 py-2 text-xs font-semibold text-[#ebe5d8] hover:border-white/35 disabled:opacity-40 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Batal Pilih
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={gameStatus !== "PLAYING" || selectedWords.length !== 4}
            className="inline-flex min-h-[44px] min-w-[116px] items-center justify-center rounded-full bg-[#ebe5d8] px-6 py-2 text-xs font-bold text-[#111210] hover:bg-white disabled:bg-white/15 disabled:text-white/40 transition-colors cursor-pointer"
          >
            Submit ({selectedWords.length}/4)
          </button>
        </div>

        <StatsModal
          open={showStatsModal}
          collection={collection}
          activeStreak={activeStreak}
          totalPuzzles={PUZZLES.length}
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
  /*  SUMMARY VIEW                                                            */
  /* ------------------------------------------------------------------------ */
  const won = gameStatus === "WON";
  const emojiRows = buildEmojiGridLines(guesses);

  return (
    <div className="mx-auto max-w-2xl px-3.5 py-6 sm:px-5 sm:py-10">
      <div className="rounded-2xl border border-white/12 bg-[#161714] p-5 sm:p-7">
        {/* Header */}
        <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono-tabular text-xs font-semibold text-[#d4a24c]">
              {runMode === "daily"
                ? `DAILY CHALLENGE • ${dailyKey}`
                : `FREE PLAY • PUZZLE #${activePuzzle.id}`}
            </p>
            <h1 className="font-display mt-1 text-2xl font-bold text-[#ebe5d8] sm:text-3xl">
              {won
                ? mistakesUsed === 0
                  ? "Sempurna Tanpa Salah!"
                  : "Puzzle Terpecahkan!"
                : "Nyawa Habis — Jawaban Terbuka"}
            </h1>
            <p className="mt-1 text-xs text-[#9c9689]">
              NYT Connections #{activePuzzle.id} ({activePuzzle.date}) •{" "}
              {formatKoneksiTimestamp(completedAt)}
            </p>
          </div>

          <span className="inline-flex shrink-0 self-start items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-emerald-300">
            <BadgeCheck className="h-3.5 w-3.5" />
            {verificationCode}
          </span>
        </div>

        {/* Newly unlocked badges */}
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

        {/* Quick stats + Emoji grid */}
        <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto]">
          <div className="grid grid-cols-3 gap-2">
            <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center sm:p-3">
              <span className="block text-[10px] text-[#9c9689]">Sisa Nyawa</span>
              <span className="font-mono-tabular mt-0.5 block text-lg font-bold text-[#ebe5d8] sm:text-xl">
                {mistakesRemaining}/{KONEKSI_MAX_MISTAKES}
              </span>
            </div>
            <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center sm:p-3">
              <span className="block text-[10px] text-[#9c9689]">Tebakan</span>
              <span className="font-mono-tabular mt-0.5 block text-lg font-bold text-[#d4a24c] sm:text-xl">
                {guesses.length}x
              </span>
            </div>
            <div className="min-w-0 rounded-lg border border-white/10 bg-[#111210] p-2.5 text-center sm:p-3">
              <span className="block text-[10px] text-[#9c9689]">Daily Streak</span>
              <span className="font-mono-tabular mt-0.5 block text-lg font-bold text-[#f97316] sm:text-xl">
                {activeStreak}
              </span>
            </div>
          </div>

          <div className="flex min-w-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-[#111210] px-4 py-2.5">
            <span className="mb-1.5 text-[10px] font-medium text-[#9c9689]">
              POLA TEBAKAN
            </span>
            <div className="space-y-1 font-mono-tabular text-base leading-normal tracking-wider">
              {emojiRows.map((row, idx) => (
                <div key={idx}>{row}</div>
              ))}
            </div>
          </div>
        </div>

        {/* Full 4 Categories Reveal */}
        <div className="mt-5 space-y-2">
          {allGroupsSorted.map((group) => {
            const meta = KONEKSI_LEVEL_META[group.level];
            const wasSolvedByPlayer = solvedLevels.includes(group.level);
            return (
              <div
                key={group.level}
                className="rounded-xl px-4 py-3 text-center"
                style={{
                  backgroundColor: meta.bgHex,
                  color: meta.textHex,
                  opacity: won || wasSolvedByPlayer ? 1 : 0.88,
                }}
              >
                <p className="break-words [overflow-wrap:anywhere] text-xs font-extrabold uppercase tracking-wide sm:text-sm">
                  {group.category}
                  {!won && !wasSolvedByPlayer ? " (Belum Tertebak)" : ""}
                </p>
                <p className="font-mono-tabular mt-0.5 break-words [overflow-wrap:anywhere] text-[11px] font-semibold sm:text-xs">
                  {group.words.join(", ")}
                </p>
              </div>
            );
          })}
        </div>

        {/* Share & Replay Actions */}
        <div className="mt-6 flex flex-col gap-2.5 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#d4a24c] px-4 py-2.5 text-xs font-bold text-[#111210] hover:bg-[#e1b35f] transition-colors cursor-pointer sm:flex-1"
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
            onClick={startFreeRun}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#141512] px-4 py-2 text-xs font-semibold text-[#ebe5d8] hover:border-white/25 cursor-pointer sm:flex-1"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#34d399]" />
            Main Free Play Baru
          </button>

          <div className={`grid gap-2.5 sm:flex sm:items-center ${onExit ? "grid-cols-2" : "grid-cols-1"}`}>
            <button
              type="button"
              onClick={() => setPhase("SETUP")}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-white/12 bg-[#141512] px-4 py-2 text-xs font-medium text-[#9c9689] hover:text-[#ebe5d8] cursor-pointer"
            >
              Menu Koneksi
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
        totalPuzzles={PUZZLES.length}
        onClose={() => setShowStatsModal(false)}
      />
    </div>
  );
}

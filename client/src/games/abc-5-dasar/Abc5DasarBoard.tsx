import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { m } from "framer-motion";
import {
  Clock,
  Flag,
  Flame,
  Heart,
  Send,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import {
  matchAbcAnswer,
  type Abc5DasarView,
  type AbcRuleType,
} from "@arcade-hub/shared";

const RULE_TAG_LABEL: Record<AbcRuleType, string> = {
  starts_with: "HURUF AWAL",
  ends_with: "AKHIRAN",
  contains: "MENGANDUNG",
  two_words: "2 KATA",
};
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

function LifeHearts({
  lives,
  maxLives,
}: {
  lives: number;
  maxLives: number;
}) {
  return (
    <div className="flex items-center gap-1" title={`${lives}/${maxLives} nyawa`}>
      {Array.from({ length: maxLives }).map((_, idx) => {
        const alive = idx < lives;
        return (
          <Heart
            key={idx}
            className={`h-3.5 w-3.5 transition-all sm:h-4 sm:w-4 ${
              alive
                ? "fill-[#d9483b] text-[#d9483b] drop-shadow-[0_0_6px_rgba(217,72,59,0.45)]"
                : "text-white/20"
            }`}
          />
        );
      })}
    </div>
  );
}

export function Abc5DasarBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  serverTimeOffsetMs = 0,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as Abc5DasarView | null;

  const [wordInput, setWordInput] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now() + serverTimeOffsetMs);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNowMs(Date.now() + serverTimeOffsetMs);
    if (!view?.turnDeadlineAt || view.phase !== "PLAYING") return;
    const id = window.setInterval(() => {
      setNowMs(Date.now() + serverTimeOffsetMs);
    }, 100);
    return () => window.clearInterval(id);
  }, [view?.turnDeadlineAt, view?.phase, serverTimeOffsetMs]);

  const isMyTurn = Boolean(
    view && view.phase === "PLAYING" && playerId && view.activePlayerId === playerId
  );

  // Auto-focus input and clear error when turn switches to me or new round starts
  useEffect(() => {
    setLocalError(null);
    if (isMyTurn) {
      setWordInput("");
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
    }
  }, [isMyTurn, view?.roundNumber]);

  // Audio feedback on game events
  useEffect(() => {
    if (!lastEvents.length) return;
    for (const ev of lastEvents) {
      if (ev.type === "WORD_ACCEPTED") {
        soundManager.play("card");
      } else if (ev.type === "ROUND_STARTED") {
        soundManager.play("reveal");
      } else if (ev.type === "ROUND_LOST") {
        const loserId = ev.payload?.loserId;
        if (loserId === playerId) {
          soundManager.play("wrong");
        } else {
          soundManager.play("win");
        }
      } else if (ev.type === "MATCH_WON") {
        const winnerId = ev.payload?.winnerId;
        if (winnerId === playerId) {
          soundManager.play("win");
          window.setTimeout(() => soundManager.play("cheer"), 180);
        } else {
          soundManager.play("wrong");
        }
      }
    }
  }, [lastEvents, playerId]);

  const me = room.players.find((p) => p.id === playerId) ?? null;
  const opponent = room.players.find((p) => p.id !== playerId) ?? null;

  const remainingMs = useMemo(() => {
    if (!view?.turnDeadlineAt || view.phase !== "PLAYING") return 0;
    return Math.max(0, view.turnDeadlineAt - nowMs);
  }, [view?.turnDeadlineAt, view?.phase, nowMs]);

  if (!view) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-[#9c9689]">
        Memuat papan ABC 5 Dasar Rally...
      </div>
    );
  }

  const myLives = (playerId ? view.lives[playerId] : view.maxLives) ?? 0;
  const oppLives = (opponent ? view.lives[opponent.id] : view.maxLives) ?? 0;
  const winner = room.players.find((p) => p.id === view.winnerId) ?? null;
  const bothReady =
    room.players.length === 2 && room.players.every((p) => p.ready);

  const remainingSec = (remainingMs / 1000).toFixed(1);
  const timerPct =
    view.turnDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / view.turnDurationMs) * 100))
      : 0;
  const isUrgent = view.phase === "PLAYING" && remainingMs <= 4500;

  const triggerInputError = (msg: string) => {
    soundManager.play("wrong");
    setLocalError(msg);
    setShakeKey((k) => k + 1);
    inputRef.current?.focus();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isMyTurn) return;

    const trimmed = wordInput.trim();
    const match = matchAbcAnswer(
      {
        categoryId: view.categoryId,
        ruleType: view.ruleType,
        pattern: view.pattern,
      },
      trimmed
    );
    if (!match.ok) {
      if (match.reason === "EMPTY") {
        triggerInputError("Ketik minimal 2 huruf.");
      } else if (match.reason === "RULE_MISMATCH") {
        triggerInputError(view.promptRuleError);
      } else {
        triggerInputError(
          `"${trimmed}" belum terdaftar di kamus ${view.categoryLabel}.`
        );
      }
      return;
    }

    const alreadyUsed = view.usedWords.some(
      (w) => w.canonicalKey === match.canonicalKey
    );
    if (alreadyUsed) {
      triggerInputError(`"${match.canonical}" sudah pernah dipakai!`);
      return;
    }

    setLocalError(null);
    setWordInput("");
    onAction({ type: "SUBMIT_WORD", word: trimmed });
  };

  const handleSurrender = () => {
    if (!isMyTurn) return;
    soundManager.play("click");
    onAction({ type: "SURRENDER_ROUND" });
  };

  const activePlayerName =
    view.activePlayerId === playerId
      ? me?.name ?? "Kamu"
      : opponent?.name ?? "Lawan";

  const getPlayerName = (id: string) =>
    room.players.find((p) => p.id === id)?.name ?? "Pemain";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-5">
      {/* Top Lives & Round HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#171815]/95 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="rounded-md border border-[#d4a24c]/35 bg-[#221f14] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#d4a24c] sm:px-2.5 sm:text-[11px]">
            Ronde {view.roundNumber}
          </span>
          <span className="hidden text-xs text-[#9c9689] sm:inline">
            Rekor rally:{" "}
            <strong className="font-mono-tabular text-[#ebe5d8]">
              {view.longestRally} kata
            </strong>
          </span>
        </div>

        <div className="flex min-w-0 items-center gap-2.5 text-xs sm:gap-4">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="max-w-[75px] truncate font-medium text-[#ebe5d8] sm:max-w-[140px]">
              {me?.name ?? "Kamu"}
            </span>
            <LifeHearts lives={myLives} maxLives={view.maxLives} />
          </div>

          <span className="shrink-0 text-[#5e5c54]">vs</span>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <LifeHearts lives={oppLives} maxLives={view.maxLives} />
            <span className="max-w-[75px] truncate font-medium text-[#cfc8ba] sm:max-w-[140px]">
              {opponent?.name ?? "Lawan"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Felt Arena */}
      <div className="baize-felt flex flex-col gap-4 rounded-2xl p-3.5 sm:gap-5 sm:p-6">
        {/* PHASE 1: PLAYING */}
        {view.phase === "PLAYING" && (
          <div className="space-y-4">
            {/* Prompt Showcase Card */}
            <div className="rounded-2xl border border-[#d4a24c]/35 bg-[#121915]/95 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 sm:gap-4">
                  <div
                    className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 px-1 text-center font-display font-black shadow-[0_0_20px_rgba(212,162,76,0.2)] sm:h-20 sm:w-20 ${
                      view.ruleType === "starts_with"
                        ? "border-[#d4a24c] bg-[#241e12] text-4xl text-[#f3dfb8] sm:text-5xl"
                        : "border-emerald-400/75 bg-[#12241e] text-lg leading-tight text-emerald-200 sm:text-xl"
                    }`}
                  >
                    {view.promptBadge}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          view.ruleType === "starts_with"
                            ? "bg-[#d4a24c]/18 text-[#d4a24c]"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {RULE_TAG_LABEL[view.ruleType]}
                      </span>
                      <span className="text-[11px] font-medium text-[#9c9689]">
                        • Sebutkan bergantian
                      </span>
                    </div>
                    <h2 className="font-display mt-1 text-2xl font-bold text-[#ebe5d8] sm:text-3xl">
                      {view.promptTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#9c9689]">
                      {view.categoryHint}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3 py-1 font-mono-tabular text-xs font-semibold text-[#ebe5d8]">
                    <Flame className="h-3.5 w-3.5 text-[#f97316]" />
                    Rally {view.usedWords.length}
                  </span>
                  {view.usedWords.length >= 5 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                      <Zap className="h-3 w-3" />
                      {view.turnDurationMs / 1000}d
                    </span>
                  )}
                </div>
              </div>

              {/* Active Turn & Countdown Bar */}
              <div className="mt-4 border-t border-white/10 pt-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      isMyTurn ? "text-[#f3dfb8]" : "text-[#9c9689]"
                    }`}
                  >
                    {isMyTurn
                      ? "Giliranmu! Ketik jawaban sebelum waktu habis"
                      : `Menunggu giliran ${activePlayerName}...`}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono-tabular text-sm font-bold ${
                      isUrgent
                        ? "animate-pulse text-[#f87171]"
                        : isMyTurn
                          ? "text-[#d4a24c]"
                          : "text-[#cfc8ba]"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {remainingSec}s
                  </span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      isUrgent
                        ? "bg-[#ef4444]"
                        : isMyTurn
                          ? "bg-[#d4a24c]"
                          : "bg-emerald-400/70"
                    }`}
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Answer Input Bar */}
            <m.form
              key={shakeKey}
              animate={
                shakeKey > 0 ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }
              }
              transition={{ duration: 0.28 }}
              onSubmit={handleSubmit}
              className={`rounded-xl border p-3.5 sm:p-4 ${
                isMyTurn
                  ? "border-[#d4a24c]/55 bg-[#1b1912]/95 shadow-lg"
                  : "border-white/10 bg-[#121915]/75 opacity-80"
              }`}
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  ref={inputRef}
                  type="text"
                  value={wordInput}
                  disabled={!isMyTurn}
                  onChange={(e) => {
                    setWordInput(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={
                    isMyTurn
                      ? view.promptPlaceholder
                      : `Tunggu ${activePlayerName} menjawab...`
                  }
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="min-h-[46px] flex-1 rounded-lg border border-white/15 bg-[#0f120f] px-3.5 py-2 text-sm font-medium text-[#ebe5d8] placeholder:text-[#6f746c] focus:border-[#d4a24c] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                />

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={!isMyTurn || !wordInput.trim()}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#d4a24c] px-5 py-2 text-xs font-bold text-[#111210] hover:bg-[#e1b35f] disabled:cursor-not-allowed disabled:opacity-40 transition-colors cursor-pointer sm:flex-none"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Kirim
                  </button>

                  {isMyTurn && (
                    <button
                      type="button"
                      onClick={handleSurrender}
                      title="Menyerah ronde ini (-1 nyawa)"
                      className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg border border-[#d9483b]/40 bg-[#d9483b]/12 px-3.5 py-2 text-xs font-semibold text-[#f5b4ae] hover:bg-[#d9483b]/25 transition-colors cursor-pointer"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Menyerah</span>
                    </button>
                  )}
                </div>
              </div>

              {localError && (
                <p className="mt-2 text-xs font-medium text-[#f5b4ae]">
                  {localError}
                </p>
              )}
            </m.form>

            {/* Used Words Rally Feed */}
            <div className="rounded-xl border border-white/10 bg-[#121915]/85 p-3.5 sm:p-4">
              <div className="flex items-center justify-between text-[11px] text-[#9c9689]">
                <span className="font-semibold uppercase tracking-wider">
                  Kata yang Sudah Dipakai ({view.usedWords.length})
                </span>
                <span>Tidak boleh diulang di ronde ini</span>
              </div>

              {view.usedWords.length === 0 ? (
                <p className="mt-3 text-center text-xs text-[#7d877e]">
                  Belum ada kata disebut. Mulai rally pertama!
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[...view.usedWords].reverse().map((item, idx) => {
                    const isMine = item.playerId === playerId;
                    const isNewest = idx === 0;
                    return (
                      <span
                        key={item.canonicalKey}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                          isNewest
                            ? isMine
                              ? "border-[#d4a24c] bg-[#d4a24c]/20 text-[#f3dfb8]"
                              : "border-emerald-400/60 bg-emerald-500/18 text-emerald-200"
                            : isMine
                              ? "border-[#d4a24c]/25 bg-[#1e1b14] text-[#dfd5bf]"
                              : "border-white/12 bg-[#171c19] text-[#c7d1c8]"
                        }`}
                      >
                        <span className="font-semibold">{item.word}</span>
                        {item.typoCorrected && (
                          <span
                            className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide opacity-80"
                            title="Typo dikoreksi otomatis"
                          >
                            koreksi
                          </span>
                        )}
                        <span className="text-[10px] opacity-65">
                          • {isMine ? "Kamu" : opponent?.name ?? "Lawan"}
                        </span>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PHASE 2: ROUND_END */}
        {view.phase === "ROUND_END" && view.lastRoundSummary && (
          <div className="mx-auto my-3 w-full max-w-2xl space-y-5 text-center">
            <div>
              <p className="flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider text-[#d4a24c]">
                <Sparkles className="h-3.5 w-3.5" />
                Ronde {view.lastRoundSummary.roundNumber} Selesai • Rally{" "}
                {view.lastRoundSummary.rallyCount} Kata
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#f3dfb8] sm:text-3xl">
                {view.lastRoundSummary.loserId === playerId
                  ? "Kamu Kehilangan 1 Nyawa!"
                  : `${getPlayerName(view.lastRoundSummary.loserId)} Kehilangan 1 Nyawa!`}
              </h2>
              <p className="mt-1 text-xs text-[#a9b5ab]">
                {view.lastRoundSummary.reason === "TIMEOUT"
                  ? `Waktu habis saat giliran ${getPlayerName(view.lastRoundSummary.loserId)}.`
                  : view.lastRoundSummary.reason === "SURRENDER"
                    ? `${getPlayerName(view.lastRoundSummary.loserId)} menyerah di ronde ini.`
                    : `Semua jawaban di kamus untuk "${view.lastRoundSummary.promptTitle}" habis terpakai!`}
              </p>
            </div>

            {/* Sample unused answers */}
            {view.lastRoundSummary.sampleUnusedWords.length > 0 && (
              <div className="rounded-xl border border-white/12 bg-[#121915]/90 p-4 text-left">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#d4a24c]">
                  Contoh jawaban ({view.lastRoundSummary.promptTitle}) yang belum
                  dipakai:
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {view.lastRoundSummary.sampleUnusedWords.map((w) => (
                    <span
                      key={w}
                      className="rounded-md border border-white/12 bg-[#1b221e] px-2.5 py-1 text-xs font-medium text-[#ebe5d8]"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Remaining Lives Recap */}
            <div className="grid grid-cols-2 gap-3">
              {[me, opponent].map((p) => {
                if (!p) return null;
                const pLives = view.lives[p.id] ?? 0;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col items-center gap-1.5 rounded-xl border border-white/12 bg-[#121915]/90 p-3.5"
                  >
                    <span className="text-xs font-semibold text-[#ebe5d8]">
                      {p.name}
                    </span>
                    <LifeHearts lives={pLives} maxLives={view.maxLives} />
                    <span className="font-mono-tabular text-[11px] text-[#9c9689]">
                      Sisa {pLives}/{view.maxLives} nyawa
                    </span>
                  </div>
                );
              })}
            </div>

            {(() => {
              const iAmReady = Boolean(
                playerId && view.readyForNextRound[playerId]
              );
              const readyCount = Object.values(view.readyForNextRound).filter(
                Boolean
              ).length;
              return (
                <button
                  type="button"
                  disabled={iAmReady}
                  onClick={() => onAction({ type: "NEXT_ROUND" })}
                  className="min-h-[44px] w-full rounded-xl bg-[#d4a24c] px-6 py-2.5 text-sm font-semibold text-[#111210] hover:bg-[#dfb263] disabled:cursor-default disabled:opacity-65 transition-colors cursor-pointer sm:w-auto"
                >
                  {iAmReady
                    ? `Menunggu ${opponent?.name ?? "lawan"}... (${readyCount}/2)`
                    : `Lanjut Ronde Berikutnya (${readyCount}/2)`}
                </button>
              );
            })()}
          </div>
        )}

        {/* PHASE 3: MATCH_END / MATCH_OVER */}
        {(view.phase === "MATCH_END" || room.phase === "MATCH_OVER") && (
          <div className="mx-auto my-4 w-full max-w-2xl space-y-5 text-center">
            <div>
              <p className="flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider text-[#d4a24c]">
                <Trophy className="h-4 w-4" />
                Match Selesai
              </p>
              <h2 className="font-display mt-1 text-3xl font-bold text-[#f3dfb8]">
                {winner?.id === playerId
                  ? "Kamu Menang!"
                  : `${winner?.name ?? "Lawan"} Menang!`}
              </h2>
              {room.customStake && (
                <p className="mt-1.5 text-xs text-[#d6dfd7]">
                  Taruhan: {room.customStake}
                </p>
              )}
            </div>

            {view.lastRoundSummary &&
              view.lastRoundSummary.sampleUnusedWords.length > 0 && (
                <div className="rounded-xl border border-white/12 bg-[#121915]/90 p-4 text-left">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9c9689]">
                    Contoh jawaban ronde terakhir (
                    {view.lastRoundSummary.promptTitle}):
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {view.lastRoundSummary.sampleUnusedWords.map((w) => (
                      <span
                        key={w}
                        className="rounded-md border border-white/12 bg-[#1b221e] px-2.5 py-1 text-xs text-[#ebe5d8]"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                </div>
              )}

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-white/10 bg-[#121915]/90 p-3">
                <span className="block text-[10px] text-[#9c9689]">
                  Kata {me?.name ?? "Kamu"}
                </span>
                <span className="font-mono-tabular mt-0.5 block text-xl font-bold text-[#d4a24c]">
                  {(playerId ? view.totalWordsPlayed[playerId] : 0) ?? 0}
                </span>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#121915]/90 p-3">
                <span className="block text-[10px] text-[#9c9689]">
                  Kata {opponent?.name ?? "Lawan"}
                </span>
                <span className="font-mono-tabular mt-0.5 block text-xl font-bold text-[#ebe5d8]">
                  {(opponent ? view.totalWordsPlayed[opponent.id] : 0) ?? 0}
                </span>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#121915]/90 p-3">
                <span className="block text-[10px] text-[#9c9689]">
                  Rally Terpanjang
                </span>
                <span className="font-mono-tabular mt-0.5 block text-xl font-bold text-emerald-400">
                  {view.longestRally}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {me && (
                <button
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
                onClick={onStartMatch}
                disabled={!bothReady}
                className="min-h-[42px] rounded-lg bg-[#d9483b] px-4 py-2 text-xs font-semibold text-white disabled:opacity-35 cursor-pointer"
              >
                Mulai
              </button>
              <button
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

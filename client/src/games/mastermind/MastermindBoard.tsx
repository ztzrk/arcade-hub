import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Delete,
  Lock,
  LockOpen,
  RotateCcw,
  Send,
  Shuffle,
  Sparkles,
} from "lucide-react";
import {
  MASTERMIND_CODE_LENGTH,
  MASTERMIND_COLOR_BY_ID,
  MASTERMIND_COLOR_IDS,
  MASTERMIND_COLORS,
  type MastermindColorId,
  type MastermindView,
  type PublicPlayer,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

function getSeatAccent(seat: 0 | 1): {
  dot: string;
  pill: string;
} {
  if (seat === 0) {
    return {
      dot: "bg-[#d4a24c]",
      pill: "bg-[#d4a24c]/18 text-[#f3dfb8] border-[#d4a24c]/35",
    };
  }
  return {
    dot: "bg-[#ef6458]",
    pill: "bg-[#ef6458]/18 text-[#fbc5c0] border-[#ef6458]/35",
  };
}

interface ColorPegProps {
  colorId: MastermindColorId | null;
  size?: "sm" | "md" | "lg";
  active?: boolean;
  index?: number;
  onClick?: () => void;
}

function ColorPeg({
  colorId,
  size = "md",
  active = false,
  index,
  onClick,
}: ColorPegProps) {
  const meta = colorId ? MASTERMIND_COLOR_BY_ID.get(colorId) : null;

  const sizeClass =
    size === "sm"
      ? "h-7 w-7 text-[10px] sm:h-8 sm:w-8 sm:text-[11px]"
      : size === "lg"
        ? "h-11 w-11 text-xs sm:h-12 sm:w-12 sm:text-sm"
        : "h-9 w-9 text-xs sm:h-10 sm:w-10";

  const interactive = Boolean(onClick);
  const Tag = interactive ? "button" : "div";

  return (
    <Tag
      type={interactive ? "button" : undefined}
      onClick={onClick}
      title={meta ? meta.label : index !== undefined ? `Slot ${index + 1}` : undefined}
      aria-label={
        meta
          ? `${meta.label}${index !== undefined ? ` (slot ${index + 1})` : ""}`
          : index !== undefined
            ? `Slot kosong ${index + 1}`
            : "Slot kosong"
      }
      style={
        meta
          ? {
              background: `radial-gradient(circle at 32% 28%, ${meta.highlightHex}, ${meta.hex} 58%, ${meta.borderHex} 100%)`,
              borderColor: meta.highlightHex,
              boxShadow: `0 2px 10px ${meta.hex}44`,
            }
          : undefined
      }
      className={`relative flex shrink-0 select-none items-center justify-center rounded-full border-2 font-mono-tabular font-bold transition-all ${sizeClass} ${
        meta
          ? meta.textDark
            ? "text-[#111210]"
            : "text-white"
          : "border-dashed border-white/20 bg-[#101311] text-[#6d746d]"
      } ${
        active
          ? "ring-2 ring-[#d4a24c] ring-offset-2 ring-offset-[#151916] scale-105"
          : ""
      } ${interactive ? "cursor-pointer hover:brightness-110 active:scale-95" : ""}`}
    >
      {meta ? meta.shortLabel : index !== undefined ? index + 1 : "?"}
    </Tag>
  );
}

interface PlayerStatusCardProps {
  player: PublicPlayer | undefined;
  isMe: boolean;
  isTurn: boolean;
  bestExact: number;
  guessCount: number;
}

function PlayerStatusCard({
  player,
  isMe,
  isTurn,
  bestExact,
  guessCount,
}: PlayerStatusCardProps) {
  const accent = getSeatAccent(player?.seat ?? 0);

  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
        isTurn
          ? "border-[#d4a24c]/70 bg-[#1c2119]"
          : "border-white/10 bg-[#151814]"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className={`h-3 w-3 shrink-0 rounded-full ${accent.dot}`} />
        <div className="min-w-0">
          <div className="flex items-center gap-1 truncate text-xs font-medium text-[#ebe5d8] sm:text-sm">
            <span className="truncate">{player?.name ?? "Pemain"}</span>
            {isMe && <span className="text-[11px] text-[#9c9689]">(kamu)</span>}
          </div>
          <span className="text-[10px] text-[#8d968d]">
            {isTurn ? "Giliran menebak" : `${guessCount} tebakan`}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-end shrink-0">
        <span className="font-mono-tabular text-base font-bold text-[#f3dfb8] sm:text-lg">
          {bestExact}/{MASTERMIND_CODE_LENGTH}
        </span>
        <span className="text-[10px] text-[#8d968d]">terbaik</span>
      </div>
    </div>
  );
}

export function MastermindBoard({
  view: rawView,
  room,
  playerId,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as MastermindView | null;

  const [draft, setDraft] = useState<(MastermindColorId | null)[]>(() =>
    Array.from({ length: MASTERMIND_CODE_LENGTH }, () => null)
  );
  const [activeSlot, setActiveSlot] = useState<number>(0);

  const prevGuessCountRef = useRef<number>(0);
  const prevPhaseRef = useRef<string | null>(null);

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

  const triedKeys = useMemo(() => {
    const set = new Set<string>();
    if (!view) return set;
    for (const entry of view.guesses) {
      set.add(entry.guess.join(","));
    }
    return set;
  }, [view]);

  // Reset composer when a new match starts
  useEffect(() => {
    if (!view) return;
    if (view.guesses.length === 0 && prevGuessCountRef.current > 0) {
      setDraft(Array.from({ length: MASTERMIND_CODE_LENGTH }, () => null));
      setActiveSlot(0);
    }
  }, [view]);

  // Sound effects on new guess or match end
  useEffect(() => {
    if (!view) return;

    if (view.phase === "MATCH_END" && prevPhaseRef.current === "PLAYING") {
      soundManager.play("win");
    } else if (view.guesses.length > prevGuessCountRef.current) {
      const latest = view.guesses[view.guesses.length - 1];
      if (latest) {
        if (latest.exactMatches === MASTERMIND_CODE_LENGTH) {
          soundManager.play("win");
        } else if (latest.exactMatches > 0) {
          soundManager.play("reveal");
        } else {
          soundManager.play("wrong");
        }
      }
    }

    prevGuessCountRef.current = view.guesses.length;
    prevPhaseRef.current = view.phase;
  }, [view]);

  const isPlaying = view?.phase === "PLAYING";
  const isMyTurn = Boolean(isPlaying && view?.currentTurnPlayerId === playerId);

  const isDraftComplete = draft.every((c) => c !== null);
  const draftKey = isDraftComplete ? draft.join(",") : "";
  const isDuplicateDraft = isDraftComplete && triedKeys.has(draftKey);
  const canSubmit = isMyTurn && isDraftComplete && !isDuplicateDraft;

  const handlePickColor = useCallback(
    (colorId: MastermindColorId) => {
      if (!isPlaying) return;
      soundManager.play("click");

      setDraft((prev) => {
        const next = [...prev];
        next[activeSlot] = colorId;

        // Advance to next empty slot, or next sequential slot
        let nextSlot = activeSlot;
        const emptyAfter = next.findIndex((c, idx) => idx > activeSlot && c === null);
        if (emptyAfter !== -1) {
          nextSlot = emptyAfter;
        } else {
          const firstEmpty = next.findIndex((c) => c === null);
          if (firstEmpty !== -1) {
            nextSlot = firstEmpty;
          } else {
            nextSlot = (activeSlot + 1) % MASTERMIND_CODE_LENGTH;
          }
        }
        setActiveSlot(nextSlot);
        return next;
      });
    },
    [activeSlot, isPlaying]
  );

  const handleBackspace = useCallback(() => {
    if (!isPlaying) return;
    soundManager.play("click");
    setDraft((prev) => {
      const next = [...prev];
      if (next[activeSlot] !== null) {
        next[activeSlot] = null;
        return next;
      }
      for (let i = activeSlot - 1; i >= 0; i--) {
        if (next[i] !== null) {
          next[i] = null;
          setActiveSlot(i);
          return next;
        }
      }
      return next;
    });
  }, [activeSlot, isPlaying]);

  const handleClear = useCallback(() => {
    if (!isPlaying) return;
    soundManager.play("click");
    setDraft(Array.from({ length: MASTERMIND_CODE_LENGTH }, () => null));
    setActiveSlot(0);
  }, [isPlaying]);

  const handleRandomize = useCallback(() => {
    if (!isPlaying) return;
    soundManager.play("click");
    const randomGuess: MastermindColorId[] = [];
    for (let i = 0; i < MASTERMIND_CODE_LENGTH; i++) {
      const idx = Math.floor(Math.random() * MASTERMIND_COLOR_IDS.length);
      randomGuess.push(MASTERMIND_COLOR_IDS[idx]!);
    }
    setDraft(randomGuess);
    setActiveSlot(0);
  }, [isPlaying]);

  const handleCopyGuess = useCallback(
    (guess: MastermindColorId[]) => {
      if (!isPlaying) return;
      soundManager.play("click");
      setDraft([...guess]);
      setActiveSlot(0);
    },
    [isPlaying]
  );

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return;
    const guess = draft as MastermindColorId[];
    onAction({ type: "SUBMIT_GUESS", guess });
    setDraft(Array.from({ length: MASTERMIND_CODE_LENGTH }, () => null));
    setActiveSlot(0);
  }, [canSubmit, draft, onAction]);

  // Desktop keyboard shortcuts (1-6 colors, Backspace, Enter)
  useEffect(() => {
    if (!isPlaying) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key >= "1" && e.key <= String(MASTERMIND_COLORS.length)) {
        const idx = Number(e.key) - 1;
        const color = MASTERMIND_COLORS[idx];
        if (color) {
          e.preventDefault();
          handlePickColor(color.id);
        }
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Enter" && canSubmit) {
        e.preventDefault();
        handleSubmit();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isPlaying, canSubmit, handlePickColor, handleBackspace, handleSubmit]);

  if (!view) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center text-sm text-[#9c9689]">
        Memuat papan Mastermind 5 Warna...
      </div>
    );
  }

  const winner = view.winnerId ? playerById.get(view.winnerId) : undefined;
  const myGuessCount = view.guesses.filter((g) => g.playerId === playerId).length;
  const oppGuessCount = opponent
    ? view.guesses.filter((g) => g.playerId === opponent.id).length
    : 0;
  const myBest = (me ? view.bestExactByPlayer[me.id] : 0) ?? 0;
  const oppBest = (opponent ? view.bestExactByPlayer[opponent.id] : 0) ?? 0;
  const reversedGuesses = [...view.guesses].reverse();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-4 sm:py-5">
      {/* Players Strip */}
      <div className="grid grid-cols-2 gap-2">
        <PlayerStatusCard
          player={me}
          isMe
          isTurn={isMyTurn}
          bestExact={myBest}
          guessCount={myGuessCount}
        />
        <PlayerStatusCard
          player={opponent}
          isMe={false}
          isTurn={isPlaying && !isMyTurn}
          bestExact={oppBest}
          guessCount={oppGuessCount}
        />
      </div>

      {/* Turn & Vault Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#151916] p-3.5 shadow-xl sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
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
                  ? "Kamu berhasil memecahkan kode!"
                  : `${winner?.name ?? "Lawan"} memenangkan duel!`
                : isMyTurn
                  ? "Giliranmu: susun & kirim 5 warna!"
                  : `Menunggu ${opponent?.name ?? "lawan"} menebak...`}
            </span>
          </div>

          <span className="font-mono-tabular shrink-0 rounded-md border border-white/10 bg-[#101311] px-2 py-0.5 text-[11px] text-[#9c9689]">
            Tebakan {view.guesses.length}/{view.maxTurns}
          </span>
        </div>

        {/* Secret Code Bar */}
        <div className="flex flex-col items-center gap-2 rounded-xl border border-[#d4a24c]/25 bg-[#111512] px-3 py-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#d4a24c]">
            {view.revealedCode ? (
              <>
                <LockOpen className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Kode Rahasia Terbuka</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>Kode Rahasia (5 Warna • Boleh Dobel)</span>
              </>
            )}
          </div>

          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {Array.from({ length: view.codeLength }).map((_, idx) => {
              const revealed = view.revealedCode?.[idx] ?? null;
              return revealed ? (
                <ColorPeg key={idx} colorId={revealed} size="md" />
              ) : (
                <div
                  key={idx}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d4a24c]/35 bg-[#191e1a] font-mono-tabular text-sm font-bold text-[#d4a24c]/75 sm:h-10 sm:w-10"
                >
                  ?
                </div>
              );
            })}
          </div>
        </div>

        {/* Composer (Active while playing) */}
        {isPlaying && (
          <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#121613] p-3 sm:p-3.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#9c9689]">
              <span>
                {isMyTurn
                  ? "Pilih 5 warna untuk dikirim:"
                  : "Siapkan tebakanmu sambil menunggu lawan:"}
              </span>
              <span className="hidden font-mono-tabular text-[10px] text-[#6d746d] sm:inline">
                Tombol 1–6 • Backspace • Enter
              </span>
            </div>

            {/* 5 Slots */}
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              {draft.map((colorId, idx) => (
                <ColorPeg
                  key={idx}
                  colorId={colorId}
                  size="lg"
                  index={idx}
                  active={activeSlot === idx}
                  onClick={() => {
                    soundManager.play("click");
                    setActiveSlot(idx);
                  }}
                />
              ))}
            </div>

            {/* 6 Color Palette */}
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 sm:gap-2">
              {MASTERMIND_COLORS.map((color, idx) => (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => handlePickColor(color.id)}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#1a1f1b] px-2 py-1.5 text-xs font-medium text-[#ebe5d8] transition-all hover:border-white/30 hover:bg-[#232924] active:scale-[0.97] cursor-pointer"
                >
                  <span
                    style={{
                      backgroundColor: color.hex,
                      boxShadow: `0 0 8px ${color.hex}55`,
                    }}
                    className="h-4 w-4 shrink-0 rounded-full border border-white/35"
                  />
                  <span className="truncate">{color.label}</span>
                  <span className="hidden font-mono-tabular text-[10px] text-[#6d746d] sm:inline">
                    {idx + 1}
                  </span>
                </button>
              ))}
            </div>

            {isDuplicateDraft && (
              <p className="text-center text-xs text-amber-300">
                Kombinasi 5 warna ini sudah pernah ditebak — ubah minimal 1 warna.
              </p>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleBackspace}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#191d19] px-3 py-2 text-xs text-[#cfc8ba] hover:bg-white/10 transition-colors cursor-pointer"
                  title="Hapus 1 slot"
                >
                  <Delete className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Mundur</span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#191d19] px-3 py-2 text-xs text-[#cfc8ba] hover:bg-white/10 transition-colors cursor-pointer"
                  title="Kosongkan semua slot"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </button>
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#191d19] px-3 py-2 text-xs text-[#cfc8ba] hover:bg-white/10 transition-colors cursor-pointer"
                  title="Isi acak 5 warna"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Acak</span>
                </button>
              </div>

              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleSubmit}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#d4a24c] px-4 py-2 text-xs font-semibold text-[#111210] transition-colors hover:bg-[#dfb263] disabled:cursor-not-allowed disabled:opacity-35 sm:flex-none sm:px-5 sm:text-sm cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                {isMyTurn ? "Kirim Tebakan" : "Tunggu Giliran"}
              </button>
            </div>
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
              <p className="text-xs text-[#a9b5ab]">
                {view.winReason === "CRACKED"
                  ? `Kode 5 warna terpecahkan pada tebakan ke-${view.guesses.length}!`
                  : `Batas ${view.maxTurns} tebakan tercapai — pemenang ditentukan dari tebakan tepat terbanyak (${myBest} vs ${oppBest}).`}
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

      {/* Shared Guess History */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-[#151916] p-3.5 shadow-xl sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#ebe5d8]">
            Riwayat Tebakan Bersama
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#9c9689]">
            <Sparkles className="h-3 w-3 text-emerald-400" />
            Angka = jumlah warna benar & tepat posisi
          </span>
        </div>

        {reversedGuesses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#111412] px-4 py-6 text-center text-xs text-[#8d968d]">
            Belum ada tebakan. Kirim 5 warna pertamamu untuk mendapatkan petunjuk!
          </div>
        ) : (
          <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-0.5">
            {reversedGuesses.map((entry, idx) => {
              const guesser = playerById.get(entry.playerId);
              const accent = getSeatAccent(guesser?.seat ?? 0);
              const isLatest = idx === 0;
              const isCracked = entry.exactMatches === MASTERMIND_CODE_LENGTH;

              return (
                <div
                  key={entry.turnNumber}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                    isCracked
                      ? "border-emerald-400/60 bg-emerald-950/30"
                      : isLatest
                        ? "border-[#d4a24c]/45 bg-[#1b201b]"
                        : "border-white/8 bg-[#121512]"
                  }`}
                >
                  {/* Turn + Player */}
                  <div className="flex min-w-[92px] items-center gap-2">
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#8d968d]">
                      #{entry.turnNumber}
                    </span>
                    <span
                      className={`inline-flex max-w-[96px] items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${accent.pill}`}
                    >
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${accent.dot}`} />
                      <span className="truncate">{guesser?.name ?? "Pemain"}</span>
                    </span>
                  </div>

                  {/* 5 Guessed Colors */}
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {entry.guess.map((colorId, slotIdx) => (
                      <ColorPeg key={slotIdx} colorId={colorId} size="sm" />
                    ))}
                  </div>

                  {/* Exact Match Output + Copy */}
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 ${
                        isCracked
                          ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                          : entry.exactMatches > 0
                            ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                            : "border-white/10 bg-[#171a17] text-[#8d968d]"
                      }`}
                    >
                      <span className="font-mono-tabular text-xs font-bold sm:text-sm">
                        {entry.exactMatches}/{MASTERMIND_CODE_LENGTH}
                      </span>
                      <div
                        className="flex items-center gap-1"
                        aria-label={`${entry.exactMatches} tepat posisi`}
                      >
                        {Array.from({ length: MASTERMIND_CODE_LENGTH }).map(
                          (_, pipIdx) => (
                            <span
                              key={pipIdx}
                              className={`h-2 w-2 rounded-full ${
                                pipIdx < entry.exactMatches
                                  ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]"
                                  : "bg-white/12"
                              }`}
                            />
                          )
                        )}
                      </div>
                    </div>

                    {isPlaying && (
                      <button
                        type="button"
                        onClick={() => handleCopyGuess(entry.guess)}
                        title="Salin ke tebakan"
                        aria-label={`Salin tebakan #${entry.turnNumber}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#181c18] text-[#9c9689] hover:border-white/25 hover:text-[#ebe5d8] transition-colors cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

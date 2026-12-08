import { useEffect } from "react";
import { m } from "framer-motion";
import {
  AlertTriangle,
  Bell,
  Coins,
  DoorOpen,
  Eye,
  Flame,
  Gem,
  Lock,
  ShieldAlert,
  Skull,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import {
  BRANKAS_TRAPS,
  BRANKAS_TRAP_TYPES,
  type BrankasCard,
  type BrankasTerkutukView,
  type BrankasTrapType,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";

function TrapIcon({
  trapType,
  className = "h-4 w-4",
}: {
  trapType: BrankasTrapType;
  className?: string;
}) {
  switch (trapType) {
    case "laser":
      return <Zap className={className} />;
    case "gas":
      return <Skull className={className} />;
    case "alarm":
      return <Bell className={className} />;
    case "guard":
      return <ShieldAlert className={className} />;
  }
}

function describeCard(
  card: BrankasCard,
  activeTraps: readonly BrankasTrapType[]
): { title: string; subtitle: string; isFatalTrap: boolean } {
  if (card.kind === "GOLD") {
    return {
      title: `Emas +${card.value}`,
      subtitle: "Harta karun — dibagi rata untuk yang masih di dalam",
      isFatalTrap: false,
    };
  }
  if (card.kind === "ARTIFACT") {
    return {
      title: `${card.name} (+${card.value})`,
      subtitle: "Artefak langka — hanya milik yang kabur sendirian!",
      isFatalTrap: false,
    };
  }
  const meta = BRANKAS_TRAPS[card.trapType];
  const isFatal = activeTraps.includes(card.trapType);
  return {
    title: meta.label,
    subtitle: isFatal
      ? "BAHAYA! Jebakan ke-2 — meledak jika ada yang lanjut!"
      : "Jebakan ke-1 (Peringatan) — masih aman di langkah ini",
    isFatalTrap: isFatal,
  };
}

export function BrankasTerkutukBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as BrankasTerkutukView | null;

  useEffect(() => {
    if (!lastEvents.length) return;
    for (const ev of lastEvents) {
      if (ev.type === "DECK_PEEKED" || ev.type === "DECISION_LOCKED") {
        soundManager.play("click");
      } else if (ev.type === "CARD_REVEALED") {
        if (ev.payload?.kind === "TRAP_WARNING") {
          soundManager.play("wrong");
        } else {
          soundManager.play("card");
        }
      } else if (ev.type === "PLAYER_ESCAPED" || ev.type === "BOTH_ESCAPED") {
        soundManager.play("reveal");
      } else if (ev.type === "TRAP_TRIGGERED") {
        soundManager.play("wrong");
      } else if (ev.type === "MATCH_WON") {
        if (ev.payload?.winnerId === playerId) {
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

  if (!view) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-[#9c9689]">
        Memuat ruang Brankas Terkutuk...
      </div>
    );
  }

  const myId = playerId ?? "";
  const oppId = opponent?.id ?? "";
  const myBanked = view.bankedGold[myId] ?? 0;
  const oppBanked = view.bankedGold[oppId] ?? 0;
  const myBag = view.bagGold[myId] ?? 0;
  const oppBag = view.bagGold[oppId] ?? 0;
  const myStatus = view.playerStatus[myId] ?? "INSIDE";
  const oppStatus = view.playerStatus[oppId] ?? "INSIDE";
  const myPeekAvail = Boolean(view.peekAvailable[myId]);
  const oppPeekedThisStep = Boolean(oppId && view.peekedThisStepBy.includes(oppId));

  const floorArtifactSum = view.floorArtifacts.reduce((a, b) => a + b.value, 0);
  const totalFloorBonus = view.floorGold + floorArtifactSum;
  const latestCard = view.revealedCards[view.revealedCards.length - 1] ?? null;

  const winner = room.players.find((p) => p.id === view.winnerId) ?? null;
  const bothReady =
    room.players.length === 2 && room.players.every((p) => p.ready);

  const canChooseNow =
    view.phase === "PLAYING" && myStatus === "INSIDE" && view.myDecision === null;
  const canPeekNow = canChooseNow && myPeekAvail && view.deckRemaining > 0;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-5">
      {/* Top Vault HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#171815]/95 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <span
            className={`rounded-md border px-2 py-1 text-[10px] font-semibold uppercase tracking-wider sm:px-2.5 sm:text-[11px] ${
              view.isSuddenDeath
                ? "border-[#d9483b]/60 bg-[#d9483b]/20 text-[#fca5a5]"
                : "border-[#d4a24c]/35 bg-[#221f14] text-[#d4a24c]"
            }`}
          >
            {view.isSuddenDeath
              ? `Sudden Death • Brankas #${view.roundNumber}`
              : `Brankas ${view.roundNumber}/${view.totalRounds}`}
          </span>
          {view.phase === "PLAYING" && (
            <span className="hidden text-xs text-[#9c9689] sm:inline">
              Sisa dek:{" "}
              <strong className="font-mono-tabular text-[#ebe5d8]">
                {view.deckRemaining} kartu
              </strong>
            </span>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-2.5 text-xs sm:gap-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="max-w-[75px] truncate font-medium text-[#ebe5d8] sm:max-w-[130px]">
              {me?.name ?? "Kamu"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#d4a24c]/40 bg-[#221e13] px-2 py-0.5 font-mono-tabular font-bold text-[#f3dfb8]">
              <Coins className="h-3 w-3 text-[#d4a24c]" />
              {myBanked}
            </span>
          </div>

          <span className="shrink-0 text-[#5e5c54]">vs</span>

          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono-tabular font-bold text-[#ebe5d8]">
              <Coins className="h-3 w-3 text-[#d4a24c]" />
              {oppBanked}
            </span>
            <span className="max-w-[75px] truncate font-medium text-[#cfc8ba] sm:max-w-[130px]">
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
            {/* Active Traps Status Strip */}
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
              {BRANKAS_TRAP_TYPES.map((trapType) => {
                const meta = BRANKAS_TRAPS[trapType];
                const isActive = view.activeTraps.includes(trapType);
                return (
                  <div
                    key={trapType}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold transition-all sm:text-xs ${
                      isActive
                        ? "border-red-500/60 bg-red-500/18 text-red-200 shadow-[0_0_12px_rgba(239,68,68,0.22)]"
                        : "border-white/10 bg-[#121915]/80 text-[#7d877e]"
                    }`}
                  >
                    <TrapIcon
                      trapType={trapType}
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? "text-red-400 animate-pulse" : "opacity-50"
                      }`}
                    />
                    <span className="truncate">{meta.shortLabel}</span>
                    {isActive && (
                      <span className="font-mono-tabular text-[10px] font-bold text-amber-300">
                        1/2
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Latest Revealed Card + Floor Loot */}
            <div className="grid gap-3 md:grid-cols-[1.3fr_1fr]">
              {/* Revealed Card Showcase */}
              <m.div
                key={latestCard?.id ?? view.stepNumber}
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2 }}
                className={`flex flex-col justify-between rounded-2xl border p-4 sm:p-5 ${
                  latestCard?.kind === "TRAP"
                    ? "border-amber-400/45 bg-[#211812]/95"
                    : latestCard?.kind === "ARTIFACT"
                      ? "border-cyan-400/45 bg-[#112026]/95"
                      : "border-[#d4a24c]/45 bg-[#1b1912]/95"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border ${
                        latestCard?.kind === "TRAP"
                          ? "border-red-400/50 bg-red-500/15 text-red-300"
                          : latestCard?.kind === "ARTIFACT"
                            ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-300"
                            : "border-[#d4a24c]/55 bg-[#d4a24c]/15 text-[#f3dfb8]"
                      }`}
                    >
                      {latestCard?.kind === "GOLD" && (
                        <span className="font-display text-2xl font-black">
                          +{latestCard.value}
                        </span>
                      )}
                      {latestCard?.kind === "ARTIFACT" && (
                        <Gem className="h-7 w-7" />
                      )}
                      {latestCard?.kind === "TRAP" && (
                        <TrapIcon
                          trapType={latestCard.trapType}
                          className="h-7 w-7"
                        />
                      )}
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9c9689]">
                        Langkah #{view.stepNumber} • Kartu Terbuka
                      </p>
                      <h2 className="font-display mt-0.5 text-xl font-bold text-[#ebe5d8] sm:text-2xl">
                        {latestCard?.kind === "GOLD"
                          ? `Emas ${latestCard.value} Keping`
                          : latestCard?.kind === "ARTIFACT"
                            ? `${latestCard.name} (+${latestCard.value})`
                            : latestCard
                              ? BRANKAS_TRAPS[latestCard.trapType].label
                              : "-"}
                      </h2>
                    </div>
                  </div>
                </div>

                {view.recentLog && (
                  <p className="mt-3 border-t border-white/10 pt-2.5 text-xs leading-relaxed text-[#cfc8ba]">
                    {view.recentLog.text}
                  </p>
                )}
              </m.div>

              {/* Floor Loot Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-white/12 bg-[#121915]/90 p-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#d4a24c]">
                    Harta di Lantai Brankas
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4a24c]/30 bg-[#1d1a12] px-2.5 py-1.5 font-mono-tabular text-xs font-bold text-[#f3dfb8]">
                      <Coins className="h-3.5 w-3.5 text-[#d4a24c]" />
                      {view.floorGold} Emas Sisa
                    </span>
                    {view.floorArtifacts.map((art) => (
                      <span
                        key={art.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/12 px-2.5 py-1.5 text-xs font-bold text-cyan-200"
                      >
                        <Gem className="h-3.5 w-3.5" />
                        {art.name} (+{art.value})
                      </span>
                    ))}
                  </div>
                </div>

                <p className="mt-3 text-[11px] leading-relaxed text-[#9c9689]">
                  {totalFloorBonus > 0 ? (
                    <>
                      Kabur <strong className="text-[#ebe5d8]">sendirian</strong>{" "}
                      untuk menyapu{" "}
                      <strong className="text-[#d4a24c]">
                        +{totalFloorBonus} emas
                      </strong>
                      ! Jika kabur bersamaan, artefak hangus.
                    </>
                  ) : (
                    "Belum ada harta sisa di lantai brankas saat ini."
                  )}
                </p>
              </div>
            </div>

            {/* Opponent Peek Bluff Alert */}
            {oppPeekedThisStep && (
              <m.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2 rounded-xl border border-purple-400/45 bg-purple-500/15 px-3.5 py-2.5 text-xs font-semibold text-purple-200"
              >
                <Eye className="h-4 w-4 shrink-0 text-purple-300" />
                <span>
                  {opponent?.name ?? "Lawan"} baru saja memakai skill{" "}
                  <strong>Intip Dek</strong>! Hati-hati dengan gertakannya...
                </span>
              </m.div>
            )}

            {/* Private Peek Reveal (ONLY visible to me) */}
            {view.myPeekedCard && (() => {
              const info = describeCard(view.myPeekedCard, view.activeTraps);
              return (
                <m.div
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`rounded-xl border p-3.5 ${
                    info.isFatalTrap
                      ? "border-red-500/60 bg-red-950/50 text-red-100"
                      : "border-purple-400/50 bg-[#1f162b] text-purple-100"
                  }`}
                >
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
                    <Eye className="h-3.5 w-3.5" />
                    Intipan Rahasia (Hanya Kamu yang Lihat)
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    Kartu berikutnya: {info.title}
                  </p>
                  <p className="mt-0.5 text-xs opacity-85">{info.subtitle}</p>
                </m.div>
              );
            })()}

            {/* Player Bags & Status */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {[
                {
                  id: myId,
                  name: me?.name ?? "Kamu",
                  bag: myBag,
                  banked: myBanked,
                  status: myStatus,
                  isMe: true,
                  locked: view.myDecision !== null,
                  peekAvail: myPeekAvail,
                },
                {
                  id: oppId,
                  name: opponent?.name ?? "Lawan",
                  bag: oppBag,
                  banked: oppBanked,
                  status: oppStatus,
                  isMe: false,
                  locked: view.opponentDecisionLocked,
                  peekAvail: Boolean(view.peekAvailable[oppId]),
                },
              ].map((p) => (
                <div
                  key={p.id || p.name}
                  className={`rounded-xl border p-3.5 ${
                    p.status === "ESCAPED"
                      ? "border-emerald-400/35 bg-[#122119]/90"
                      : p.isMe
                        ? "border-[#d4a24c]/35 bg-[#171914]/95"
                        : "border-white/12 bg-[#121915]/90"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="truncate text-xs font-bold text-[#ebe5d8] sm:text-sm">
                      {p.name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        p.status === "ESCAPED"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/15 text-amber-200"
                      }`}
                    >
                      {p.status === "ESCAPED" ? "✓ Sudah Kabur" : "Di Dalam"}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between">
                    <div>
                      <span className="block text-[10px] text-[#9c9689]">
                        Kantong (Berisiko)
                      </span>
                      <span className="font-mono-tabular text-xl font-black text-[#f3dfb8]">
                        +{p.bag}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] text-[#9c9689]">
                        Brankas Aman
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-emerald-300">
                        {p.banked} 🪙
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-white/8 pt-2 text-[10px] text-[#9c9689]">
                    <span>
                      {p.status === "INSIDE"
                        ? p.locked
                          ? "✓ Keputusan terkunci"
                          : "Sedang memilih..."
                        : "Menonton ronde"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {p.peekAvail ? "Intip siap" : "Intip habis"}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Action Decision Panel */}
            <div className="rounded-xl border border-white/12 bg-[#141714]/95 p-4">
              {canChooseNow ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#ebe5d8]">
                      Ambil keputusan rahasiamu untuk langkah berikutnya:
                    </p>
                    <button
                      type="button"
                      disabled={!canPeekNow}
                      onClick={() => onAction({ type: "PEEK_DECK" })}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-purple-400/45 bg-purple-500/15 px-3 py-1 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 disabled:cursor-not-allowed disabled:opacity-35 transition-colors cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {myPeekAvail ? "Intip Dek (1×)" : "Intip Sudah Dipakai"}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onAction({ type: "CHOOSE", decision: "CONTINUE" })
                      }
                      className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-[#d4a24c] px-4 py-2.5 text-[#111210] hover:bg-[#e1b35f] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 text-sm font-extrabold">
                        <Flame className="h-4 w-4" />
                        LANJUT
                      </span>
                      <span className="text-[10px] font-semibold opacity-80">
                        Buka kartu berikutnya
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onAction({ type: "CHOOSE", decision: "FLEE" })
                      }
                      className="flex min-h-[54px] flex-col items-center justify-center rounded-xl border border-emerald-400/50 bg-emerald-500/18 px-4 py-2.5 text-emerald-200 hover:bg-emerald-500/28 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 text-sm font-extrabold">
                        <DoorOpen className="h-4 w-4" />
                        KABUR (+{myBag}
                        {totalFloorBonus > 0 ? `~${myBag + totalFloorBonus}` : ""})
                      </span>
                      <span className="text-[10px] opacity-85">
                        Amankan emas ke brankas
                      </span>
                    </button>
                  </div>
                </div>
              ) : myStatus === "INSIDE" && view.myDecision !== null ? (
                <div className="flex items-center justify-center gap-2 py-2 text-xs text-[#f3dfb8]">
                  <Lock className="h-4 w-4 text-[#d4a24c]" />
                  <span>
                    Pilihanmu (
                    <strong>
                      {view.myDecision === "CONTINUE" ? "LANJUT" : "KABUR"}
                    </strong>
                    ) terkunci — menunggu {opponent?.name ?? "lawan"}...
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 py-2 text-xs text-emerald-300">
                  <DoorOpen className="h-4 w-4" />
                  <span>
                    Kamu sudah kabur aman! Menonton {opponent?.name ?? "lawan"}{" "}
                    berjudi sendirian di dalam brankas...
                  </span>
                </div>
              )}
            </div>

            {/* Revealed Cards Trail */}
            <div className="rounded-xl border border-white/10 bg-[#121915]/80 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9c9689]">
                Jejak Kartu Brankas Ini ({view.revealedCards.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {view.revealedCards.map((card) => (
                  <span
                    key={card.id}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tabular text-[11px] font-semibold ${
                      card.kind === "GOLD"
                        ? "border-[#d4a24c]/30 bg-[#1e1b13] text-[#f3dfb8]"
                        : card.kind === "ARTIFACT"
                          ? "border-cyan-400/35 bg-cyan-500/12 text-cyan-200"
                          : "border-red-400/40 bg-red-500/15 text-red-200"
                    }`}
                  >
                    {card.kind === "GOLD" && `🪙 ${card.value}`}
                    {card.kind === "ARTIFACT" && `💎 +${card.value}`}
                    {card.kind === "TRAP" && (
                      <>
                        <TrapIcon trapType={card.trapType} className="h-3 w-3" />
                        {BRANKAS_TRAPS[card.trapType].shortLabel}
                      </>
                    )}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PHASE 2: ROUND_END */}
        {view.phase === "ROUND_END" && view.lastRoundSummary && (
          <div className="mx-auto my-3 w-full max-w-2xl space-y-5 text-center">
            <div>
              <p className="flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider text-[#d4a24c]">
                {view.lastRoundSummary.endedBy === "TRAPPED" ? (
                  <AlertTriangle className="h-4 w-4 text-red-400" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Brankas #{view.lastRoundSummary.roundNumber} Selesai
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#f3dfb8] sm:text-3xl">
                {view.lastRoundSummary.endedBy === "TRAPPED" &&
                view.lastRoundSummary.triggeredTrapType
                  ? `BOOM! ${BRANKAS_TRAPS[view.lastRoundSummary.triggeredTrapType].label} Meledak!`
                  : view.lastRoundSummary.endedBy === "DECK_EMPTY"
                    ? "Brankas Dikuras Habis!"
                    : "Semua Pencuri Berhasil Kabur!"}
              </h2>
              {view.lastRoundSummary.artifactsLostOnCollision > 0 && (
                <p className="mt-1 text-xs text-cyan-300">
                  {view.lastRoundSummary.artifactsLostOnCollision} artefak jatuh
                  &amp; hangus karena keduanya kabur bersamaan.
                </p>
              )}
              {view.lastRoundSummary.nextIsSuddenDeath && (
                <p className="mt-1.5 text-xs font-semibold text-[#fca5a5]">
                  Total emas masih seri! Lanjut ke Brankas Sudden Death!
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[me, opponent].map((p) => {
                if (!p) return null;
                const earned =
                  view.lastRoundSummary?.goldEarnedThisRound[p.id] ?? 0;
                const status =
                  view.lastRoundSummary?.playerStatus[p.id] ?? "ESCAPED";
                const total = view.bankedGold[p.id] ?? 0;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-4 ${
                      status === "TRAPPED"
                        ? "border-red-500/40 bg-red-950/30"
                        : "border-white/12 bg-[#121915]/90"
                    }`}
                  >
                    <p className="text-xs font-bold text-[#ebe5d8]">{p.name}</p>
                    <p
                      className={`mt-1 text-[11px] font-semibold ${
                        status === "TRAPPED"
                          ? "text-red-300"
                          : "text-emerald-300"
                      }`}
                    >
                      {status === "TRAPPED"
                        ? "💥 Tertangkap (0 emas)"
                        : `✓ Kabur (+${earned} emas)`}
                    </p>
                    <p className="font-mono-tabular mt-2 text-xl font-black text-[#d4a24c]">
                      {total} 🪙
                    </p>
                    <p className="text-[10px] text-[#9c9689]">Total Emas Aman</p>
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
                    : view.lastRoundSummary.nextIsSuddenDeath
                      ? `Masuk Brankas Sudden Death (${readyCount}/2)`
                      : `Buka Brankas Berikutnya (${readyCount}/2)`}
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
                Perampokan Selesai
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

            <div className="grid grid-cols-2 gap-3">
              {[me, opponent].map((p) => {
                if (!p) return null;
                const isWinner = winner?.id === p.id;
                const total = view.bankedGold[p.id] ?? 0;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-4 ${
                      isWinner
                        ? "border-[#d4a24c]/60 bg-[#221d12]"
                        : "border-white/12 bg-[#121915]/90"
                    }`}
                  >
                    <p className="text-xs font-bold text-[#ebe5d8]">{p.name}</p>
                    <p className="font-mono-tabular mt-1.5 text-3xl font-black text-[#d4a24c]">
                      {total} 🪙
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#9c9689]">
                      {isWinner ? "Pencuri Terbaik" : "Total Emas Aman"}
                    </p>
                  </div>
                );
              })}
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

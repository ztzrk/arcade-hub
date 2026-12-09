import {
  formatJalurDuration,
  type JalurGridSize,
} from "@arcade-hub/shared";

export interface JalurShareParams {
  size: JalurGridSize;
  elapsedMs: number;
  hintsUsed: number;
  dailyKey: string | null;
  streak: number;
  completedAt: Date;
}

export function buildJalurVerificationCode(params: JalurShareParams): string {
  const payload = [
    params.dailyKey ?? "FREE",
    `${params.size}x${params.size}`,
    Math.floor(params.elapsedMs / 1000),
    params.hintsUsed,
    params.streak,
  ].join("|");
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(0, 6);
  return `JA-${code}`;
}

export function buildJalurWhatsAppShareText(
  params: JalurShareParams,
  verificationCode: string
): string {
  const modeLine = params.dailyKey
    ? `Jalur Angka • Daily ${params.dailyKey}`
    : `Jalur Angka • Free Play ${params.size}×${params.size}`;
  const timeStr = formatJalurDuration(params.elapsedMs);
  const hintStr =
    params.hintsUsed === 0 ? "Tanpa Hint ✨" : `${params.hintsUsed}× Hint`;
  const streakLine =
    params.dailyKey && params.streak > 0
      ? `🔥 Daily Streak: ${params.streak} hari`
      : null;

  const visualBar =
    params.hintsUsed === 0 ? "🟩🟩🟩🟩🟩🟩" : "🟩🟩🟩🟨🟩🟩";

  return [
    `🧭 *${modeLine}*`,
    `⏱️ Waktu: *${timeStr}* • ${hintStr}`,
    `📐 Papan: ${params.size}×${params.size} penuh terhubung!`,
    visualBar,
    streakLine,
    `Verifikasi: \`${verificationCode}\``,
  ]
    .filter(Boolean)
    .join("\n");
}

export function downloadJalurResultCard(
  params: JalurShareParams,
  verificationCode: string
): void {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Dark editorial background
  ctx.fillStyle = "#121411";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle border frame
  ctx.strokeStyle = "rgba(212, 162, 76, 0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Header
  ctx.fillStyle = "#d4a24c";
  ctx.font = "bold 20px monospace";
  ctx.fillText(
    params.dailyKey
      ? `JALUR ANGKA • DAILY ${params.dailyKey}`
      : `JALUR ANGKA • FREE PLAY ${params.size}x${params.size}`,
    56,
    84
  );

  ctx.fillStyle = "#ebe5d8";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("Jalur Terhubung Sempurna!", 56, 146);

  // Stats boxes
  const boxes = [
    { label: "WAKTU", value: formatJalurDuration(params.elapsedMs), color: "#d4a24c" },
    {
      label: "HINT",
      value: params.hintsUsed === 0 ? "0 (Murni)" : `${params.hintsUsed}x`,
      color: params.hintsUsed === 0 ? "#34d399" : "#f59e0b",
    },
    { label: "PAPAN", value: `${params.size}×${params.size}`, color: "#ebe5d8" },
    {
      label: "DAILY STREAK",
      value: `${params.streak} Hari`,
      color: "#f97316",
    },
  ];

  boxes.forEach((box, i) => {
    const x = 56 + i * 202;
    const y = 210;
    ctx.fillStyle = "#1a1d18";
    ctx.fillRect(x, y, 184, 128);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, 184, 128);

    ctx.fillStyle = "#9c9689";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(box.label, x + 20, y + 38);

    ctx.fillStyle = box.color;
    ctx.font = "bold 32px monospace";
    ctx.fillText(box.value, x + 20, y + 92);
  });

  // Footer
  ctx.fillStyle = "#9c9689";
  ctx.font = "16px monospace";
  ctx.fillText(
    `Arcade Hub • Kode Verifikasi: ${verificationCode}`,
    56,
    476
  );

  const link = document.createElement("a");
  link.download = `jalur-angka-${params.dailyKey ?? params.size}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

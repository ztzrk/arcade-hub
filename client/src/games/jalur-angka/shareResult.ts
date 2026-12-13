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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fillFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  makeFont: (sizePx: number) => string,
  startSizePx: number,
  minSizePx: number
): void {
  let size = startSizePx;
  ctx.font = makeFont(size);
  while (size > minSizePx && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = makeFont(size);
  }
  ctx.fillText(text, x, y, maxWidth);
}

function formatJalurTimestamp(date: Date): string {
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function downloadJalurResultCard(
  params: JalurShareParams,
  verificationCode: string
): void {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Dark editorial background
  ctx.fillStyle = "#111210";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top accent bar
  ctx.fillStyle = "#34d399";
  ctx.fillRect(0, 0, canvas.width, 10);

  // Subtle border frame
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);

  // Header
  ctx.fillStyle = params.dailyKey ? "#34d399" : "#d4a24c";
  ctx.font = "600 18px 'DM Sans', system-ui, sans-serif";
  ctx.fillText(
    params.dailyKey
      ? `JALUR ANGKA • DAILY CHALLENGE (${params.dailyKey})`
      : `JALUR ANGKA • FREE PLAY ${params.size}×${params.size}`,
    64,
    84,
    640
  );

  ctx.fillStyle = "#ebe5d8";
  fillFittedText(
    ctx,
    params.hintsUsed === 0
      ? "Jalur Terhubung Tanpa Hint!"
      : "Jalur Terhubung Sempurna!",
    64,
    138,
    640,
    (sz) => `700 ${sz}px 'Fraunces', Georgia, serif`,
    40,
    26
  );

  ctx.fillStyle = params.hintsUsed === 0 ? "#34d399" : "#d4a24c";
  ctx.font = "600 19px 'DM Sans', system-ui, sans-serif";
  ctx.fillText(
    `Papan ${params.size}×${params.size} • ${
      params.hintsUsed === 0 ? "Murni Tanpa Hint" : `${params.hintsUsed}× Hint`
    }`,
    64,
    174,
    640
  );

  // Verified stamp
  ctx.save();
  ctx.translate(816, 124);
  ctx.rotate(-0.08);
  ctx.strokeStyle = "#34d399";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -84, -30, 168, 60, 8);
  ctx.stroke();
  ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
  ctx.fill();
  ctx.fillStyle = "#34d399";
  ctx.font = "700 20px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText("✓ VERIFIED", 0, 7);
  ctx.restore();
  ctx.textAlign = "left";

  // Accent divider
  ctx.fillStyle = "#34d399";
  ctx.fillRect(64, 204, canvas.width - 128, 3);

  // 4 Stats boxes
  const boxY = 236;
  const gap = 16;
  const boxW = (canvas.width - 128 - gap * 3) / 4;
  const boxH = 126;
  const boxes = [
    {
      label: "WAKTU",
      value: formatJalurDuration(params.elapsedMs),
      color: "#d4a24c",
    },
    {
      label: "HINT",
      value: params.hintsUsed === 0 ? "0 (Murni)" : `${params.hintsUsed}x`,
      color: params.hintsUsed === 0 ? "#34d399" : "#f59e0b",
    },
    { label: "PAPAN", value: `${params.size}×${params.size}`, color: "#ebe5d8" },
    {
      label: params.dailyKey ? "DAILY STREAK" : "MODE",
      value: params.dailyKey ? `${params.streak} Hari` : "Free Play",
      color: "#f97316",
    },
  ];

  boxes.forEach((box, i) => {
    const x = 64 + i * (boxW + gap);
    ctx.fillStyle = "#181915";
    drawRoundedRect(ctx, x, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#9c9689";
    ctx.font = "600 13px 'DM Sans', system-ui, sans-serif";
    ctx.fillText(box.label, x + 18, boxY + 34, boxW - 36);

    ctx.fillStyle = box.color;
    fillFittedText(
      ctx,
      box.value,
      x + 18,
      boxY + 88,
      boxW - 36,
      (sz) => `700 ${sz}px 'JetBrains Mono', monospace`,
      30,
      16
    );
  });

  // Footer
  const footerY = canvas.height - 62;
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, footerY - 32);
  ctx.lineTo(canvas.width - 64, footerY - 32);
  ctx.stroke();

  ctx.fillStyle = "#9c9689";
  ctx.font = "500 16px 'JetBrains Mono', monospace";
  ctx.fillText(`VERIFIED CODE: ${verificationCode}`, 64, footerY);

  ctx.textAlign = "right";
  ctx.fillText(formatJalurTimestamp(params.completedAt), canvas.width - 64, footerY);
  ctx.textAlign = "left";

  const link = document.createElement("a");
  link.download = `jalur-angka-${params.dailyKey ?? params.size}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

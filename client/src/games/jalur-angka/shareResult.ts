import {
  formatJalurDuration,
  type JalurGridSize,
} from "@arcade-hub/shared";

export interface JalurBoardSnapshot {
  solvedPath: number[];
  walls: string[];
  checkpoints: Record<number, number>;
}

export interface JalurShareParams {
  size: JalurGridSize;
  elapsedMs: number;
  hintsUsed: number;
  dailyKey: string | null;
  streak: number;
  completedAt: Date;
  board?: JalurBoardSnapshot;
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

function drawSolvedBoardSnapshot(
  ctx: CanvasRenderingContext2D,
  size: JalurGridSize,
  board: JalurBoardSnapshot,
  panelX: number,
  panelY: number,
  panelW: number,
  panelH: number
): void {
  ctx.fillStyle = "#181915";
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#9c9689";
  ctx.font = "600 11px 'DM Sans', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`JALUR SELESAI (${size}×${size})`, panelX + panelW / 2, panelY + 21);
  ctx.textAlign = "left";

  const frameSize = Math.min(panelW - 28, panelH - 38);
  const frameX = panelX + (panelW - frameSize) / 2;
  const frameY = panelY + 30;

  ctx.fillStyle = "#141714";
  drawRoundedRect(ctx, frameX, frameY, frameSize, frameSize, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  const innerPad = 6;
  const gridX = frameX + innerPad;
  const gridY = frameY + innerPad;
  const gridSize = frameSize - innerPad * 2;
  const cell = gridSize / size;

  // Grid cells
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cx = gridX + c * cell + 1;
      const cy = gridY + r * cell + 1;
      const cw = cell - 2;
      ctx.fillStyle = "#1a241d";
      drawRoundedRect(ctx, cx, cy, cw, cw, Math.max(2, cell * 0.08));
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Solved path polyline
  if (board.solvedPath.length > 0) {
    const grad = ctx.createLinearGradient(
      gridX,
      gridY,
      gridX + gridSize,
      gridY + gridSize
    );
    grad.addColorStop(0, "#d4a24c");
    grad.addColorStop(1, "#34d399");

    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(4, cell * 0.3);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    board.solvedPath.forEach((idx, i) => {
      const r = Math.floor(idx / size);
      const c = idx % size;
      const px = gridX + c * cell + cell / 2;
      const py = gridY + r * cell + cell / 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Walls
  ctx.save();
  ctx.strokeStyle = "#f3dfb8";
  ctx.lineWidth = Math.max(2, cell * 0.1);
  ctx.lineCap = "round";
  for (const key of board.walls) {
    const [aStr, bStr] = key.split("-");
    const a = Number(aStr);
    const b = Number(bStr);
    const ra = Math.floor(a / size);
    const ca = a % size;
    const rb = Math.floor(b / size);
    const cb = b % size;
    ctx.beginPath();
    if (ra === rb) {
      const wx = gridX + Math.max(ca, cb) * cell;
      ctx.moveTo(wx, gridY + ra * cell + cell * 0.08);
      ctx.lineTo(wx, gridY + (ra + 1) * cell - cell * 0.08);
    } else {
      const wy = gridY + Math.max(ra, rb) * cell;
      ctx.moveTo(gridX + ca * cell + cell * 0.08, wy);
      ctx.lineTo(gridX + (ca + 1) * cell - cell * 0.08, wy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Checkpoints
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontSize = Math.max(8, Math.round(cell * 0.28));
  ctx.font = `700 ${fontSize}px 'JetBrains Mono', monospace`;
  for (const [idxStr, num] of Object.entries(board.checkpoints)) {
    const idx = Number(idxStr);
    const r = Math.floor(idx / size);
    const c = idx % size;
    const cx = gridX + c * cell + cell / 2;
    const cy = gridY + r * cell + cell / 2;
    const rad = cell * 0.26;

    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = "#10291e";
    ctx.fill();
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = Math.max(1.4, cell * 0.05);
    ctx.stroke();

    ctx.fillStyle = "#ebe5d8";
    ctx.fillText(String(num), cx, cy + 0.5);
  }
  ctx.restore();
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

  if (params.board) {
    // 2x2 Stats grid on the left + solved board visual on the right
    const gridLeft = 64;
    const gridTop = 224;
    const gapX = 16;
    const gapY = 14;
    const boxW = 288;
    const boxH = 98;

    boxes.forEach((box, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = gridLeft + col * (boxW + gapX);
      const y = gridTop + row * (boxH + gapY);

      ctx.fillStyle = "#181915";
      drawRoundedRect(ctx, x, y, boxW, boxH, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#9c9689";
      ctx.font = "600 12px 'DM Sans', system-ui, sans-serif";
      ctx.fillText(box.label, x + 18, y + 30, boxW - 36);

      ctx.fillStyle = box.color;
      fillFittedText(
        ctx,
        box.value,
        x + 18,
        y + 72,
        boxW - 36,
        (sz) => `700 ${sz}px 'JetBrains Mono', monospace`,
        26,
        15
      );
    });

    drawSolvedBoardSnapshot(
      ctx,
      params.size,
      params.board,
      676,
      224,
      220,
      210
    );
  } else {
    // Fallback 4 Stats boxes across full width
    const boxY = 236;
    const gap = 16;
    const boxW = (canvas.width - 128 - gap * 3) / 4;
    const boxH = 126;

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
  }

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

import {
  KONEKSI_LEVEL_META,
  KONEKSI_MAX_MISTAKES,
  hashSeedString,
  type KoneksiGuessRecord,
  type KoneksiPuzzle,
} from "@arcade-hub/shared";

export interface ShareKoneksiParams {
  puzzle: KoneksiPuzzle;
  won: boolean;
  mistakesUsed: number;
  guesses: KoneksiGuessRecord[];
  dailyKey: string | null;
  streak: number;
  completedAt: Date;
}

export function buildKoneksiVerificationCode(params: ShareKoneksiParams): string {
  const guessSig = params.guesses
    .map((g) => `${g.levels.join("")}:${g.matchedLevel ?? 0}`)
    .join("|");
  const payload = `${params.puzzle.id}|${params.dailyKey ?? "free"}|${params.won ? "W" : "L"}|${params.mistakesUsed}|${guessSig}|${params.completedAt.getTime()}`;
  const digest = hashSeedString(payload).toString(36).toUpperCase().padStart(6, "0");
  const prefix = params.dailyKey ? "KXD" : "KX";
  const resultTag = params.won
    ? `4G-${KONEKSI_MAX_MISTAKES - params.mistakesUsed}L`
    : `X-${params.guesses.filter((g) => g.matchedLevel !== null).length}G`;
  return `${prefix}-${params.puzzle.id}-${resultTag}-${digest.slice(0, 5)}`;
}

export function formatKoneksiTimestamp(date: Date): string {
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function buildEmojiGridLines(guesses: readonly KoneksiGuessRecord[]): string[] {
  return guesses.map((g) =>
    g.levels.map((lv) => KONEKSI_LEVEL_META[lv].emoji).join("")
  );
}

export function buildKoneksiWhatsAppShareText(
  params: ShareKoneksiParams,
  verificationCode: string
): string {
  const gridLines = buildEmojiGridLines(params.guesses);
  const solvedCount = params.guesses.filter((g) => g.matchedLevel !== null).length;
  const header = params.dailyKey
    ? `*KONEKSI 4x4 • DAILY (${params.dailyKey})*`
    : `*KONEKSI 4x4 • PUZZLE #${params.puzzle.id}*`;

  const verdict = params.won
    ? params.mistakesUsed === 0
      ? "✨ *SEMPURNA! (0 Salah)*"
      : `🏆 *SOLVED!* (Sisa ${KONEKSI_MAX_MISTAKES - params.mistakesUsed}/${KONEKSI_MAX_MISTAKES} nyawa)`
    : `💥 *NYAWA HABIS* (${solvedCount}/4 kategori terpecahkan)`;

  const streakLine =
    params.dailyKey && params.streak > 0
      ? `🔥 Daily Streak: *${params.streak} hari*`
      : null;

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/?solo=koneksi-4x4`
      : "";

  return [
    header,
    `Puzzle #${params.puzzle.id} (${params.puzzle.date})`,
    verdict,
    streakLine,
    "",
    ...gridLines,
    "",
    `✓ Verified: \`${verificationCode}\` • ${formatKoneksiTimestamp(params.completedAt)}`,
    shareUrl ? `Main solo: ${shareUrl}` : null,
  ]
    .filter((line): line is string => line !== null)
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

export function downloadKoneksiResultCard(
  params: ShareKoneksiParams,
  verificationCode: string
): void {
  const guessRows = Math.max(1, params.guesses.length);
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = Math.max(980, 620 + guessRows * 46);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const solvedCount = params.guesses.filter((g) => g.matchedLevel !== null).length;
  const livesLeft = KONEKSI_MAX_MISTAKES - params.mistakesUsed;

  ctx.fillStyle = "#111210";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#d4a24c";
  ctx.fillRect(0, 0, canvas.width, 10);

  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  // Header
  ctx.fillStyle = params.dailyKey ? "#d4a24c" : "#9c9689";
  ctx.font = "600 18px 'DM Sans', system-ui, sans-serif";
  ctx.fillText(
    params.dailyKey
      ? `KONEKSI 4x4 • DAILY CHALLENGE (${params.dailyKey})`
      : `KONEKSI 4x4 • ARCHIVE PUZZLE #${params.puzzle.id}`,
    68,
    86
  );

  ctx.fillStyle = "#ebe5d8";
  const headline = params.won
    ? params.mistakesUsed === 0
      ? "SEMPURNA TANPA SALAH"
      : "PUZZLE TERPECAHKAN"
    : "NYAWA HABIS";
  fillFittedText(
    ctx,
    headline,
    68,
    142,
    676,
    (sz) => `700 ${sz}px 'Fraunces', Georgia, serif`,
    44,
    28
  );

  ctx.fillStyle = params.won ? "#34d399" : "#f87171";
  ctx.font = "600 20px 'DM Sans', system-ui, sans-serif";
  ctx.fillText(
    `Puzzle #${params.puzzle.id} (${params.puzzle.date}) • ${solvedCount}/4 Kategori`,
    68,
    178,
    676
  );

  // Verified stamp
  ctx.save();
  ctx.translate(856, 128);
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

  ctx.fillStyle = "#d4a24c";
  ctx.fillRect(68, 206, canvas.width - 136, 3);

  // 3 stats boxes
  const boxY = 232;
  const boxW = (canvas.width - 136 - 24) / 3;
  const boxes = [
    {
      label: "KATEGORI",
      value: `${solvedCount} / 4`,
      color: params.won ? "#34d399" : "#ebe5d8",
    },
    {
      label: "SISA NYAWA",
      value: `${livesLeft} / ${KONEKSI_MAX_MISTAKES}`,
      color: livesLeft === 4 ? "#d4a24c" : livesLeft > 0 ? "#ebe5d8" : "#f87171",
    },
    {
      label: params.dailyKey ? "DAILY STREAK" : "PERCOBAAN",
      value: params.dailyKey ? `${params.streak} Hari` : `${params.guesses.length}x`,
      color: "#d4a24c",
    },
  ];

  boxes.forEach((box, idx) => {
    const x = 68 + idx * (boxW + 12);
    ctx.fillStyle = "#181915";
    drawRoundedRect(ctx, x, boxY, boxW, 96, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#9c9689";
    ctx.font = "600 14px 'DM Sans', system-ui, sans-serif";
    ctx.fillText(box.label, x + 20, boxY + 30);

    ctx.fillStyle = box.color;
    fillFittedText(
      ctx,
      box.value,
      x + 20,
      boxY + 72,
      boxW - 40,
      (sz) => `700 ${sz}px 'JetBrains Mono', monospace`,
      32,
      20
    );
  });

  // 4 Categories block on left, Guess color matrix on right
  const sectionY = 362;
  ctx.fillStyle = "#9c9689";
  ctx.font = "700 15px 'DM Sans', system-ui, sans-serif";
  ctx.fillText("4 KATEGORI JAWABAN", 68, sectionY);
  ctx.fillText("RIWAYAT TEBAKAN", 686, sectionY);

  params.puzzle.groups.forEach((group, idx) => {
    const meta = KONEKSI_LEVEL_META[group.level];
    const rowY = sectionY + 18 + idx * 82;
    ctx.fillStyle = meta.bgHex;
    drawRoundedRect(ctx, 68, rowY, 586, 70, 8);
    ctx.fill();

    ctx.fillStyle = meta.textHex;
    fillFittedText(
      ctx,
      group.category,
      86,
      rowY + 29,
      550,
      (sz) => `700 ${sz}px 'DM Sans', system-ui, sans-serif`,
      18,
      12
    );

    fillFittedText(
      ctx,
      group.words.join(" • "),
      86,
      rowY + 53,
      550,
      (sz) => `600 ${sz}px 'JetBrains Mono', monospace`,
      14,
      10
    );
  });

  // Guess color tiles on right
  params.guesses.forEach((guess, rIdx) => {
    const rowY = sectionY + 18 + rIdx * 42;
    guess.levels.forEach((lv, cIdx) => {
      const meta = KONEKSI_LEVEL_META[lv];
      const cellX = 686 + cIdx * 62;
      ctx.fillStyle = meta.bgHex;
      drawRoundedRect(ctx, cellX, rowY, 52, 34, 6);
      ctx.fill();
    });
  });

  // Footer
  const footerY = canvas.height - 64;
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath();
  ctx.moveTo(68, footerY - 30);
  ctx.lineTo(canvas.width - 68, footerY - 30);
  ctx.stroke();

  ctx.fillStyle = "#9c9689";
  ctx.font = "500 16px 'JetBrains Mono', monospace";
  ctx.fillText(`VERIFIED CODE: ${verificationCode}`, 68, footerY);

  ctx.textAlign = "right";
  ctx.fillText(formatKoneksiTimestamp(params.completedAt), canvas.width - 68, footerY);
  ctx.textAlign = "left";

  const link = document.createElement("a");
  link.download = `koneksi-4x4-${params.dailyKey ?? `p${params.puzzle.id}`}-${verificationCode}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

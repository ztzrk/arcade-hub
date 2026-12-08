import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import {
  KONEKSI_LEVEL_META,
  KONEKSI_MAX_MISTAKES,
  type KoneksiLevel,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  isFirstTime?: boolean;
}

type GuideTab = "basics" | "levels" | "practice";

interface PracticeGroup {
  level: KoneksiLevel;
  category: string;
  explanation: string;
  words: string[];
}

const PRACTICE_GROUPS: PracticeGroup[] = [
  {
    level: 1,
    category: "FRUITS (Buah-buahan)",
    explanation: "Contoh kategori lurus (Kuning): semua kata adalah nama buah.",
    words: ["APPLE", "BANANA", "GRAPE", "MANGO"],
  },
  {
    level: 4,
    category: "___ BALL (Kata sebelum 'BALL')",
    explanation:
      "Contoh kategori wordplay (Ungu): jika ditambah 'BALL' di belakangnya jadi FIREBALL, SNOWBALL, BASKETBALL, FOOTBALL.",
    words: ["FIRE", "SNOW", "BASKET", "FOOT"],
  },
];

const INITIAL_PRACTICE_WORDS = [
  "FIRE",
  "APPLE",
  "BASKET",
  "GRAPE",
  "MANGO",
  "SNOW",
  "BANANA",
  "FOOT",
];

const LEVEL_GUIDE_DETAILS: Record<
  KoneksiLevel,
  {
    title: string;
    desc: string;
    exampleCategory: string;
    exampleWords: string[];
  }
> = {
  1: {
    title: "Paling Lurus & Langsung",
    desc: "Biasanya berupa sinonim, jenis benda yang sama, atau kelompok yang langsung terlihat maknanya.",
    exampleCategory: "PRIMARY & BASIC COLORS",
    exampleWords: ["RED", "BLUE", "GREEN", "YELLOW"],
  },
  2: {
    title: "Sedikit Lebih Spesifik",
    desc: "Masih berbasis makna, tetapi temanya lebih sempit atau butuh pengetahuan umum ringan.",
    exampleCategory: "TABLETOP / CARD GAMES",
    exampleWords: ["CHESS", "POKER", "UNO", "DOMINO"],
  },
  3: {
    title: "Hubungan Cerdik / Tersembunyi",
    desc: "Sering menyentuh budaya pop, idiom, atau kata bermakna ganda yang mengecoh kategori lain.",
    exampleCategory: "CHOCOLATE BARS (Bukan Planet!)",
    exampleWords: ["MARS", "TWIX", "BOUNTY", "SNICKERS"],
  },
  4: {
    title: "Permainan Kata (Wordplay)",
    desc: "Paling licik! Makna katanya terasa tidak nyambung karena hubungannya ada di bentuk kata (misal fill-in-the-blank, bunyi sama, atau kata tersembunyi).",
    exampleCategory: "___ BOARD",
    exampleWords: ["KEY", "SKATE", "CHALK", "DASH"],
  },
};

export function GuideModal({
  open,
  onClose,
  isFirstTime = false,
}: GuideModalProps) {
  const [tab, setTab] = useState<GuideTab>("basics");

  // Interactive mini-practice state (zero-stakes sandbox)
  const [practiceBoard, setPracticeBoard] = useState<string[]>(
    INITIAL_PRACTICE_WORDS
  );
  const [practiceSelected, setPracticeSelected] = useState<string[]>([]);
  const [practiceSolved, setPracticeSolved] = useState<PracticeGroup[]>([]);
  const [practiceFeedback, setPracticeFeedback] = useState<{
    text: string;
    tone: "good" | "warn" | "info";
  } | null>(null);
  const [showPracticeHint, setShowPracticeHint] = useState(false);

  if (!open) return null;

  const togglePracticeWord = (word: string) => {
    setPracticeFeedback(null);
    setPracticeSelected((prev) => {
      if (prev.includes(word)) {
        soundManager.play("click");
        return prev.filter((w) => w !== word);
      }
      if (prev.length >= 4) return prev;
      soundManager.play("card");
      return [...prev, word];
    });
  };

  const submitPractice = () => {
    if (practiceSelected.length !== 4) return;
    const selectedSet = new Set(practiceSelected);

    const matched = PRACTICE_GROUPS.find((g) =>
      g.words.every((w) => selectedSet.has(w))
    );

    if (matched) {
      soundManager.play("reveal");
      const nextSolved = [...practiceSolved, matched];
      const nextBoard = practiceBoard.filter((w) => !selectedSet.has(w));
      setPracticeSolved(nextSolved);
      setPracticeBoard(nextBoard);
      setPracticeSelected([]);
      setPracticeFeedback({
        text:
          nextSolved.length === PRACTICE_GROUPS.length
            ? "Mantap! Kamu sudah paham cara kerja Koneksi 4x4."
            : `Benar! ${matched.explanation}`,
        tone: "good",
      });
      return;
    }

    const isOneAway = PRACTICE_GROUPS.some((g) => {
      const count = g.words.filter((w) => selectedSet.has(w)).length;
      return count === 3;
    });

    soundManager.play("wrong");
    if (isOneAway) {
      setPracticeFeedback({
        text: "One away! 3 dari 4 kata sudah satu kelompok — ganti 1 kata yang kurang cocok.",
        tone: "warn",
      });
    } else {
      setPracticeFeedback({
        text: "Belum tepat. Coba cari 4 nama buah dulu, atau 4 kata yang bisa diikuti kata 'BALL'.",
        tone: "warn",
      });
    }
  };

  const resetPractice = () => {
    soundManager.play("click");
    setPracticeBoard(INITIAL_PRACTICE_WORDS);
    setPracticeSelected([]);
    setPracticeSolved([]);
    setPracticeFeedback(null);
    setShowPracticeHint(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#161714] text-[#ebe5d8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#d4a24c]" />
            <div>
              <h2 className="font-display text-lg font-bold sm:text-xl">
                Panduan Koneksi 4x4
              </h2>
              <p className="text-[11px] text-[#9c9689]">
                {isFirstTime
                  ? "Baru pertama main? Pelajari cara mainnya dalam 30 detik!"
                  : "Aturan main, arti 4 warna kategori, strategi, & latihan mini"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#9c9689] hover:bg-white/8 hover:text-[#ebe5d8] cursor-pointer"
            aria-label="Tutup panduan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="grid grid-cols-3 border-b border-white/10 bg-[#111210] text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("basics")}
            className={`flex items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 transition-colors cursor-pointer ${
              tab === "basics"
                ? "border-[#d4a24c] text-[#d4a24c]"
                : "border-transparent text-[#9c9689] hover:text-[#ebe5d8]"
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Cara Main</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("levels")}
            className={`flex items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 transition-colors cursor-pointer ${
              tab === "levels"
                ? "border-[#d4a24c] text-[#d4a24c]"
                : "border-transparent text-[#9c9689] hover:text-[#ebe5d8]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>4 Warna &amp; Pola</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("practice")}
            className={`flex items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 transition-colors cursor-pointer ${
              tab === "practice"
                ? "border-[#d4a24c] text-[#d4a24c]"
                : "border-transparent text-[#9c9689] hover:text-[#ebe5d8]"
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            <span>Latihan &amp; Tips</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === "basics" && (
            <div className="space-y-4">
              {/* Objective */}
              <div className="rounded-lg border border-[#d4a24c]/30 bg-[#1c1912] p-3.5">
                <p className="text-xs font-bold text-[#d4a24c]">
                  TUJUAN PERMAINAN
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#ebe5d8]">
                  Di papan terdapat <strong>16 kata bahasa Inggris</strong> yang
                  diacak. Tugasmu adalah mengelompokkannya menjadi{" "}
                  <strong>4 kategori</strong>, masing-masing berisi tepat{" "}
                  <strong>4 kata</strong> yang punya 1 benang merah.
                </p>
              </div>

              {/* 3 Steps */}
              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-white/10 bg-[#111210] p-3">
                  <span className="font-mono-tabular inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#d4a24c]/20 text-[11px] font-bold text-[#d4a24c]">
                    1
                  </span>
                  <p className="mt-2 text-xs font-bold text-[#ebe5d8]">
                    Pilih 4 Kata
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#9c9689]">
                    Klik 4 kartu kata yang menurutmu satu tema hingga berwarna
                    emas.
                  </p>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#111210] p-3">
                  <span className="font-mono-tabular inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#d4a24c]/20 text-[11px] font-bold text-[#d4a24c]">
                    2
                  </span>
                  <p className="mt-2 text-xs font-bold text-[#ebe5d8]">
                    Tekan Submit
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#9c9689]">
                    Jika benar, 4 kata itu akan menyatu menjadi banner kategori
                    berwarna!
                  </p>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#111210] p-3">
                  <span className="font-mono-tabular inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#d4a24c]/20 text-[11px] font-bold text-[#d4a24c]">
                    3
                  </span>
                  <p className="mt-2 text-xs font-bold text-[#ebe5d8]">
                    Jaga {KONEKSI_MAX_MISTAKES} Nyawa
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#9c9689]">
                    Salah tebak mengurangi 1 titik nyawa. Selesaikan 4 grup
                    sebelum nyawa habis.
                  </p>
                </div>
              </div>

              {/* Visual Example */}
              <div className="rounded-lg border border-white/10 bg-[#111210] p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9c9689]">
                  Contoh Cara Kerjanya
                </p>

                <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                  {["APPLE", "MANGO", "PEACH", "BERRY"].map((w) => (
                    <div
                      key={w}
                      className="rounded-lg border border-[#f3d18a] bg-[#d4a24c] px-1.5 py-2 text-center text-[10px] font-bold text-[#111210] sm:text-xs"
                    >
                      {w}
                    </div>
                  ))}
                </div>

                <p className="my-1.5 text-center text-[11px] text-[#9c9689]">
                  ↓ Tekan Submit → Kategori Terbuka! ↓
                </p>

                <div
                  className="rounded-lg px-3 py-2 text-center"
                  style={{
                    backgroundColor: KONEKSI_LEVEL_META[1].bgHex,
                    color: KONEKSI_LEVEL_META[1].textHex,
                  }}
                >
                  <p className="text-xs font-extrabold uppercase tracking-wide">
                    FRUITS
                  </p>
                  <p className="font-mono-tabular text-[11px] font-semibold">
                    APPLE, MANGO, PEACH, BERRY
                  </p>
                </div>
              </div>

              {/* Important Rules */}
              <div className="space-y-2 rounded-lg border border-white/10 bg-[#121311] p-3.5 text-xs leading-relaxed text-[#9c9689]">
                <p className="font-semibold text-[#ebe5d8]">
                  Hal Penting yang Perlu Diketahui:
                </p>
                <p>
                  •{" "}
                  <strong className="text-amber-300">
                    &ldquo;One away!&rdquo;
                  </strong>{" "}
                  muncul saat <strong>3 dari 4 kata</strong> yang kamu pilih
                  sudah satu grup. Artinya tinggal tukar 1 kata pengecoh saja!
                </p>
                <p>
                  •{" "}
                  <strong className="text-[#ebe5d8]">
                    Tebakan duplikat gratis:
                  </strong>{" "}
                  Jika tidak sengaja mengirim 4 kata yang persis sama seperti
                  sebelumnya, nyawamu <strong>tidak</strong> berkurang.
                </p>
                <p>
                  •{" "}
                  <strong className="text-[#ebe5d8]">
                    Setiap kata hanya punya 1 grup:
                  </strong>{" "}
                  Kadang ada kata yang tampak cocok di 2 kategori — kamu harus
                  cari kombinasi yang membuat keempat grup pas 4-4-4-4.
                </p>
              </div>
            </div>
          )}

          {tab === "levels" && (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-[#9c9689]">
                Setiap papan selalu terdiri dari{" "}
                <strong className="text-[#ebe5d8]">4 tingkat kesulitan</strong>.
                Warna baru terlihat setelah kategori terpecahkan — namun kamu
                boleh memecahkannya dalam urutan warna apa saja!
              </p>

              {([1, 2, 3, 4] as KoneksiLevel[]).map((lv) => {
                const meta = KONEKSI_LEVEL_META[lv];
                const info = LEVEL_GUIDE_DETAILS[lv];
                return (
                  <div
                    key={lv}
                    className="overflow-hidden rounded-xl border border-white/10 bg-[#111210]"
                  >
                    <div
                      className="flex items-center justify-between px-3.5 py-2"
                      style={{
                        backgroundColor: meta.bgHex,
                        color: meta.textHex,
                      }}
                    >
                      <span className="text-xs font-extrabold uppercase tracking-wide">
                        Level {lv}: {meta.label} ({meta.englishLabel})
                      </span>
                      <span className="text-xs font-bold">{meta.emoji}</span>
                    </div>
                    <div className="p-3.5">
                      <p className="text-xs font-semibold text-[#ebe5d8]">
                        {info.title}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#9c9689]">
                        {info.desc}
                      </p>
                      <div className="mt-2.5 rounded-md border border-white/8 bg-[#181916] px-3 py-2">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#9c9689]">
                          Contoh: {info.exampleCategory}
                        </span>
                        <span className="font-mono-tabular mt-0.5 block text-[11px] font-semibold text-[#ebe5d8]">
                          {info.exampleWords.join("  •  ")}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "practice" && (
            <div className="space-y-4">
              {/* Interactive Mini-Practice */}
              <div className="rounded-xl border border-[#d4a24c]/35 bg-[#121310] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#d4a24c]">
                      LATIHAN MINI (8 KATA → 2 KATEGORI)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#9c9689]">
                      Coba langsung di sini tanpa takut kehilangan nyawa atau
                      mengubah statistik!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetPractice}
                    className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#1a1b18] px-2.5 py-1 text-[11px] text-[#9c9689] hover:text-[#ebe5d8] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Ulang
                  </button>
                </div>

                {/* Solved practice banners */}
                {practiceSolved.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {practiceSolved.map((group) => {
                      const meta = KONEKSI_LEVEL_META[group.level];
                      return (
                        <div
                          key={group.level}
                          className="rounded-lg px-3 py-2 text-center"
                          style={{
                            backgroundColor: meta.bgHex,
                            color: meta.textHex,
                          }}
                        >
                          <p className="text-xs font-extrabold uppercase">
                            {group.category}
                          </p>
                          <p className="font-mono-tabular text-[11px] font-semibold">
                            {group.words.join(", ")}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Practice word grid */}
                {practiceBoard.length > 0 ? (
                  <>
                    <div className="mt-3 grid grid-cols-4 gap-1.5">
                      {practiceBoard.map((word) => {
                        const isSelected = practiceSelected.includes(word);
                        return (
                          <button
                            key={word}
                            type="button"
                            onClick={() => togglePracticeWord(word)}
                            className={`flex min-h-[46px] items-center justify-center rounded-lg border px-1.5 py-1.5 text-center text-[11px] font-bold uppercase transition-all cursor-pointer sm:text-xs ${
                              isSelected
                                ? "scale-[0.97] border-[#f3d18a] bg-[#d4a24c] text-[#111210]"
                                : "border-white/12 bg-[#1b1c18] text-[#ebe5d8] hover:border-white/30"
                            }`}
                          >
                            {word}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPracticeHint((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#d4a24c] hover:underline cursor-pointer"
                      >
                        <Lightbulb className="h-3.5 w-3.5" />
                        {showPracticeHint
                          ? "Sembunyikan Petunjuk"
                          : "Butuh Petunjuk?"}
                      </button>

                      <button
                        type="button"
                        onClick={submitPractice}
                        disabled={practiceSelected.length !== 4}
                        className="inline-flex min-h-[36px] items-center justify-center rounded-full bg-[#ebe5d8] px-4 py-1.5 text-xs font-bold text-[#111210] hover:bg-white disabled:bg-white/15 disabled:text-white/40 transition-colors cursor-pointer"
                      >
                        Coba Submit ({practiceSelected.length}/4)
                      </button>
                    </div>

                    {showPracticeHint && (
                      <div className="mt-2.5 rounded-lg border border-white/10 bg-[#191a16] px-3 py-2 text-[11px] leading-relaxed text-[#9c9689]">
                        <p>
                          • Grup 1 (Kuning): 4 nama <strong>buah-buahan</strong>{" "}
                          dalam bahasa Inggris.
                        </p>
                        <p className="mt-0.5">
                          • Grup 2 (Ungu): 4 kata yang bisa diikuti kata{" "}
                          <strong>&ldquo;BALL&rdquo;</strong> di belakangnya.
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-3 py-2.5 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Latihan selesai! Sekarang kamu siap menaklukkan papan 16
                      kata yang sesungguhnya.
                    </span>
                  </div>
                )}

                {practiceFeedback && (
                  <p
                    className={`mt-2.5 text-xs font-medium ${
                      practiceFeedback.tone === "good"
                        ? "text-emerald-300"
                        : "text-amber-200"
                    }`}
                  >
                    {practiceFeedback.text}
                  </p>
                )}
              </div>

              {/* Strategy Tips */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#111210] p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#d4a24c]">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Tips Biar Lebih Gampang Menang
                </p>
                <ul className="space-y-2 text-xs leading-relaxed text-[#9c9689]">
                  <li>
                    <strong className="text-[#ebe5d8]">
                      1. Awas Kata Pengecoh (Red Herring):
                    </strong>{" "}
                    Sering ada 5 kata yang kelihatan satu tema. Jangan buru-buru
                    submit — cek apakah salah satunya sebenarnya cocok untuk
                    grup lain.
                  </li>
                  <li>
                    <strong className="text-[#ebe5d8]">
                      2. Manfaatkan Tombol &ldquo;Acak&rdquo;:
                    </strong>{" "}
                    Pembuat puzzle sengaja menaruh kata pengecoh berdekatan.
                    Mengacak papan sering bikin pola asli langsung terlihat!
                  </li>
                  <li>
                    <strong className="text-[#ebe5d8]">
                      3. Mulai dari yang Paling Yakin:
                    </strong>{" "}
                    Pecahkan kategori termudah dulu agar sisa kartu berkurang
                    (16 → 12 → 8 → 4). Grup terakhir otomatis tertebak!
                  </li>
                  <li>
                    <strong className="text-[#ebe5d8]">
                      4. Curigai Kategori Wordplay:
                    </strong>{" "}
                    Jika 4 kata terakhir terasa acak, coba tambahkan satu kata
                    pendek di depan atau belakangnya (misal{" "}
                    <span className="font-mono-tabular text-[#ebe5d8]">
                      ___ HOUSE
                    </span>
                    ,{" "}
                    <span className="font-mono-tabular text-[#ebe5d8]">
                      ___ TIME
                    </span>
                    ,{" "}
                    <span className="font-mono-tabular text-[#ebe5d8]">
                      BLACK ___
                    </span>
                    ).
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#121310] px-4 py-3 sm:px-5">
          <div className="text-[11px] text-[#9c9689]">
            {tab === "basics" && (
              <button
                type="button"
                onClick={() => setTab("practice")}
                className="font-semibold text-[#d4a24c] hover:underline cursor-pointer"
              >
                Mau coba latihan 8 kata dulu? →
              </button>
            )}
            {tab === "levels" && (
              <button
                type="button"
                onClick={() => setTab("practice")}
                className="font-semibold text-[#d4a24c] hover:underline cursor-pointer"
              >
                Lanjut ke Latihan Mini &amp; Tips →
              </button>
            )}
            {tab === "practice" && (
              <span>Bisa dibuka lagi kapan saja lewat tombol Panduan.</span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#d4a24c] px-4 py-2 text-xs font-bold text-[#111210] hover:bg-[#e1b35f] transition-colors cursor-pointer"
          >
            Mengerti, Mulai Main
          </button>
        </div>
      </div>
    </div>
  );
}

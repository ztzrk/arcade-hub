import { BookOpen, Lightbulb, Route, ShieldAlert, X } from "lucide-react";

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  isFirstTime?: boolean;
}

export function GuideModal({
  open,
  onClose,
  isFirstTime = false,
}: GuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/15 bg-[#161714] text-[#ebe5d8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#d4a24c]" />
            <div>
              <h2 className="font-display text-lg font-bold">
                Cara Bermain Jalur Angka
              </h2>
              <p className="text-[11px] text-[#9c9689]">
                {isFirstTime
                  ? "Aturan simpel — dipahami dalam 15 detik!"
                  : "Aturan jalur, dinding pemisah, & tips cepat"}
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

        <div className="space-y-3.5 p-5 text-xs leading-relaxed text-[#9c9689]">
          <div className="rounded-lg border border-[#d4a24c]/30 bg-[#1c1912] p-3.5">
            <p className="flex items-center gap-1.5 font-bold text-[#d4a24c]">
              <Route className="h-4 w-4" />
              TUJUAN UTAMA
            </p>
            <p className="mt-1 text-[#ebe5d8]">
              Tarik <strong>1 garis menyambung tanpa putus</strong> mulai dari
              angka <strong>1</strong> hingga angka terakhir secara berurutan (
              <code>1 → 2 → 3 → ...</code>) sekaligus{" "}
              <strong>mengisi 100% kotak di papan</strong>!
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-white/10 bg-[#111210] p-3.5">
            <p className="font-semibold text-[#ebe5d8]">Aturan Gerakan:</p>
            <p>
              • <strong>Geser (Drag/Swipe)</strong> atau <strong>Klik</strong>{" "}
              kotak bertetangga (atas, bawah, kiri, kanan — tidak boleh
              diagonal).
            </p>
            <p>
              • <strong>Urutan Angka Wajib Runtut</strong>: Kamu tidak bisa
              menginjak angka <code>3</code> sebelum melewati angka{" "}
              <code>2</code>.
            </p>
            <p>
              • <strong>Mundur Cepat (Backtrack)</strong>: Geser balik atau klik
              kotak mana saja di jalurmu untuk langsung memotong jalur ke titik
              tersebut.
            </p>
          </div>

          <div className="rounded-lg border border-amber-400/25 bg-[#1b1712] p-3.5">
            <p className="flex items-center gap-1.5 font-semibold text-amber-200">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              Waspada Dinding Pemisah
            </p>
            <p className="mt-1">
              Garis tebal berwarna terang di tepi kotak adalah{" "}
              <strong>Dinding Pemisah</strong>. Jalur tidak dapat menembus
              dinding — gunakan dinding untuk menebak arah belokan wajib!
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#111210] p-3.5">
            <p className="flex items-center gap-1.5 font-semibold text-[#d4a24c]">
              <Lightbulb className="h-4 w-4" />
              Tips &amp; Hint Pintar
            </p>
            <p className="mt-1">
              • Perhatikan sudut papan dan kotak yang dikepung 2 dinding —
              biasanya jalur hanya punya 1 cara masuk &amp; keluar!
            </p>
            <p className="mt-1">
              • Jika buntu, tombol <strong>Hint</strong> akan memperbaiki jalur
              dan menunjukkan 2 langkah berikutnya (tetapi status{" "}
              <em>Tanpa Hint</em> tidak tercatat).
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t border-white/10 bg-[#121310] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-lg bg-[#d4a24c] px-5 py-2 text-xs font-bold text-[#111210] hover:bg-[#e1b35f] transition-colors cursor-pointer"
          >
            Mengerti, Mulai Main
          </button>
        </div>
      </div>
    </div>
  );
}

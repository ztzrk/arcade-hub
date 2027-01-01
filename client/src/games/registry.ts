import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import type { GameMeta } from "@arcade-hub/shared";
import type { GameBoardProps } from "./liars-deck/LiarsDeckBoard";

export interface RegisteredGame extends GameMeta {
  Component: LazyExoticComponent<ComponentType<GameBoardProps>>;
}

const Abc5DasarBoard = lazy(() =>
  import("./abc-5-dasar/Abc5DasarBoard").then((m) => ({
    default: m.Abc5DasarBoard,
  }))
);

const BattleshipBoard = lazy(() =>
  import("./battleship/BattleshipBoard").then((m) => ({
    default: m.BattleshipBoard,
  }))
);

const BlackjackBoard = lazy(() =>
  import("./blackjack/BlackjackBoard").then((m) => ({
    default: m.BlackjackBoard,
  }))
);

const BlockableBoard = lazy(() =>
  import("./blockable/BlockableBoard").then((m) => ({
    default: m.BlockableBoard,
  }))
);

const BrankasTerkutukBoard = lazy(() =>
  import("./brankas-terkutuk/BrankasTerkutukBoard").then((m) => ({
    default: m.BrankasTerkutukBoard,
  }))
);

const CabutJokerBoard = lazy(() =>
  import("./cabut-joker/CabutJokerBoard").then((m) => ({
    default: m.CabutJokerBoard,
  }))
);

const DotsAndBoxesBoard = lazy(() =>
  import("./dots-and-boxes/DotsAndBoxesBoard").then((m) => ({
    default: m.DotsAndBoxesBoard,
  }))
);

const HaikyuuDraftBoard = lazy(() =>
  import("./haikyuu-draft/HaikyuuDraftBoard").then((m) => ({
    default: m.HaikyuuDraftBoard,
  }))
);

const LiarsDeckBoard = lazy(() =>
  import("./liars-deck/LiarsDeckBoard").then((m) => ({
    default: m.LiarsDeckBoard,
  }))
);

const MastermindBoard = lazy(() =>
  import("./mastermind/MastermindBoard").then((m) => ({
    default: m.MastermindBoard,
  }))
);

const MemoryDuelBoard = lazy(() =>
  import("./memory-duel/MemoryDuelBoard").then((m) => ({
    default: m.MemoryDuelBoard,
  }))
);

const TebakKataBoard = lazy(() =>
  import("./tebak-kata/TebakKataBoard").then((m) => ({
    default: m.TebakKataBoard,
  }))
);

const TebakKarakterBoard = lazy(() =>
  import("./tebak-karakter/TebakKarakterBoard").then((m) => ({
    default: m.TebakKarakterBoard,
  }))
);

const TepokNyamukBoard = lazy(() =>
  import("./tepok-nyamuk/TepokNyamukBoard").then((m) => ({
    default: m.TepokNyamukBoard,
  }))
);

const Susun4Board = lazy(() =>
  import("./susun-4/Susun4Board").then((m) => ({
    default: m.Susun4Board,
  }))
);

const UlarTanggaBoard = lazy(() =>
  import("./ular-tangga/UlarTanggaBoard").then((m) => ({
    default: m.UlarTanggaBoard,
  }))
);

const UnoNoMercyBoard = lazy(() =>
  import("./uno-no-mercy/UnoNoMercyBoard").then((m) => ({
    default: m.UnoNoMercyBoard,
  }))
);

export const REGISTERED_GAMES: RegisteredGame[] = [
  {
    id: "abc-5-dasar",
    name: "ABC 5 Dasar Rally",
    tagline:
      "Sebutkan kata sesuai kategori & huruf secara bergantian sebelum timer habis — 3 nyawa bertahan hidup!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: Abc5DasarBoard,
  },
  {
    id: "battleship",
    name: "Battleship Taktis",
    tagline:
      "Perang kapal 1v1 dengan 2 Ranjau Laut, skill kapal aktif (Sonar, Cross Strike, Geser Kapal), & hit-streak!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: BattleshipBoard,
  },
  {
    id: "blackjack",
    name: "Blackjack 1v1",
    tagline:
      "Adu chip kejar angka 21 secara simultan (modal 500 chip, 7 ronde): Hit, Stand, & gertak lawan lewat 1 kartu tertutup!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: BlackjackBoard,
  },
  {
    id: "blockable",
    name: "Blockable",
    tagline:
      "Adu cepat capai garis lawan sambil pasang tembok penghalang — jangan sampai terblokir!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: BlockableBoard,
  },
  {
    id: "brankas-terkutuk",
    name: "Brankas Terkutuk",
    tagline:
      "Adu nyali bobol 3 brankas: pilih Lanjut atau Kabur sebelum jebakan kembar meledak, plus 1x Intip Dek!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: BrankasTerkutukBoard,
  },
  {
    id: "cabut-joker",
    name: "Cabut Joker",
    tagline:
      "52 kartu + 1 Joker: pasangan angka sama langsung dibuang, cabut kartu lawan bergantian — siapa tersisa pegang Joker kalah!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: CabutJokerBoard,
  },
  {
    id: "dots-and-boxes",
    name: "Dots & Boxes",
    tagline:
      "Sambung titik di papan 5×5 (25 kotak, anti-seri) — tutup kotak dapat jalan lagi & panen rantai!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: DotsAndBoxesBoard,
  },
  {
    id: "haikyuu-draft",
    name: "Haikyuu!! Race Draft 1v1",
    tagline:
      "Adu cepat rebutan pemain Haikyuu!! tiap 15 detik, racik sinergi & formasi, lalu duel Best of 3!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: HaikyuuDraftBoard,
  },
  {
    id: "liars-deck",
    name: "Liar's Deck",
    tagline: "Adu gertakan kartu & keberanian di meja Russian Roulette 1v1.",
    minPlayers: 2,
    maxPlayers: 2,
    Component: LiarsDeckBoard,
  },
  {
    id: "mastermind",
    name: "Mastermind 5 Warna",
    tagline:
      "Adu cepat pecahkan 5 warna rahasia (6 pilihan, boleh dobel) bergantian — petunjuk hanya jumlah warna yang tepat posisi!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: MastermindBoard,
  },
  {
    id: "memory-duel",
    name: "Memory Duel",
    tagline:
      "Adu ingatan 4×6 (12 pasang) — cocok dapat jalan lagi, rebut Mahkota Emas +2 poin!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: MemoryDuelBoard,
  },
  {
    id: "tebak-kata",
    name: "Tebak Kata",
    tagline: "Isi kata rahasia & adu cepat menebak frasa lawan.",
    minPlayers: 2,
    maxPlayers: 2,
    Component: TebakKataBoard,
  },
  {
    id: "tebak-karakter",
    name: "Tebak Karakter",
    tagline: "Pilih karakter rahasia, ngobrol bebas untuk eliminasi papan, lalu kunci tebakan bersama.",
    minPlayers: 2,
    maxPlayers: 2,
    Component: TebakKarakterBoard,
  },
  {
    id: "tepok-nyamuk",
    name: "Tepok Nyamuk",
    tagline:
      "Buka kartu sambil hitung A–K: cocok langsung TEPOK! Yang telat atau salah tepok ambil semua tumpukan — habiskan kartumu duluan!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: TepokNyamukBoard,
  },
  {
    id: "susun-4",
    name: "Susun 4 Putar",
    tagline: "Susun 4 koin segaris — hati-hati, isi kolom bisa tiba-tiba terbalik!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: Susun4Board,
  },
  {
    id: "ular-tangga",
    name: "Ular Tangga Taktis",
    tagline:
      "Lomba ke petak 100 dengan perisai anti-ular, bom jebakan, tukar posisi & dadu spesial.",
    minPlayers: 2,
    maxPlayers: 2,
    Component: UlarTanggaBoard,
  },
  {
    id: "uno-no-mercy",
    name: "UNO: No Mercy",
    tagline:
      "Stacking +2/+4/+6/+10, tukar tangan kartu 0, aturan KO 20 kartu, & tantangan UNO!",
    minPlayers: 2,
    maxPlayers: 2,
    Component: UnoNoMercyBoard,
  },
];

export function getGameComponent(
  gameId: string
): LazyExoticComponent<ComponentType<GameBoardProps>> | null {
  return REGISTERED_GAMES.find((g) => g.id === gameId)?.Component ?? null;
}

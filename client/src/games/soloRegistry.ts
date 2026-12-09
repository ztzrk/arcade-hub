import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export interface SoloGameBoardProps {
  onExit: () => void;
}

export interface RegisteredSoloGame {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  accentColor: string;
  Component: LazyExoticComponent<ComponentType<SoloGameBoardProps>>;
}

const KarasunoHarukoBoard = lazy(() =>
  import("./karasuno-haruko/KarasunoHarukoBoard").then((m) => ({
    default: m.KarasunoHarukoBoard,
  }))
);

const Koneksi4x4Board = lazy(() =>
  import("./koneksi-4x4/Koneksi4x4Board").then((m) => ({
    default: m.Koneksi4x4Board,
  }))
);

const JalurAngkaBoard = lazy(() =>
  import("./jalur-angka/JalurAngkaBoard").then((m) => ({
    default: m.JalurAngkaBoard,
  }))
);

export const REGISTERED_SOLO_GAMES: RegisteredSoloGame[] = [
  {
    id: "karasuno-haruko",
    name: "Karasuno: Road to Haruko",
    tagline:
      "Spin sekolah Haikyuu!!, rakit 7 posisi tim Karasuno, & juarai Kejuaraan Musim Semi.",
    badge: "SOLO • TANPA ROOM",
    accentColor: "#f97316",
    Component: KarasunoHarukoBoard,
  },
  {
    id: "koneksi-4x4",
    name: "Koneksi 4x4",
    tagline:
      "Kelompokkan 16 kata bahasa Inggris ke dalam 4 kategori dengan 4 nyawa — Daily Challenge & arsip 830 puzzle.",
    badge: "SOLO • DAILY PUZZLE",
    accentColor: "#d4a24c",
    Component: Koneksi4x4Board,
  },
  {
    id: "jalur-angka",
    name: "Jalur Angka",
    tagline:
      "Tarik 1 jalur menyambung 1→2→3... mengisi seluruh kotak papan tanpa menabrak dinding pemisah.",
    badge: "SOLO • DAILY PUZZLE",
    accentColor: "#34d399",
    Component: JalurAngkaBoard,
  },
];

export function getSoloGame(gameId: string): RegisteredSoloGame | null {
  return REGISTERED_SOLO_GAMES.find((g) => g.id === gameId) ?? null;
}

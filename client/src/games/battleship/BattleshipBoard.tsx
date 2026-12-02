import { useEffect, useMemo, useRef, useState } from "react";
import { m } from "framer-motion";
import {
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bomb,
  Check,
  Crosshair,
  Flame,
  HelpCircle,
  Lock,
  Radar,
  RotateCw,
  Shield,
  Shuffle,
  Skull,
  Target,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import {
  BATTLESHIP_FLEET,
  BATTLESHIP_MINE_COUNT,
  canPlaceShip,
  coordKey,
  generateRandomFleetAndMines,
  getShipCells,
  isCoordInBounds,
  type BattleshipView,
  type GridCoord,
  type PlacedShip,
  type ShiftDirection,
  type ShipId,
  type ShipOrientation,
  type ShotRecord,
} from "@arcade-hub/shared";
import { soundManager } from "../../shared/audio";
import type { GameBoardProps } from "../liars-deck/LiarsDeckBoard";
import { FleetStatusStrip } from "./FleetStatusStrip";
import {
  SeaGrid,
  buildShipSegmentMap,
  formatCoordLabel,
  getShipSegmentRadiusClass,
} from "./SeaGrid";

type SetupTool = { kind: "SHIP"; shipId: ShipId } | { kind: "MINE" };
type ActiveSkillTool = "NONE" | "SONAR_PING" | "CROSS_STRIKE" | "SHIFT_SHIP";
type MobileBoardTab = "RADAR" | "FLEET";

function detectTouchDevice(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(pointer: coarse)").matches;
}

export function BattleshipBoard({
  view: rawView,
  room,
  playerId,
  lastEvents,
  onAction,
  onSetReady,
  onStartMatch,
  onReturnToLobby,
}: GameBoardProps) {
  const view = rawView as BattleshipView | null;

  // Setup state
  const [draftShips, setDraftShips] = useState<PlacedShip[]>([]);
  const [draftMines, setDraftMines] = useState<GridCoord[]>([]);
  const [orientation, setOrientation] = useState<ShipOrientation>("H");
  const [setupTool, setSetupTool] = useState<SetupTool>({
    kind: "SHIP",
    shipId: "carrier",
  });
  const [hoverCell, setHoverCell] = useState<GridCoord | null>(null);
  const [setupHint, setSetupHint] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  // Battle state
  const [activeSkill, setActiveSkill] = useState<ActiveSkillTool>("NONE");
  const [shiftShipId, setShiftShipId] = useState<ShipId | null>(null);
  const [radarHover, setRadarHover] = useState<GridCoord | null>(null);
  const [aimCoord, setAimCoord] = useState<GridCoord | null>(null);
  const [confirmShotMode, setConfirmShotMode] = useState<boolean>(() =>
    detectTouchDevice()
  );
  const [mobileTab, setMobileTab] = useState<MobileBoardTab>("RADAR");
  const [fleetAlertDot, setFleetAlertDot] = useState(false);

  const lastEventSigRef = useRef("");
  const lastIncomingNonceRef = useRef(0);
  const hintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  const flashSetupHint = (msg: string) => {
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    setSetupHint(msg);
    hintTimerRef.current = window.setTimeout(() => {
      setSetupHint(null);
      hintTimerRef.current = null;
    }, 2600);
  };

  useEffect(() => {
    if (
      view?.phase === "SETUP_FLEET" &&
      !view.myFleetLocked &&
      draftShips.length === 0
    ) {
      setSetupTool({ kind: "SHIP", shipId: "carrier" });
    }
    if (view?.phase !== "BATTLE") {
      setActiveSkill("NONE");
      setShiftShipId(null);
      setAimCoord(null);
    }
  }, [view?.phase, view?.myFleetLocked, draftShips.length]);

  useEffect(() => {
    if (!lastEvents.length) return;
    const sig = JSON.stringify(lastEvents);
    if (sig === lastEventSigRef.current) return;
    lastEventSigRef.current = sig;

    for (const ev of lastEvents) {
      if (ev.type === "BATTLE_STARTED") {
        soundManager.play("whistle");
      } else if (ev.type === "SHOT_FIRED") {
        const payload = ev.payload as { outcome?: string } | undefined;
        if (payload?.outcome === "MINE_HIT") {
          soundManager.play("bang");
        } else if (payload?.outcome === "SUNK") {
          soundManager.play("bang");
        } else if (payload?.outcome === "HIT") {
          soundManager.play("spike");
        } else {
          soundManager.play("click");
        }
      } else if (
        ev.type === "SONAR_USED" ||
        ev.type === "CROSS_STRIKE_USED" ||
        ev.type === "SHIP_SHIFTED"
      ) {
        soundManager.play("reveal");
      }
    }
  }, [lastEvents]);

  const me = room.players.find((p) => p.id === playerId);
  const opponent = room.players.find((p) => p.id !== playerId);
  const bothReady =
    room.players.length === 2 && room.players.every((p) => p.ready);

  const isMyTurn = Boolean(view && me && view.currentTurnPlayerId === me.id);
  const canUseSkill = Boolean(
    view && view.phase === "BATTLE" && isMyTurn && view.shotsUsedThisTurn === 0
  );

  useEffect(() => {
    if (!canUseSkill) {
      setActiveSkill("NONE");
      setShiftShipId(null);
    }
  }, [canUseSkill]);

  useEffect(() => {
    if (!isMyTurn) {
      setAimCoord(null);
    }
  }, [isMyTurn]);

  // Track latest incoming shot so mobile users see a badge on Armada Saya
  const latestIncomingNonce = useMemo(() => {
    const shots = view?.incomingShots ?? [];
    return shots.reduce((max, s) => Math.max(max, s.nonce), 0);
  }, [view?.incomingShots]);

  const latestMyShotNonce = useMemo(() => {
    const shots = view?.myShots ?? [];
    return shots.reduce((max, s) => Math.max(max, s.nonce), 0);
  }, [view?.myShots]);

  useEffect(() => {
    if (latestIncomingNonce < lastIncomingNonceRef.current) {
      lastIncomingNonceRef.current = latestIncomingNonce;
      setFleetAlertDot(false);
    } else if (latestIncomingNonce > lastIncomingNonceRef.current) {
      lastIncomingNonceRef.current = latestIncomingNonce;
      if (mobileTab === "RADAR") {
        setFleetAlertDot(true);
      }
    }
  }, [latestIncomingNonce, mobileTab]);

  useEffect(() => {
    if (mobileTab === "FLEET") {
      setFleetAlertDot(false);
    }
  }, [mobileTab]);

  const activeShips = view?.myFleetLocked ? view.myShips : draftShips;
  const activeMines = view?.myFleetLocked ? view.myMines : draftMines;

  const myShipSegmentMap = useMemo(
    () => buildShipSegmentMap(activeShips),
    [activeShips]
  );

  const placedMineSet = useMemo(
    () => new Set(activeMines.map((m) => coordKey(m.row, m.col))),
    [activeMines]
  );

  const myShotMap = useMemo(() => {
    const map = new Map<string, ShotRecord>();
    for (const s of view?.myShots ?? []) {
      map.set(coordKey(s.row, s.col), s);
    }
    return map;
  }, [view?.myShots]);

  const incomingShotMap = useMemo(() => {
    const map = new Map<string, ShotRecord>();
    for (const s of view?.incomingShots ?? []) {
      map.set(coordKey(s.row, s.col), s);
    }
    return map;
  }, [view?.incomingShots]);

  const revealedShipSegmentMap = useMemo(() => {
    const list =
      view?.phase === "MATCH_END" && view.revealedOpponentShips
        ? view.revealedOpponentShips
        : view?.opponentSunkShips ?? [];
    return buildShipSegmentMap(list);
  }, [view?.phase, view?.revealedOpponentShips, view?.opponentSunkShips]);

  const revealedMineSet = useMemo(() => {
    return new Set(
      (view?.revealedOpponentMines ?? []).map((m) => coordKey(m.row, m.col))
    );
  }, [view?.revealedOpponentMines]);

  const setupPreview = useMemo(() => {
    if (!hoverCell || view?.phase !== "SETUP_FLEET" || view.myFleetLocked) {
      return { keys: new Set<string>(), valid: false };
    }
    if (setupTool.kind === "MINE") {
      const k = coordKey(hoverCell.row, hoverCell.col);
      const valid =
        !myShipSegmentMap.has(k) &&
        !placedMineSet.has(k) &&
        draftMines.length < BATTLESHIP_MINE_COUNT;
      return { keys: new Set([k]), valid };
    }
    const candidate: PlacedShip = {
      id: setupTool.shipId,
      row: hoverCell.row,
      col: hoverCell.col,
      orientation,
    };
    const valid = canPlaceShip(draftShips, draftMines, candidate);
    const keys = new Set(
      getShipCells(candidate)
        .filter((c) => isCoordInBounds(c.row, c.col))
        .map((c) => coordKey(c.row, c.col))
    );
    return { keys, valid };
  }, [
    hoverCell,
    view?.phase,
    view?.myFleetLocked,
    setupTool,
    orientation,
    draftShips,
    draftMines,
    myShipSegmentMap,
    placedMineSet,
  ]);

  const activePreviewCenter = aimCoord ?? radarHover;

  const radarPreviewKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!activePreviewCenter || !isMyTurn || view?.phase !== "BATTLE") {
      return keys;
    }
    if (activeSkill === "SONAR_PING") {
      for (
        let r = activePreviewCenter.row - 1;
        r <= activePreviewCenter.row + 1;
        r++
      ) {
        for (
          let c = activePreviewCenter.col - 1;
          c <= activePreviewCenter.col + 1;
          c++
        ) {
          if (isCoordInBounds(r, c)) keys.add(coordKey(r, c));
        }
      }
    } else if (activeSkill === "CROSS_STRIKE") {
      const pts = [
        { row: activePreviewCenter.row, col: activePreviewCenter.col },
        { row: activePreviewCenter.row - 1, col: activePreviewCenter.col },
        { row: activePreviewCenter.row + 1, col: activePreviewCenter.col },
        { row: activePreviewCenter.row, col: activePreviewCenter.col - 1 },
        { row: activePreviewCenter.row, col: activePreviewCenter.col + 1 },
      ];
      for (const p of pts) {
        if (isCoordInBounds(p.row, p.col)) keys.add(coordKey(p.row, p.col));
      }
    } else {
      keys.add(coordKey(activePreviewCenter.row, activePreviewCenter.col));
    }
    return keys;
  }, [activePreviewCenter, isMyTurn, view?.phase, activeSkill]);

  const sonarResultKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!view?.lastSonarResult) return keys;
    const { centerRow, centerCol } = view.lastSonarResult;
    for (let r = centerRow - 1; r <= centerRow + 1; r++) {
      for (let c = centerCol - 1; c <= centerCol + 1; c++) {
        if (isCoordInBounds(r, c)) keys.add(coordKey(r, c));
      }
    }
    return keys;
  }, [view?.lastSonarResult]);

  if (!view || !me) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center text-sm text-[#9c9689]">
        Memuat radar Battleship Taktis...
      </div>
    );
  }

  const pickNextUnplacedTool = (
    nextShips: PlacedShip[],
    nextMines: GridCoord[]
  ) => {
    const placedIds = new Set(nextShips.map((s) => s.id));
    const missingShip = BATTLESHIP_FLEET.find((s) => !placedIds.has(s.id));
    if (missingShip) {
      setSetupTool({ kind: "SHIP", shipId: missingShip.id });
    } else if (nextMines.length < BATTLESHIP_MINE_COUNT) {
      setSetupTool({ kind: "MINE" });
    }
  };

  const selectedPlacedShip =
    setupTool.kind === "SHIP"
      ? draftShips.find((s) => s.id === setupTool.shipId) ?? null
      : null;

  const handleSetupCellClick = (row: number, col: number) => {
    if (view.myFleetLocked) return;
    const k = coordKey(row, col);
    const existingSeg = myShipSegmentMap.get(k);

    // Tapping any placed ship on the board selects it (or removes if tapping the already-active ship)
    if (existingSeg) {
      if (
        setupTool.kind === "SHIP" &&
        setupTool.shipId === existingSeg.ship.id
      ) {
        soundManager.play("click");
        setDraftShips((prev) =>
          prev.filter((s) => s.id !== existingSeg.ship.id)
        );
        flashSetupHint(
          `${
            BATTLESHIP_FLEET.find((f) => f.id === existingSeg.ship.id)?.name ??
            "Kapal"
          } dilepas dari papan.`
        );
      } else {
        soundManager.play("click");
        setSetupTool({ kind: "SHIP", shipId: existingSeg.ship.id });
        setOrientation(existingSeg.ship.orientation);
        flashSetupHint(
          `Memilih ${
            BATTLESHIP_FLEET.find((f) => f.id === existingSeg.ship.id)?.name ??
            "Kapal"
          } — tap lagi untuk lepas, atau Putar di Tempat.`
        );
      }
      return;
    }

    if (setupTool.kind === "MINE") {
      if (placedMineSet.has(k)) {
        soundManager.play("click");
        setDraftMines((prev) =>
          prev.filter((m) => coordKey(m.row, m.col) !== k)
        );
        return;
      }
      if (draftMines.length >= BATTLESHIP_MINE_COUNT) {
        soundManager.play("wrong");
        flashSetupHint("Maksimal 2 Ranjau Laut. Tap ranjau lama untuk memindahkan.");
        return;
      }
      soundManager.play("card");
      const nextMines = [...draftMines, { row, col }];
      setDraftMines(nextMines);
      pickNextUnplacedTool(draftShips, nextMines);
      return;
    }

    if (placedMineSet.has(k)) {
      soundManager.play("wrong");
      flashSetupHint("Petak berisi Ranjau Laut — tidak bisa ditumpuk kapal.");
      return;
    }

    const candidate: PlacedShip = {
      id: setupTool.shipId,
      row,
      col,
      orientation,
    };
    if (!canPlaceShip(draftShips, draftMines, candidate)) {
      soundManager.play("wrong");
      const cells = getShipCells(candidate);
      const outOfBounds = cells.some((c) => !isCoordInBounds(c.row, c.col));
      flashSetupHint(
        outOfBounds
          ? "Kapal keluar batas papan — coba geser atau tekan Putar."
          : "Posisi menabrak kapal atau ranjau lain."
      );
      return;
    }

    soundManager.play("card");
    const nextShips = [
      ...draftShips.filter((s) => s.id !== setupTool.shipId),
      candidate,
    ];
    setDraftShips(nextShips);
    pickNextUnplacedTool(nextShips, draftMines);
  };

  const handleRotateInPlaceOrToggle = () => {
    const nextOrientation: ShipOrientation = orientation === "H" ? "V" : "H";
    setOrientation(nextOrientation);

    if (selectedPlacedShip) {
      const rotated: PlacedShip = {
        ...selectedPlacedShip,
        orientation: nextOrientation,
      };
      if (canPlaceShip(draftShips, draftMines, rotated)) {
        soundManager.play("click");
        setDraftShips((prev) =>
          prev.map((s) => (s.id === selectedPlacedShip.id ? rotated : s))
        );
      } else {
        soundManager.play("wrong");
        flashSetupHint(
          "Tidak cukup ruang untuk memutar di posisi itu — coba lepas & taruh ulang."
        );
      }
    } else {
      soundManager.play("click");
    }
  };

  const handleRandomizeSetup = () => {
    soundManager.play("reveal");
    const { ships, mines } = generateRandomFleetAndMines();
    setDraftShips(ships);
    setDraftMines(mines);
    setSetupHint(null);
  };

  const executeRadarAction = (row: number, col: number) => {
    if (view.phase !== "BATTLE" || !isMyTurn) return;

    if (activeSkill === "SONAR_PING") {
      onAction({ type: "USE_SONAR", centerRow: row, centerCol: col });
      setActiveSkill("NONE");
      setAimCoord(null);
      return;
    }
    if (activeSkill === "CROSS_STRIKE") {
      onAction({ type: "USE_CROSS_STRIKE", row, col });
      setActiveSkill("NONE");
      setAimCoord(null);
      return;
    }
    if (myShotMap.has(coordKey(row, col))) return;
    onAction({ type: "FIRE_SHOT", row, col });
    setAimCoord(null);
  };

  const handleRadarCellClick = (row: number, col: number) => {
    if (view.phase !== "BATTLE" || !isMyTurn || activeSkill === "SHIFT_SHIP") {
      return;
    }

    if (activeSkill === "NONE" && myShotMap.has(coordKey(row, col))) {
      return;
    }

    const shouldRequireConfirm =
      confirmShotMode || activeSkill !== "NONE";

    if (shouldRequireConfirm) {
      if (aimCoord && aimCoord.row === row && aimCoord.col === col) {
        executeRadarAction(row, col);
        return;
      }
      soundManager.play("click");
      setAimCoord({ row, col });
      return;
    }

    executeRadarAction(row, col);
  };

  const handleMyBoardClickInBattle = (row: number, col: number) => {
    if (activeSkill !== "SHIFT_SHIP" || !canUseSkill) return;
    const seg = myShipSegmentMap.get(coordKey(row, col));
    if (!seg) return;
    const cells = getShipCells(seg.ship);
    const hasHit = cells.some((c) => {
      const s = incomingShotMap.get(coordKey(c.row, c.col));
      return s && (s.outcome === "HIT" || s.outcome === "SUNK");
    });
    if (hasHit) {
      soundManager.play("wrong");
      return;
    }
    soundManager.play("click");
    setShiftShipId(seg.ship.id);
  };

  const handleShiftDirection = (direction: ShiftDirection) => {
    if (!shiftShipId || !canUseSkill) return;
    onAction({ type: "USE_SHIFT_SHIP", shipId: shiftShipId, direction });
    setActiveSkill("NONE");
    setShiftShipId(null);
  };

  const setupReadyToLock =
    draftShips.length === BATTLESHIP_FLEET.length &&
    draftMines.length === BATTLESHIP_MINE_COUNT;

  const myHitsLanded = view.myShots.filter(
    (s) => s.outcome === "HIT" || s.outcome === "SUNK"
  ).length;
  const accuracy =
    view.myShots.length > 0
      ? Math.round((myHitsLanded / view.myShots.length) * 100)
      : 0;

  const opponentSunkIds = view.opponentSunkShips.map((s) => s.id);
  const activeShipSpec =
    setupTool.kind === "SHIP"
      ? BATTLESHIP_FLEET.find((f) => f.id === setupTool.shipId)
      : null;

  const radarCard = (
    <div className="rounded-xl border border-white/12 bg-[#0e161d] p-3 sm:p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#ebe5d8]">
            Radar Serangan ({opponent?.name ?? "Lawan"})
          </h3>
          <p className="text-[11px] text-[#9c9689]">
            {view.phase === "MATCH_END"
              ? "Seluruh kapal & ranjau lawan terbuka"
              : activeSkill === "SONAR_PING"
                ? "Mode Sonar 3×3: pilih titik tengah pindaian"
                : activeSkill === "CROSS_STRIKE"
                  ? "Mode Cross Strike (+): pilih titik pusat serangan"
                  : activeSkill === "SHIFT_SHIP"
                    ? "Mode Geser Kapal aktif di papan Armada Saya"
                    : isMyTurn
                      ? confirmShotMode
                        ? "Ketuk petak untuk membidik, lalu tekan Tembak"
                        : "Klik petak untuk langsung menembak"
                      : `Menunggu ${opponent?.name ?? "lawan"} menembak...`}
          </p>
        </div>

        {view.phase === "BATTLE" && (
          <button
            type="button"
            onClick={() => {
              setConfirmShotMode((v) => !v);
              setAimCoord(null);
            }}
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
              confirmShotMode
                ? "border-[#38bdf8]/45 bg-[#38bdf8]/15 text-[#7dd3fc]"
                : "border-white/15 bg-white/5 text-[#9c9689] hover:text-[#ebe5d8]"
            }`}
            title="Mode bidik mencegah salah pencet di layar sentuh"
          >
            <Target className="h-3 w-3" />
            {confirmShotMode ? "Bidik: ON" : "1-Tap"}
          </button>
        )}
      </div>

      <SeaGrid
        onMouseLeave={() => setRadarHover(null)}
        renderCell={(r, c) => {
          const k = coordKey(r, c);
          const shot = myShotMap.get(k);
          const revealedSeg = revealedShipSegmentMap.get(k);
          const revealedMine = revealedMineSet.has(k);
          const isPreview = radarPreviewKeys.has(k);
          const isAimCenter =
            aimCoord !== null && aimCoord.row === r && aimCoord.col === c;
          const inSonarScan = sonarResultKeys.has(k);
          const isLatestShot =
            shot !== undefined && shot.nonce === latestMyShotNonce;

          const clickable =
            view.phase === "BATTLE" &&
            isMyTurn &&
            activeSkill !== "SHIFT_SHIP" &&
            (activeSkill !== "NONE" || !shot);

          const shapeClass = revealedSeg
            ? getShipSegmentRadiusClass(revealedSeg)
            : "rounded-[3px]";

          return (
            <button
              key={k}
              type="button"
              disabled={!clickable}
              onMouseEnter={() => setRadarHover({ row: r, col: c })}
              onClick={() => handleRadarCellClick(r, c)}
              aria-label={`Radar ${formatCoordLabel(r, c)}`}
              className={`relative flex aspect-square items-center justify-center border transition-all ${shapeClass} ${
                isAimCenter
                  ? "ring-2 ring-[#facc15] ring-offset-1 ring-offset-[#0e161d] z-10"
                  : isLatestShot
                    ? "ring-2 ring-amber-300/80 z-10"
                    : ""
              } ${
                shot?.outcome === "SUNK"
                  ? "border-rose-400 bg-rose-700/65 text-white"
                  : shot?.outcome === "HIT"
                    ? "border-rose-400 bg-rose-500/45 text-rose-100"
                    : shot?.outcome === "MINE_HIT"
                      ? "border-amber-400 bg-amber-500/40 text-amber-200"
                      : shot?.outcome === "MISS"
                        ? "border-white/10 bg-[#0b141c] text-sky-300/60"
                        : revealedSeg
                          ? "border-[#38bdf8]/65 bg-[#19445a] text-[#bae6fd]"
                          : revealedMine
                            ? "border-amber-400/65 bg-amber-500/20 text-amber-300"
                            : isPreview
                              ? activeSkill === "SONAR_PING"
                                ? "border-[#38bdf8] bg-[#38bdf8]/30 cursor-crosshair"
                                : "border-[#f97316] bg-[#f97316]/35 cursor-crosshair"
                              : inSonarScan
                                ? "border-sky-400/45 bg-sky-500/15"
                                : clickable
                                  ? "border-white/12 bg-[#102332] hover:bg-[#19384f] cursor-crosshair"
                                  : "border-white/10 bg-[#102230]"
              }`}
            >
              {shot?.outcome === "SUNK" ? (
                <Skull className="h-3.5 w-3.5" />
              ) : shot?.outcome === "HIT" ? (
                <Flame className="h-3.5 w-3.5" />
              ) : shot?.outcome === "MINE_HIT" || revealedMine ? (
                <Bomb className="h-3.5 w-3.5" />
              ) : shot?.outcome === "MISS" ? (
                <span className="h-1.5 w-1.5 rounded-full bg-sky-300/65" />
              ) : revealedSeg ? (
                <span className="text-[8px] font-bold">
                  {revealedSeg.shortName}
                </span>
              ) : isAimCenter ? (
                <Crosshair className="h-3.5 w-3.5 text-[#facc15]" />
              ) : null}
            </button>
          );
        }}
      />

      {/* Thumb-Zone Target Confirmation Bar */}
      {view.phase === "BATTLE" && isMyTurn && activeSkill !== "SHIFT_SHIP" && (
        <div className="mt-3">
          {aimCoord ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#facc15]/40 bg-[#1a1810] p-2">
              <button
                type="button"
                onClick={() => executeRadarAction(aimCoord.row, aimCoord.col)}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                  activeSkill === "SONAR_PING"
                    ? "bg-[#38bdf8] text-[#08131c] hover:bg-[#60ccf9]"
                    : activeSkill === "CROSS_STRIKE"
                      ? "bg-[#f97316] text-[#111210] hover:bg-[#fb923c]"
                      : "bg-[#facc15] text-[#111210] hover:bg-[#fde047]"
                }`}
              >
                {activeSkill === "SONAR_PING" ? (
                  <>
                    <Radar className="h-4 w-4" />
                    SCAN SONAR {formatCoordLabel(aimCoord.row, aimCoord.col)}
                  </>
                ) : activeSkill === "CROSS_STRIKE" ? (
                  <>
                    <Crosshair className="h-4 w-4" />
                    CROSS STRIKE {formatCoordLabel(aimCoord.row, aimCoord.col)}
                  </>
                ) : (
                  <>
                    <Target className="h-4 w-4" />
                    TEMBAK {formatCoordLabel(aimCoord.row, aimCoord.col)}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setAimCoord(null)}
                className="flex min-h-[44px] items-center justify-center rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-[#9c9689] hover:text-[#ebe5d8] cursor-pointer"
                aria-label="Batal bidik"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (confirmShotMode || activeSkill !== "NONE") && (
            <div className="rounded-lg border border-white/8 bg-[#0b1116] px-3 py-2 text-center text-[11px] text-[#9c9689]">
              {activeSkill === "SONAR_PING"
                ? "Ketuk petak di radar untuk melihat area pindaian 3×3"
                : activeSkill === "CROSS_STRIKE"
                  ? "Ketuk petak di radar untuk melihat pola tembakan (+)"
                  : "Ketuk petak di radar untuk mengunci koordinat tembakan"}
            </div>
          )}
        </div>
      )}
    </div>
  );

  const fleetCard = (
    <div className="rounded-xl border border-white/12 bg-[#0e161d] p-3 sm:p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#ebe5d8]">
            Armada Saya ({me.name})
          </h3>
          <p className="text-[11px] text-[#9c9689]">
            {activeSkill === "SHIFT_SHIP"
              ? "Ketuk kapalmu yang belum terkena tembakan untuk digeser"
              : "Posisi kapal, ranjau, & tembakan masuk"}
          </p>
        </div>
      </div>

      <SeaGrid
        renderCell={(r, c) => {
          const k = coordKey(r, c);
          const seg = myShipSegmentMap.get(k);
          const isMine = placedMineSet.has(k);
          const incoming = incomingShotMap.get(k);
          const isShiftTarget = seg && shiftShipId === seg.ship.id;
          const shiftClickable =
            activeSkill === "SHIFT_SHIP" && Boolean(seg) && canUseSkill;
          const isLatestIncoming =
            incoming !== undefined && incoming.nonce === latestIncomingNonce;

          const shapeClass = seg
            ? getShipSegmentRadiusClass(seg)
            : "rounded-[3px]";

          return (
            <button
              key={k}
              type="button"
              disabled={!shiftClickable}
              onClick={() => handleMyBoardClickInBattle(r, c)}
              aria-label={`Armada ${formatCoordLabel(r, c)}`}
              className={`relative flex aspect-square items-center justify-center border transition-colors ${shapeClass} ${
                isLatestIncoming ? "ring-2 ring-amber-300/85 z-10" : ""
              } ${
                incoming?.outcome === "SUNK"
                  ? "border-rose-400 bg-rose-700/65 text-white"
                  : incoming?.outcome === "HIT"
                    ? incoming.isRicochet
                      ? "border-amber-400 bg-rose-600/55 text-amber-200"
                      : "border-rose-400 bg-rose-500/45 text-rose-100"
                    : incoming?.outcome === "MINE_HIT"
                      ? "border-amber-400 bg-amber-500/40 text-amber-200"
                      : incoming?.outcome === "MISS"
                        ? "border-white/10 bg-[#0b141c] text-sky-300/60"
                        : isShiftTarget
                          ? "border-emerald-300 bg-emerald-500/35 ring-2 ring-emerald-300 z-10"
                          : seg
                            ? `border-[#38bdf8]/70 bg-[#1a4358] text-[#bae6fd] ${
                                shiftClickable
                                  ? "cursor-pointer hover:bg-[#235873]"
                                  : ""
                              }`
                            : isMine
                              ? "border-amber-400/70 bg-amber-500/20 text-amber-300"
                              : "border-white/10 bg-[#102230]"
              }`}
            >
              {incoming?.outcome === "SUNK" ? (
                <Skull className="h-3.5 w-3.5" />
              ) : incoming?.outcome === "HIT" ? (
                <Flame className="h-3.5 w-3.5" />
              ) : isMine ? (
                <Bomb className="h-3.5 w-3.5" />
              ) : incoming?.outcome === "MISS" ? (
                <span className="h-1.5 w-1.5 rounded-full bg-sky-300/65" />
              ) : seg ? (
                <span className="text-[8px] font-bold">{seg.shortName}</span>
              ) : null}
            </button>
          );
        }}
      />

      {/* Contextual Shift Direction Controls directly beneath Armada Saya */}
      {view.phase === "BATTLE" && activeSkill === "SHIFT_SHIP" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3 py-2.5 text-xs">
          <span className="font-medium text-emerald-200">
            {shiftShipId
              ? `Geser ${
                  BATTLESHIP_FLEET.find((s) => s.id === shiftShipId)?.name
                } 1 petak ke:`
              : "Ketuk kapalmu yang masih utuh di papan di atas."}
          </span>
          <div className="flex items-center gap-1.5">
            {shiftShipId &&
              (
                [
                  ["UP", ArrowUp, "Atas"],
                  ["DOWN", ArrowDown, "Bawah"],
                  ["LEFT", ArrowLeft, "Kiri"],
                  ["RIGHT", ArrowRight, "Kanan"],
                ] as const
              ).map(([dir, Icon, label]) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => handleShiftDirection(dir)}
                  aria-label={`Geser ${label}`}
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-emerald-400/50 bg-[#0d1f18] p-2 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            <button
              type="button"
              onClick={() => {
                setActiveSkill("NONE");
                setShiftShipId(null);
              }}
              className="min-h-[38px] rounded-lg border border-white/15 bg-black/30 px-2.5 text-[11px] text-[#cfc8ba] hover:text-white cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-5 sm:py-6">
      <div className="space-y-3.5">
        {/* Top Battle Status & Fleet Tracker */}
        <div className="rounded-xl border border-white/12 bg-[#14171a] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                    view.phase === "SETUP_FLEET"
                      ? "bg-[#38bdf8]/20 text-[#7dd3fc]"
                      : view.phase === "BATTLE"
                        ? isMyTurn
                          ? view.shotsUsedThisTurn > 0
                            ? "bg-amber-400/20 text-amber-300"
                            : "bg-emerald-500/20 text-emerald-300"
                          : "bg-white/10 text-[#9c9689]"
                        : "bg-[#d4a24c]/20 text-[#d4a24c]"
                  }`}
                >
                  {view.phase === "SETUP_FLEET"
                    ? "Fase 1 • Susun Armada"
                    : view.phase === "BATTLE"
                      ? isMyTurn
                        ? view.shotsUsedThisTurn > 0
                          ? "Bonus Tembakan (+1 Hit-Streak!)"
                          : "Giliranmu"
                        : `Giliran ${opponent?.name ?? "Lawan"}`
                      : "Pertempuran Selesai"}
                </span>

                <button
                  type="button"
                  onClick={() => setShowRules((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#9c9689] hover:text-[#ebe5d8] cursor-pointer"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>{showRules ? "Tutup Info" : "Aturan"}</span>
                </button>
              </div>

              {view.lastBanner && (
                <p className="mt-1.5 text-xs font-medium text-[#ebe5d8]">
                  {view.lastBanner}
                </p>
              )}
            </div>

            {view.phase !== "SETUP_FLEET" && (
              <div className="flex w-full flex-col gap-1.5 sm:w-auto sm:min-w-[340px]">
                <FleetStatusStrip
                  label={`Lawan (${opponent?.name ?? "Musuh"})`}
                  sunkShipIds={opponentSunkIds}
                  tone="opponent"
                />
                <FleetStatusStrip
                  label={`Kita (${me.name})`}
                  sunkShipIds={view.mySunkShipIds}
                  tone="self"
                />
              </div>
            )}
          </div>

          {showRules && (
            <div className="mt-3 grid gap-2 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-[#9c9689] sm:grid-cols-3">
              <div>
                <strong className="text-[#ebe5d8]">Hit-Streak (Maks 2×):</strong>{" "}
                Jika tembakan pertama mengenai kapal (HIT/SUNK), kamu mendapat 1
                tembakan bonus di giliran yang sama.
              </div>
              <div>
                <strong className="text-amber-300">2 Ranjau Laut:</strong> Jika
                lawan menembak ranjaumu, 1 petak kapal lawan ikut meledak acak &amp;
                gilirannya langsung habis.
              </div>
              <div>
                <strong className="text-[#7dd3fc]">3 Skill (1×/Match):</strong>{" "}
                Dipakai di awal giliran (sebelum menembak) selama kapal pemiliknya
                masih hidup (IND/SLM/PRS).
              </div>
            </div>
          )}
        </div>

        {/* PHASE: SETUP_FLEET (Mobile: Grid First, Dock Below; Desktop: Dock Left, Grid Right) */}
        {view.phase === "SETUP_FLEET" && (
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Grid Panel */}
            <div className="order-1 rounded-xl border border-white/12 bg-[#0e161d] p-3 sm:p-4 lg:order-2 lg:col-span-7">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#ebe5d8]">
                  {setupTool.kind === "MINE"
                    ? `Pasang Ranjau (${draftMines.length}/${BATTLESHIP_MINE_COUNT})`
                    : `Taruh ${activeShipSpec?.name ?? "Kapal"} (${
                        activeShipSpec?.size ?? 0
                      } petak • ${orientation === "H" ? "Mendatar" : "Tegak"})`}
                </p>
                <span className="text-[11px] text-[#9c9689]">
                  Tap petak untuk taruh / pilih kapal
                </span>
              </div>

              <SeaGrid
                onMouseLeave={() => setHoverCell(null)}
                renderCell={(r, c) => {
                  const k = coordKey(r, c);
                  const seg = myShipSegmentMap.get(k);
                  const isMine = placedMineSet.has(k);
                  const isPreview = setupPreview.keys.has(k);
                  const isActiveSelectedShip =
                    seg &&
                    setupTool.kind === "SHIP" &&
                    setupTool.shipId === seg.ship.id;

                  const shapeClass = seg
                    ? getShipSegmentRadiusClass(seg)
                    : "rounded-[3px]";

                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={view.myFleetLocked}
                      onMouseEnter={() => setHoverCell({ row: r, col: c })}
                      onClick={() => handleSetupCellClick(r, c)}
                      aria-label={`Setup ${formatCoordLabel(r, c)}`}
                      className={`relative flex aspect-square items-center justify-center border text-[10px] font-bold transition-colors ${shapeClass} ${
                        isActiveSelectedShip
                          ? "ring-2 ring-[#facc15] z-10"
                          : ""
                      } ${
                        isPreview
                          ? setupPreview.valid
                            ? "border-emerald-300 bg-emerald-500/35"
                            : "border-rose-400 bg-rose-500/35"
                          : seg
                            ? "border-[#38bdf8]/75 bg-[#1a4358] text-[#bae6fd]"
                            : isMine
                              ? "border-amber-400/75 bg-amber-500/25 text-amber-300"
                              : "border-white/10 bg-[#102230] hover:bg-[#173245]"
                      }`}
                    >
                      {isMine ? (
                        <Bomb className="h-3.5 w-3.5" />
                      ) : seg ? (
                        <span className="text-[9px]">{seg.shortName}</span>
                      ) : null}
                    </button>
                  );
                }}
              />

              {/* Contextual Ship Bar or Hint directly under Grid */}
              <div className="mt-2.5 min-h-[38px]">
                {setupHint ? (
                  <div className="rounded-lg border border-amber-400/35 bg-amber-500/12 px-3 py-2 text-center text-xs font-medium text-amber-200">
                    {setupHint}
                  </div>
                ) : selectedPlacedShip && !view.myFleetLocked ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#38bdf8]/35 bg-[#102430] px-3 py-1.5">
                    <span className="text-xs font-medium text-[#bae6fd]">
                      {activeShipSpec?.name} terpasang
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleRotateInPlaceOrToggle}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[#38bdf8]/40 bg-[#0d1c26] px-2.5 text-[11px] font-semibold text-[#7dd3fc] hover:bg-[#163142] cursor-pointer"
                      >
                        <RotateCw className="h-3 w-3" />
                        Putar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.play("click");
                          setDraftShips((prev) =>
                            prev.filter((s) => s.id !== selectedPlacedShip.id)
                          );
                        }}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded border border-rose-400/40 bg-rose-950/40 px-2.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-900/50 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        Lepas
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-white/8 bg-[#0b1116] px-3 py-2 text-center text-[11px] text-[#9c9689]">
                    Tip: Tap tombol <strong>Acak</strong> di bawah jika ingin
                    penempatan instan.
                  </div>
                )}
              </div>
            </div>

            {/* Dock & Controls Panel */}
            <div className="order-2 space-y-3 rounded-xl border border-white/12 bg-[#14171a] p-3.5 sm:p-4 lg:order-1 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#ebe5d8]">
                  Pilih Kapal &amp; Ranjau
                </h3>
                <button
                  type="button"
                  disabled={view.myFleetLocked}
                  onClick={handleRotateInPlaceOrToggle}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#ebe5d8] hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5 text-[#38bdf8]" />
                  {orientation === "H" ? "Horizontal (→)" : "Vertikal (↓)"}
                </button>
              </div>

              {/* Compact 2-column chip dock on mobile, 1-col or 2-col on desktop */}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-2">
                {BATTLESHIP_FLEET.map((spec) => {
                  const placed = draftShips.some((s) => s.id === spec.id);
                  const active =
                    setupTool.kind === "SHIP" && setupTool.shipId === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      disabled={view.myFleetLocked}
                      onClick={() =>
                        setSetupTool({ kind: "SHIP", shipId: spec.id })
                      }
                      className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#38bdf8] bg-[#102430]"
                          : placed
                            ? "border-emerald-500/40 bg-emerald-500/10"
                            : "border-white/10 bg-[#101214] hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-bold text-[#ebe5d8]">
                          {spec.name}
                        </span>
                        {placed && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        )}
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-1">
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: spec.size }).map((_, i) => (
                            <span
                              key={i}
                              className={`h-2 w-2 rounded-[2px] ${
                                placed ? "bg-emerald-400" : "bg-white/30"
                              }`}
                            />
                          ))}
                        </div>
                        {spec.skillName && (
                          <span className="truncate text-[9px] font-medium text-[#38bdf8]">
                            {spec.skillName}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={view.myFleetLocked}
                  onClick={() => setSetupTool({ kind: "MINE" })}
                  className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    setupTool.kind === "MINE"
                      ? "border-amber-400 bg-amber-500/15"
                      : draftMines.length === BATTLESHIP_MINE_COUNT
                        ? "border-emerald-500/40 bg-emerald-500/10"
                        : "border-white/10 bg-[#101214] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#ebe5d8]">
                      <Bomb className="h-3.5 w-3.5 text-amber-400" />
                      Ranjau
                    </span>
                    <span className="font-mono-tabular text-[11px] font-bold text-amber-300">
                      {draftMines.length}/{BATTLESHIP_MINE_COUNT}
                    </span>
                  </div>
                  <p className="mt-1 text-[9px] text-[#9c9689]">
                    Ledak balik 1 sel lawan
                  </p>
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={view.myFleetLocked}
                  onClick={handleRandomizeSetup}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-[#ebe5d8] hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5 text-[#38bdf8]" />
                  Acak Semua
                </button>
                <button
                  type="button"
                  disabled={view.myFleetLocked}
                  onClick={() => {
                    setDraftShips([]);
                    setDraftMines([]);
                    setSetupTool({ kind: "SHIP", shipId: "carrier" });
                    setSetupHint(null);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-[#cfc8ba] hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              <button
                type="button"
                disabled={view.myFleetLocked || !setupReadyToLock}
                onClick={() =>
                  onAction({
                    type: "LOCK_FLEET",
                    ships: draftShips,
                    mines: draftMines,
                  })
                }
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#38bdf8] px-4 py-2 text-sm font-bold text-[#0b1218] hover:bg-[#60ccf9] disabled:opacity-45 cursor-pointer"
              >
                <Lock className="h-4 w-4" />
                {view.myFleetLocked
                  ? view.opponentFleetLocked
                    ? "Memulai pertempuran..."
                    : "✓ Armada Terkunci • Menunggu lawan..."
                  : setupReadyToLock
                    ? "Kunci Formasi & Siap Tempur"
                    : `Lengkapi ${
                        BATTLESHIP_FLEET.length - draftShips.length
                      } kapal & ${
                        BATTLESHIP_MINE_COUNT - draftMines.length
                      } ranjau`}
              </button>
            </div>
          </div>
        )}

        {/* PHASE: BATTLE & MATCH_END */}
        {(view.phase === "BATTLE" || view.phase === "MATCH_END") && (
          <>
            {view.phase === "BATTLE" && (
              <div className="rounded-xl border border-white/12 bg-[#14171a] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#d4a24c]">
                    SKILL AKTIF (1×/Match • Awal Giliran)
                  </span>

                  <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto">
                    <button
                      type="button"
                      disabled={
                        !canUseSkill ||
                        view.skills.SONAR_PING.used ||
                        !view.skills.SONAR_PING.shipAlive
                      }
                      onClick={() => {
                        setAimCoord(null);
                        setMobileTab("RADAR");
                        setActiveSkill((s) =>
                          s === "SONAR_PING" ? "NONE" : "SONAR_PING"
                        );
                      }}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        activeSkill === "SONAR_PING"
                          ? "border-[#38bdf8] bg-[#38bdf8]/25 text-[#e0f2fe]"
                          : "border-white/15 bg-white/5 text-[#ebe5d8] disabled:opacity-35"
                      }`}
                    >
                      <Radar className="h-3.5 w-3.5 shrink-0 text-[#38bdf8]" />
                      <span className="truncate">
                        Sonar 3×3
                        {!view.skills.SONAR_PING.shipAlive
                          ? " (✕)"
                          : view.skills.SONAR_PING.used
                            ? " (✓)"
                            : ""}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        !canUseSkill ||
                        view.skills.CROSS_STRIKE.used ||
                        !view.skills.CROSS_STRIKE.shipAlive
                      }
                      onClick={() => {
                        setAimCoord(null);
                        setMobileTab("RADAR");
                        setActiveSkill((s) =>
                          s === "CROSS_STRIKE" ? "NONE" : "CROSS_STRIKE"
                        );
                      }}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        activeSkill === "CROSS_STRIKE"
                          ? "border-[#f97316] bg-[#f97316]/25 text-[#ffedd5]"
                          : "border-white/15 bg-white/5 text-[#ebe5d8] disabled:opacity-35"
                      }`}
                    >
                      <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#f97316]" />
                      <span className="truncate">
                        Cross (+)
                        {!view.skills.CROSS_STRIKE.shipAlive
                          ? " (✕)"
                          : view.skills.CROSS_STRIKE.used
                            ? " (✓)"
                            : ""}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        !canUseSkill ||
                        view.skills.SHIFT_SHIP.used ||
                        !view.skills.SHIFT_SHIP.shipAlive
                      }
                      onClick={() => {
                        setAimCoord(null);
                        setShiftShipId(null);
                        setActiveSkill((s) => {
                          const next =
                            s === "SHIFT_SHIP" ? "NONE" : "SHIFT_SHIP";
                          if (next === "SHIFT_SHIP") {
                            setMobileTab("FLEET");
                          }
                          return next;
                        });
                      }}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        activeSkill === "SHIFT_SHIP"
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                          : "border-white/15 bg-white/5 text-[#ebe5d8] disabled:opacity-35"
                      }`}
                    >
                      <Anchor className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span className="truncate">
                        Geser
                        {!view.skills.SHIFT_SHIP.shipAlive
                          ? " (✕)"
                          : view.skills.SHIFT_SHIP.used
                            ? " (✓)"
                            : ""}
                      </span>
                    </button>
                  </div>
                </div>

                {view.lastSonarResult && (
                  <p className="mt-2 text-xs text-[#7dd3fc]">
                    📡 Hasil Sonar terakhir di{" "}
                    <strong>
                      {formatCoordLabel(
                        view.lastSonarResult.centerRow,
                        view.lastSonarResult.centerCol
                      )}
                    </strong>
                    : {view.lastSonarResult.detectedShipCells} sel kapal •{" "}
                    {view.lastSonarResult.detectedMines} ranjau.
                  </p>
                )}
              </div>
            )}

            {view.phase === "MATCH_END" && (
              <m.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3 rounded-xl border border-[#d4a24c]/45 bg-[#14171a] p-5 text-center"
              >
                <div className="flex flex-col items-center gap-1.5">
                  {view.winnerId === me.id ? (
                    <Trophy className="h-8 w-8 text-[#d4a24c]" />
                  ) : (
                    <Shield className="h-8 w-8 text-[#9c9689]" />
                  )}
                  <h2 className="font-display text-2xl text-[#ebe5d8] sm:text-3xl">
                    {view.winnerId === me.id
                      ? "Kemenangan Armada!"
                      : `${opponent?.name ?? "Lawan"} Menang!`}
                  </h2>
                  <p className="text-xs text-[#9c9689]">
                    Akurasi tembakanmu: {accuracy}% ({myHitsLanded}/
                    {view.myShots.length} tembakan)
                  </p>
                  {room.customStake && (
                    <p className="text-xs font-medium text-[#d4a24c]">
                      Taruhan: {room.customStake}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSetReady(!me.ready)}
                    className={`min-h-[42px] rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer ${
                      me.ready
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                        : "border-white/20 bg-[#171a1d] text-[#ebe5d8]"
                    }`}
                  >
                    {me.ready ? "✓ Siap" : "Main Lagi"}
                  </button>
                  <button
                    type="button"
                    onClick={onStartMatch}
                    disabled={!bothReady}
                    className="min-h-[42px] rounded-lg bg-[#38bdf8] px-4 py-2 text-xs font-bold text-[#0b1218] disabled:opacity-35 cursor-pointer"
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
              </m.div>
            )}

            {/* Mobile Tab Bar (< lg) */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/12 bg-[#121518] p-1 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileTab("RADAR")}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                  mobileTab === "RADAR"
                    ? "bg-[#1a3447] text-[#e0f2fe] shadow-xs"
                    : "text-[#9c9689] hover:text-[#ebe5d8]"
                }`}
              >
                <Crosshair className="h-3.5 w-3.5 text-[#38bdf8]" />
                <span>Radar Serang ({view.opponentAliveShipsCount}/5)</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileTab("FLEET")}
                className={`relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                  mobileTab === "FLEET"
                    ? "bg-[#1a3447] text-[#e0f2fe] shadow-xs"
                    : "text-[#9c9689] hover:text-[#ebe5d8]"
                }`}
              >
                <Shield className="h-3.5 w-3.5 text-emerald-400" />
                <span>Armada Saya ({view.myAliveShipsCount}/5)</span>
                {fleetAlertDot && (
                  <span className="h-2 w-2 rounded-full bg-rose-400 animate-pulse" />
                )}
              </button>
            </div>

            {/* Dual Grids: Tabbed on mobile, Side-by-side on desktop */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className={mobileTab === "RADAR" ? "block" : "hidden lg:block"}>
                {radarCard}
              </div>
              <div className={mobileTab === "FLEET" ? "block" : "hidden lg:block"}>
                {fleetCard}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import type { GameMeta } from "@arcade-hub/shared";
import type { IGameEngine } from "./IGameEngine.ts";
import { abc5DasarEngine } from "./Abc5DasarEngine.ts";
import { battleshipEngine } from "./BattleshipEngine.ts";
import { blackjackEngine } from "./BlackjackEngine.ts";
import { blockableEngine } from "./BlockableEngine.ts";
import { brankasTerkutukEngine } from "./BrankasTerkutukEngine.ts";
import { cabutJokerEngine } from "./CabutJokerEngine.ts";
import { dotsAndBoxesEngine } from "./DotsAndBoxesEngine.ts";
import { haikyuuDraftEngine } from "./HaikyuuDraftEngine.ts";
import { liarsDeckEngine } from "./LiarsDeckEngine.ts";
import { mastermindEngine } from "./MastermindEngine.ts";
import { memoryDuelEngine } from "./MemoryDuelEngine.ts";
import { susun4Engine } from "./Susun4Engine.ts";
import { tebakKarakterEngine } from "./TebakKarakterEngine.ts";
import { tebakKataEngine } from "./TebakKataEngine.ts";
import { tepokNyamukEngine } from "./TepokNyamukEngine.ts";
import { ularTanggaEngine } from "./UlarTanggaEngine.ts";
import { unoNoMercyEngine } from "./UnoNoMercyEngine.ts";

const engines = new Map<string, IGameEngine<any, any, any>>([
  [abc5DasarEngine.id, abc5DasarEngine],
  [battleshipEngine.id, battleshipEngine],
  [blackjackEngine.id, blackjackEngine],
  [blockableEngine.id, blockableEngine],
  [brankasTerkutukEngine.id, brankasTerkutukEngine],
  [cabutJokerEngine.id, cabutJokerEngine],
  [dotsAndBoxesEngine.id, dotsAndBoxesEngine],
  [haikyuuDraftEngine.id, haikyuuDraftEngine],
  [liarsDeckEngine.id, liarsDeckEngine],
  [mastermindEngine.id, mastermindEngine],
  [memoryDuelEngine.id, memoryDuelEngine],
  [tebakKataEngine.id, tebakKataEngine],
  [tebakKarakterEngine.id, tebakKarakterEngine],
  [tepokNyamukEngine.id, tepokNyamukEngine],
  [susun4Engine.id, susun4Engine],
  [ularTanggaEngine.id, ularTanggaEngine],
  [unoNoMercyEngine.id, unoNoMercyEngine],
]);

export function getEngine(gameId: string): IGameEngine<any, any, any> | undefined {
  return engines.get(gameId);
}

export const GAME_CATALOG: GameMeta[] = Array.from(engines.values()).map((engine) => ({
  id: engine.id,
  name: engine.name,
  tagline: engine.tagline,
  minPlayers: engine.minPlayers,
  maxPlayers: engine.maxPlayers,
}));

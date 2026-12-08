export type HairStyle =
  | "short"
  | "spiky"
  | "curly"
  | "bob"
  | "long"
  | "bun"
  | "ponytail"
  | "pigtails"
  | "bald"
  | "sidepart"
  | "afro";

export type Headwear =
  | "none"
  | "cap"
  | "beanie"
  | "beret"
  | "headband"
  | "hijab"
  | "bucket"
  | "headphones";

export type Eyewear = "none" | "round" | "square" | "sunglasses" | "catEye";

export type FacialHair = "none" | "mustache" | "goatee" | "beard";

export type CharacterExpression =
  | "smile"
  | "laugh"
  | "smirk"
  | "surprised"
  | "chill"
  | "wink";

export type CharacterAccessory =
  | "none"
  | "earrings"
  | "freckles"
  | "blush"
  | "scarf"
  | "bowtie"
  | "bandaid"
  | "necklace";

export type ShirtStyle = "tshirt" | "hoodie" | "collar" | "striped" | "vest";

export interface TebakKarakterCharacter {
  id: string;
  name: string;
  bg: string;
  skin: string;
  hairStyle: HairStyle;
  hairColor: string;
  headwear: Headwear;
  headwearColor?: string;
  eyewear: Eyewear;
  facialHair: FacialHair;
  expression: CharacterExpression;
  accessory: CharacterAccessory;
  shirtStyle: ShirtStyle;
  shirtColor: string;
}

export const TEBAK_KARAKTER_ROSTER: readonly TebakKarakterCharacter[] = [
  {
    id: "adit",
    name: "Adit",
    bg: "#2b4238",
    skin: "#d8a57d",
    hairStyle: "short",
    hairColor: "#1f1d1c",
    headwear: "cap",
    headwearColor: "#d9483b",
    eyewear: "none",
    facialHair: "none",
    expression: "smirk",
    accessory: "bandaid",
    shirtStyle: "hoodie",
    shirtColor: "#3d6b52",
  },
  {
    id: "bela",
    name: "Bela",
    bg: "#4a323c",
    skin: "#f2cbb0",
    hairStyle: "long",
    hairColor: "#5c3924",
    headwear: "none",
    eyewear: "round",
    facialHair: "none",
    expression: "smile",
    accessory: "blush",
    shirtStyle: "collar",
    shirtColor: "#d49b3d",
  },
  {
    id: "candra",
    name: "Candra",
    bg: "#2f394a",
    skin: "#b87f58",
    hairStyle: "bald",
    hairColor: "#262322",
    headwear: "none",
    eyewear: "round",
    facialHair: "beard",
    expression: "chill",
    accessory: "bowtie",
    shirtStyle: "vest",
    shirtColor: "#8c3340",
  },
  {
    id: "dina",
    name: "Dina",
    bg: "#423e2b",
    skin: "#e5b592",
    hairStyle: "bob",
    hairColor: "#1f1d1c",
    headwear: "beret",
    headwearColor: "#c84650",
    eyewear: "catEye",
    facialHair: "none",
    expression: "wink",
    accessory: "earrings",
    shirtStyle: "striped",
    shirtColor: "#2e6b58",
  },
  {
    id: "eko",
    name: "Eko",
    bg: "#26404d",
    skin: "#f3cdb0",
    hairStyle: "spiky",
    hairColor: "#c25429",
    headwear: "none",
    eyewear: "none",
    facialHair: "goatee",
    expression: "laugh",
    accessory: "freckles",
    shirtStyle: "tshirt",
    shirtColor: "#385b87",
  },
  {
    id: "fira",
    name: "Fira",
    bg: "#4a2e47",
    skin: "#dfb08c",
    hairStyle: "bun",
    hairColor: "#e6bd5c",
    headwear: "none",
    eyewear: "sunglasses",
    facialHair: "none",
    expression: "smirk",
    accessory: "earrings",
    shirtStyle: "vest",
    shirtColor: "#853d78",
  },
  {
    id: "gilang",
    name: "Gilang",
    bg: "#473928",
    skin: "#9c6844",
    hairStyle: "afro",
    hairColor: "#1f1c1b",
    headwear: "none",
    eyewear: "none",
    facialHair: "mustache",
    expression: "laugh",
    accessory: "none",
    shirtStyle: "striped",
    shirtColor: "#c99634",
  },
  {
    id: "hana",
    name: "Hana",
    bg: "#264742",
    skin: "#ecc09d",
    hairStyle: "ponytail",
    hairColor: "#b84f27",
    headwear: "headband",
    headwearColor: "#e6b44c",
    eyewear: "round",
    facialHair: "none",
    expression: "smile",
    accessory: "freckles",
    shirtStyle: "hoodie",
    shirtColor: "#2d7d78",
  },
  {
    id: "ivan",
    name: "Ivan",
    bg: "#313a45",
    skin: "#e8bea0",
    hairStyle: "sidepart",
    hairColor: "#d6d6d2",
    headwear: "none",
    eyewear: "square",
    facialHair: "beard",
    expression: "chill",
    accessory: "none",
    shirtStyle: "collar",
    shirtColor: "#4d5d73",
  },
  {
    id: "jihan",
    name: "Jihan",
    bg: "#4a2e34",
    skin: "#c78e66",
    hairStyle: "curly",
    hairColor: "#472c1c",
    headwear: "none",
    eyewear: "none",
    facialHair: "none",
    expression: "wink",
    accessory: "necklace",
    shirtStyle: "tshirt",
    shirtColor: "#b84f62",
  },
  {
    id: "kiki",
    name: "Kiki",
    bg: "#35334a",
    skin: "#f2cbb0",
    hairStyle: "short",
    hairColor: "#e06792",
    headwear: "beanie",
    headwearColor: "#4d7c8a",
    eyewear: "square",
    facialHair: "none",
    expression: "smirk",
    accessory: "bandaid",
    shirtStyle: "hoodie",
    shirtColor: "#3c4152",
  },
  {
    id: "lutfi",
    name: "Lutfi",
    bg: "#30422d",
    skin: "#cf9970",
    hairStyle: "curly",
    hairColor: "#4a3222",
    headwear: "cap",
    headwearColor: "#3c7a54",
    eyewear: "none",
    facialHair: "mustache",
    expression: "smile",
    accessory: "none",
    shirtStyle: "collar",
    shirtColor: "#6e5a44",
  },
  {
    id: "maya",
    name: "Maya",
    bg: "#2d354d",
    skin: "#d6a17a",
    hairStyle: "long",
    hairColor: "#d6d6d2",
    headwear: "none",
    eyewear: "catEye",
    facialHair: "none",
    expression: "chill",
    accessory: "scarf",
    shirtStyle: "tshirt",
    shirtColor: "#495991",
  },
  {
    id: "nando",
    name: "Nando",
    bg: "#4a3428",
    skin: "#a8704a",
    hairStyle: "bald",
    hairColor: "#242120",
    headwear: "none",
    eyewear: "sunglasses",
    facialHair: "goatee",
    expression: "smirk",
    accessory: "necklace",
    shirtStyle: "tshirt",
    shirtColor: "#b35432",
  },
  {
    id: "olin",
    name: "Olin",
    bg: "#4a3d2b",
    skin: "#f4cfb5",
    hairStyle: "pigtails",
    hairColor: "#e6bd5c",
    headwear: "headband",
    headwearColor: "#d65d49",
    eyewear: "none",
    facialHair: "none",
    expression: "surprised",
    accessory: "blush",
    shirtStyle: "striped",
    shirtColor: "#c96449",
  },
  {
    id: "putra",
    name: "Putra",
    bg: "#3d3a2c",
    skin: "#dfb18b",
    hairStyle: "sidepart",
    hairColor: "#1f1d1c",
    headwear: "headphones",
    headwearColor: "#d4a24c",
    eyewear: "square",
    facialHair: "none",
    expression: "smile",
    accessory: "scarf",
    shirtStyle: "hoodie",
    shirtColor: "#6b5d42",
  },
  {
    id: "qori",
    name: "Qori",
    bg: "#29453a",
    skin: "#915d3c",
    hairStyle: "afro",
    hairColor: "#4a3222",
    headwear: "none",
    eyewear: "round",
    facialHair: "none",
    expression: "chill",
    accessory: "earrings",
    shirtStyle: "vest",
    shirtColor: "#4d8566",
  },
  {
    id: "raka",
    name: "Raka",
    bg: "#28364a",
    skin: "#c9916a",
    hairStyle: "spiky",
    hairColor: "#1f1d1c",
    headwear: "beanie",
    headwearColor: "#b34039",
    eyewear: "none",
    facialHair: "beard",
    expression: "wink",
    accessory: "none",
    shirtStyle: "hoodie",
    shirtColor: "#396199",
  },
  {
    id: "sari",
    name: "Sari",
    bg: "#47352c",
    skin: "#e8b996",
    hairStyle: "bun",
    hairColor: "#1f1d1c",
    headwear: "hijab",
    headwearColor: "#c9684d",
    eyewear: "none",
    facialHair: "none",
    expression: "smile",
    accessory: "blush",
    shirtStyle: "collar",
    shirtColor: "#8f4432",
  },
  {
    id: "tama",
    name: "Tama",
    bg: "#2b3e47",
    skin: "#ecc2a1",
    hairStyle: "long",
    hairColor: "#538fc4",
    headwear: "beret",
    headwearColor: "#e0ab48",
    eyewear: "none",
    facialHair: "mustache",
    expression: "surprised",
    accessory: "bowtie",
    shirtStyle: "vest",
    shirtColor: "#5c733d",
  },
  {
    id: "udin",
    name: "Udin",
    bg: "#3b3626",
    skin: "#c48b62",
    hairStyle: "short",
    hairColor: "#1f1d1c",
    headwear: "bucket",
    headwearColor: "#c49a45",
    eyewear: "sunglasses",
    facialHair: "beard",
    expression: "laugh",
    accessory: "none",
    shirtStyle: "striped",
    shirtColor: "#3c6958",
  },
  {
    id: "vina",
    name: "Vina",
    bg: "#312d47",
    skin: "#f0c7a8",
    hairStyle: "pigtails",
    hairColor: "#9c66cc",
    headwear: "headphones",
    headwearColor: "#e06792",
    eyewear: "none",
    facialHair: "none",
    expression: "wink",
    accessory: "freckles",
    shirtStyle: "tshirt",
    shirtColor: "#5a468c",
  },
  {
    id: "wawan",
    name: "Wawan",
    bg: "#2e4038",
    skin: "#a8704a",
    hairStyle: "bald",
    hairColor: "#d6d6d2",
    headwear: "bucket",
    headwearColor: "#4d7863",
    eyewear: "square",
    facialHair: "mustache",
    expression: "surprised",
    accessory: "scarf",
    shirtStyle: "collar",
    shirtColor: "#7a5338",
  },
  {
    id: "yuni",
    name: "Yuni",
    bg: "#3e2e3d",
    skin: "#dfb08c",
    hairStyle: "bun",
    hairColor: "#1f1d1c",
    headwear: "hijab",
    headwearColor: "#4f7a8a",
    eyewear: "round",
    facialHair: "none",
    expression: "laugh",
    accessory: "necklace",
    shirtStyle: "tshirt",
    shirtColor: "#3b5d6b",
  },
] as const;

export const TEBAK_KARAKTER_BY_ID = new Map<string, TebakKarakterCharacter>(
  TEBAK_KARAKTER_ROSTER.map((c) => [c.id, c])
);

const HAIR_STYLE_LABEL: Record<HairStyle, string> = {
  short: "Rambut pendek",
  spiky: "Rambut jabrik",
  curly: "Rambut keriting",
  bob: "Rambut bob",
  long: "Rambut panjang",
  bun: "Rambut cepol",
  ponytail: "Kuncir kuda",
  pigtails: "Kuncir dua",
  bald: "Botak",
  sidepart: "Belah samping",
  afro: "Rambut afro",
};

const HEADWEAR_LABEL: Record<Headwear, string> = {
  none: "",
  cap: "Topi baseball",
  beanie: "Kupluk",
  beret: "Topi baret",
  headband: "Bando",
  hijab: "Hijab",
  bucket: "Bucket hat",
  headphones: "Headphone",
};

const EYEWEAR_LABEL: Record<Eyewear, string> = {
  none: "",
  round: "Kacamata bulat",
  square: "Kacamata kotak",
  sunglasses: "Kacamata hitam",
  catEye: "Kacamata cat-eye",
};

const FACIAL_HAIR_LABEL: Record<FacialHair, string> = {
  none: "",
  mustache: "Berkumis",
  goatee: "Jenggot dagu",
  beard: "Jenggot penuh",
};

const ACCESSORY_LABEL: Record<CharacterAccessory, string> = {
  none: "",
  earrings: "Anting",
  freckles: "Bintik pipi",
  blush: "Pipi merona",
  scarf: "Syal",
  bowtie: "Dasi kupu-kupu",
  bandaid: "Plester pipi",
  necklace: "Kalung",
};

const SHIRT_STYLE_LABEL: Record<ShirtStyle, string> = {
  tshirt: "Kaos",
  hoodie: "Hoodie",
  collar: "Kemeja berkerah",
  striped: "Baju garis-garis",
  vest: "Rompi / jas",
};

const EXPRESSION_LABEL: Record<CharacterExpression, string> = {
  smile: "Tersenyum",
  laugh: "Tertawa lebar",
  smirk: "Senyum miring",
  surprised: "Terkejut",
  chill: "Santai",
  wink: "Mengedip",
};

export function getCharacterTraitLabels(char: TebakKarakterCharacter): string[] {
  const traits: string[] = [];
  if (char.headwear !== "hijab") {
    traits.push(HAIR_STYLE_LABEL[char.hairStyle]);
  }
  if (char.headwear !== "none") {
    traits.push(HEADWEAR_LABEL[char.headwear]);
  }
  if (char.eyewear !== "none") {
    traits.push(EYEWEAR_LABEL[char.eyewear]);
  }
  if (char.facialHair !== "none") {
    traits.push(FACIAL_HAIR_LABEL[char.facialHair]);
  }
  if (char.accessory !== "none") {
    traits.push(ACCESSORY_LABEL[char.accessory]);
  }
  traits.push(SHIRT_STYLE_LABEL[char.shirtStyle]);
  traits.push(EXPRESSION_LABEL[char.expression]);
  return traits;
}

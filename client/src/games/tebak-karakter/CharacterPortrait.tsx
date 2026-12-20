import { memo } from "react";
import type { TebakKarakterCharacter } from "@arcade-hub/shared";

interface CharacterPortraitProps {
  character: TebakKarakterCharacter;
  className?: string;
}

const LIGHT_HAIR = new Set([
  "#d6d6d2",
  "#e6bd5c",
  "#e06792",
  "#538fc4",
  "#9c66cc",
]);

function getEyebrowColor(hairColor: string, isHijab: boolean): string {
  if (isHijab) return "#241d1a";
  const lower = hairColor.toLowerCase();
  if (LIGHT_HAIR.has(lower)) {
    if (lower === "#d6d6d2") return "#7a7a75";
    if (lower === "#e6bd5c") return "#8c6922";
    return hairColor;
  }
  return hairColor;
}

const portraitDataUriCache = new Map<string, string>();

function buildCharacterPortraitSvg(character: TebakKarakterCharacter): string {
  const {
    bg,
    skin,
    hairStyle,
    hairColor,
    headwear,
    headwearColor = "#c84b3c",
    eyewear,
    facialHair,
    expression,
    accessory,
    shirtStyle,
    shirtColor,
  } = character;

  const isHijab = headwear === "hijab";
  const browColor = getEyebrowColor(hairColor, isHijab);
  const mouthStroke = facialHair === "beard" ? "#f0eadc" : "#241917";

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`,
    `<defs>`,
    `<radialGradient id="g" cx="50%" cy="42%" r="58%">`,
    `<stop offset="0%" stop-color="rgba(255,255,255,0.22)"/>`,
    `<stop offset="62%" stop-color="rgba(255,255,255,0.06)"/>`,
    `<stop offset="100%" stop-color="rgba(0,0,0,0.2)"/>`,
    `</radialGradient>`,
    `<clipPath id="s"><path d="M14 100 C16 78, 31 73, 50 73 C69 73, 84 78, 86 100 Z"/></clipPath>`,
    `</defs>`,
    `<rect width="100" height="100" fill="${bg}"/>`,
    `<rect width="100" height="100" fill="url(#g)"/>`,
  ];

  // Hijab back drape
  if (isHijab) {
    parts.push(
      `<path d="M21 44 C21 16, 79 16, 79 44 L84 96 C70 100, 30 100, 16 96 Z" fill="${headwearColor}"/>`,
      `<path d="M24 58 Q50 82 76 58 L79 86 Q50 96 21 86 Z" fill="rgba(0,0,0,0.16)"/>`
    );
  } else {
    // Back hair layer
    if (hairStyle === "long") {
      parts.push(
        `<path d="M21 44 C19 18, 81 18, 79 44 L82 92 C72 95, 28 95, 18 92 Z" fill="${hairColor}" stroke="rgba(255,255,255,0.1)" stroke-width="0.8"/>`,
        `<path d="M26 56 Q24 72 26 86 M74 56 Q76 72 74 86" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.6" stroke-linecap="round"/>`
      );
    } else if (hairStyle === "bob") {
      parts.push(
        `<path d="M22 44 C22 19, 78 19, 78 44 L79 71 C73 75, 65 74, 62 70 L38 70 C35 74, 27 75, 21 71 Z" fill="${hairColor}" stroke="rgba(255,255,255,0.1)" stroke-width="0.8"/>`
      );
    } else if (hairStyle === "curly") {
      parts.push(
        `<g fill="${hairColor}">`,
        `<circle cx="25" cy="44" r="11.5"/><circle cx="75" cy="44" r="11.5"/>`,
        `<circle cx="24" cy="58" r="10.5"/><circle cx="76" cy="58" r="10.5"/>`,
        `<circle cx="33" cy="26" r="12"/><circle cx="67" cy="26" r="12"/><circle cx="50" cy="21" r="13"/>`,
        `</g>`
      );
    } else if (hairStyle === "afro") {
      parts.push(
        `<g fill="${hairColor}"><circle cx="50" cy="35" r="29.5"/><circle cx="26" cy="44" r="14.5"/><circle cx="74" cy="44" r="14.5"/></g>`,
        `<path d="M34 18 Q44 12 56 15" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2.4" stroke-linecap="round"/>`
      );
    } else if (hairStyle === "ponytail") {
      parts.push(
        `<path d="M68 33 C85 33, 90 56, 81 76 C74 74, 70 60, 68 45 Z" fill="${hairColor}"/>`,
        `<circle cx="69" cy="35" r="4.5" fill="#e6b44c"/>`
      );
    } else if (hairStyle === "pigtails") {
      parts.push(
        `<path d="M27 37 C12 39, 9 60, 17 75 C23 73, 27 62, 29 48 Z" fill="${hairColor}"/>`,
        `<path d="M73 37 C88 39, 91 60, 83 75 C77 73, 73 62, 71 48 Z" fill="${hairColor}"/>`,
        `<circle cx="26" cy="38" r="3.8" fill="#e6b44c"/><circle cx="74" cy="38" r="3.8" fill="#e6b44c"/>`
      );
    } else if (hairStyle === "bun") {
      parts.push(
        `<circle cx="50" cy="16" r="11.5" fill="${hairColor}"/>`,
        `<path d="M44 12 Q50 9 56 12" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.8" stroke-linecap="round"/>`
      );
    }
  }

  // Shoulders & shirt
  parts.push(
    `<g clip-path="url(#s)">`,
    `<path d="M14 100 C16 78, 31 73, 50 73 C69 73, 84 78, 86 100 Z" fill="${shirtColor}"/>`
  );
  if (shirtStyle === "striped") {
    parts.push(
      `<g fill="rgba(245,239,224,0.34)"><rect x="14" y="79" width="72" height="4"/><rect x="14" y="88" width="72" height="4"/><rect x="14" y="97" width="72" height="4"/></g>`
    );
  } else if (shirtStyle === "vest") {
    parts.push(
      `<path d="M36 73 L50 100 L64 73 Z" fill="#ebe5d8"/>`,
      `<path d="M35 73 L46 95 M65 73 L54 95" stroke="rgba(0,0,0,0.24)" stroke-width="2.2"/>`
    );
  } else if (shirtStyle === "collar") {
    parts.push(
      `<path d="M40 73 L46 84 L50 79 L54 84 L60 73 Z" fill="#f3eee3"/>`,
      `<line x1="50" y1="79" x2="50" y2="100" stroke="rgba(255,255,255,0.3)" stroke-width="1.4"/>`,
      `<circle cx="50" cy="87" r="1.2" fill="#f3eee3"/><circle cx="50" cy="94" r="1.2" fill="#f3eee3"/>`
    );
  } else if (shirtStyle === "hoodie") {
    parts.push(
      `<path d="M32 74 Q50 86 68 74 L65 82 Q50 90 35 82 Z" fill="rgba(0,0,0,0.22)"/>`,
      `<path d="M44 82 L43 96 M56 82 L57 96" stroke="#ebe5d8" stroke-width="2" stroke-linecap="round"/>`
    );
  } else if (shirtStyle === "tshirt") {
    parts.push(
      `<path d="M39 74 Q50 84 61 74" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2.2" stroke-linecap="round"/>`
    );
  }
  parts.push(`</g>`);

  // Neck or hijab chest drape
  if (!isHijab) {
    parts.push(
      `<rect x="43" y="64" width="14" height="14" rx="5" fill="${skin}"/>`,
      `<path d="M43 68 Q50 73 57 68" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="2"/>`
    );
  } else {
    parts.push(
      `<path d="M27 59 C29 76, 38 86, 50 86 C62 86, 71 76, 73 59 L76 80 C68 92, 32 92, 24 80 Z" fill="${headwearColor}" stroke="rgba(0,0,0,0.15)" stroke-width="1"/>`
    );
  }

  // Neck accessories
  if (accessory === "necklace") {
    parts.push(
      `<g fill="#f5e6c4" stroke="rgba(0,0,0,0.18)" stroke-width="0.4">`,
      `<circle cx="40" cy="77" r="2.1"/><circle cx="44.8" cy="79.8" r="2.2"/><circle cx="50" cy="80.8" r="2.4"/><circle cx="55.2" cy="79.8" r="2.2"/><circle cx="60" cy="77" r="2.1"/>`,
      `</g>`
    );
  } else if (accessory === "bowtie") {
    parts.push(
      `<path d="M40 75 L49 79 L40 83 Z" fill="#d9483b"/>`,
      `<path d="M60 75 L51 79 L60 83 Z" fill="#d9483b"/>`,
      `<circle cx="50" cy="79" r="2.6" fill="#f3c969"/>`
    );
  } else if (accessory === "scarf") {
    parts.push(
      `<path d="M31 74 Q50 85 69 74 Q66 88 50 88 Q34 88 31 74 Z" fill="#d9a648"/>`,
      `<path d="M52 80 L61 98 L49 98 L46 82 Z" fill="#b8842d"/>`,
      `<path d="M36 78 Q50 84 64 78" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.4" stroke-linecap="round"/>`
    );
  }

  // Ears & earrings
  if (!isHijab) {
    parts.push(
      `<circle cx="27.5" cy="49" r="5.5" fill="${skin}"/><circle cx="72.5" cy="49" r="5.5" fill="${skin}"/>`,
      `<circle cx="27.5" cy="49" r="2.5" fill="rgba(0,0,0,0.14)"/><circle cx="72.5" cy="49" r="2.5" fill="rgba(0,0,0,0.14)"/>`
    );
    if (accessory === "earrings") {
      parts.push(
        `<g fill="none" stroke="#f5ce69" stroke-width="2.4"><circle cx="26.5" cy="56.8" r="3.4"/><circle cx="73.5" cy="56.8" r="3.4"/></g>`
      );
    }
  }

  // Head
  parts.push(
    `<rect x="28" y="25" width="44" height="46" rx="21" fill="${skin}"/>`,
    `<path d="M33 63 Q50 72 67 63" fill="none" stroke="rgba(0,0,0,0.08)" stroke-width="2"/>`
  );

  if (isHijab) {
    parts.push(
      `<path d="M27.5 46 C27.5 23, 72.5 23, 72.5 46 C70 34, 62 29, 50 29 C38 29, 30 34, 27.5 46 Z" fill="rgba(0,0,0,0.32)"/>`,
      `<path d="M25 48 C25 19, 75 19, 75 48 C72.5 31, 63 26, 50 26 C37 26, 27.5 31, 25 48 Z" fill="${headwearColor}"/>`
    );
  } else if (hairStyle === "bald" && headwear === "none") {
    parts.push(
      `<path d="M38 30 Q46 26.5 54 29.5" fill="none" stroke="rgba(255,255,255,0.48)" stroke-width="2.6" stroke-linecap="round"/>`
    );
  }

  // Face accessories
  if (accessory === "blush") {
    parts.push(
      `<g fill="#eb6b75" opacity="0.52"><ellipse cx="35.5" cy="53.5" rx="5.2" ry="2.8"/><ellipse cx="64.5" cy="53.5" rx="5.2" ry="2.8"/></g>`
    );
  } else if (accessory === "freckles") {
    parts.push(
      `<g fill="#7a4429" opacity="0.78"><circle cx="34.5" cy="52" r="1.2"/><circle cx="37.8" cy="54.2" r="1.15"/><circle cx="40.5" cy="51.6" r="1.1"/><circle cx="65.5" cy="52" r="1.2"/><circle cx="62.2" cy="54.2" r="1.15"/><circle cx="59.5" cy="51.6" r="1.1"/></g>`
    );
  } else if (accessory === "bandaid") {
    parts.push(
      `<g transform="rotate(-14 63 54)"><rect x="57.5" y="51.5" width="11" height="5" rx="2.2" fill="#f2d7b6" stroke="#b58d63" stroke-width="0.9"/><rect x="61" y="52.2" width="4" height="3.6" rx="0.6" fill="#e5c199"/><circle cx="59.4" cy="54" r="0.5" fill="#9c754d"/><circle cx="66.6" cy="54" r="0.5" fill="#9c754d"/></g>`
    );
  }

  // Beard / goatee
  if (facialHair === "beard") {
    parts.push(
      `<path d="M28.5 50 C28.5 67.5, 38 73.5, 50 73.5 C62 73.5, 71.5 67.5, 71.5 50 C69 56, 63 58, 57 57 C54 56, 46 56, 43 57 C37 58, 31 56, 28.5 50 Z" fill="${hairColor}"/>`
    );
  } else if (facialHair === "goatee") {
    parts.push(
      `<path d="M42.5 60 Q50 58 57.5 60 L55.5 70.5 Q50 72.5 44.5 70.5 Z" fill="${hairColor}"/>`
    );
  }

  // Nose
  parts.push(
    `<path d="M50 45.5 L48 52.8 L52.2 52.8" fill="none" stroke="rgba(0,0,0,0.28)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`
  );

  // Eyebrows
  if (expression === "surprised") {
    parts.push(
      `<g fill="none" stroke="${browColor}" stroke-width="2.3" stroke-linecap="round"><path d="M34.5 38.5 Q40 34.5 44.5 38"/><path d="M55.5 38 Q60 34.5 65.5 38.5"/></g>`
    );
  } else if (expression === "smirk") {
    parts.push(
      `<g fill="none" stroke="${browColor}" stroke-width="2.3" stroke-linecap="round"><path d="M34.5 41 Q40 39.5 44.5 41"/><path d="M55.5 40.5 Q60 37.5 65.5 40"/></g>`
    );
  } else {
    parts.push(
      `<g fill="none" stroke="${browColor}" stroke-width="2.3" stroke-linecap="round"><path d="M34.5 40.5 Q40 38.5 44.5 40.5"/><path d="M55.5 40.5 Q60 38.5 65.5 40.5"/></g>`
    );
  }

  // Eyes
  const eyeRx = expression === "surprised" ? 3.9 : 3.5;
  const eyeRy = expression === "surprised" ? 4 : 3.4;
  const pupilR = expression === "surprised" ? 2.4 : 2.3;

  if (expression === "chill") {
    parts.push(
      `<ellipse cx="40" cy="46.2" rx="3.4" ry="2.8" fill="#ffffff"/><circle cx="40" cy="46.4" r="2.2" fill="#1f1d1c"/><path d="M36 44.8 H44" stroke="${skin}" stroke-width="2.8" stroke-linecap="round"/><path d="M36 45.6 Q40 44.2 44 45.6" fill="none" stroke="#1f1d1c" stroke-width="1.8" stroke-linecap="round"/>`,
      `<ellipse cx="60" cy="46.2" rx="3.4" ry="2.8" fill="#ffffff"/><circle cx="60" cy="46.4" r="2.2" fill="#1f1d1c"/><path d="M56 44.8 H64" stroke="${skin}" stroke-width="2.8" stroke-linecap="round"/><path d="M56 45.6 Q60 44.2 64 45.6" fill="none" stroke="#1f1d1c" stroke-width="1.8" stroke-linecap="round"/>`
    );
  } else {
    parts.push(
      `<ellipse cx="40" cy="46" rx="${eyeRx}" ry="${eyeRy}" fill="#ffffff"/><circle cx="40.2" cy="46.1" r="${pupilR}" fill="#1f1d1c"/><circle cx="41.1" cy="45" r="0.85" fill="#ffffff"/>`
    );
    if (expression === "wink") {
      parts.push(
        `<path d="M55.8 46.2 Q60 42.5 64.2 46.2" fill="none" stroke="#1f1d1c" stroke-width="2.4" stroke-linecap="round"/>`
      );
    } else {
      parts.push(
        `<ellipse cx="60" cy="46" rx="${eyeRx}" ry="${eyeRy}" fill="#ffffff"/><circle cx="60.2" cy="46.1" r="${pupilR}" fill="#1f1d1c"/><circle cx="61.1" cy="45" r="0.85" fill="#ffffff"/>`
      );
    }
  }

  // Mouth
  if (expression === "smile") {
    parts.push(
      `<path d="M42 59 Q50 66 58 59" fill="none" stroke="${mouthStroke}" stroke-width="2.3" stroke-linecap="round"/>`
    );
  } else if (expression === "laugh") {
    parts.push(
      `<path d="M41.5 58 Q50 68.5 58.5 58 Z" fill="#3b1919" stroke="${mouthStroke}" stroke-width="1.4" stroke-linejoin="round"/><path d="M43 58.5 H57 L56 61.2 H44 Z" fill="#ffffff"/>`
    );
  } else if (expression === "wink") {
    parts.push(
      `<path d="M43 59 Q50 65.5 58 58" fill="none" stroke="${mouthStroke}" stroke-width="2.3" stroke-linecap="round"/>`
    );
  } else if (expression === "smirk") {
    parts.push(
      `<path d="M44 60 Q52 62 58 57.5" fill="none" stroke="${mouthStroke}" stroke-width="2.3" stroke-linecap="round"/>`
    );
  } else if (expression === "chill") {
    parts.push(
      `<path d="M44 60 Q50 61.5 56 60" fill="none" stroke="${mouthStroke}" stroke-width="2.2" stroke-linecap="round"/>`
    );
  } else if (expression === "surprised") {
    parts.push(
      `<ellipse cx="50" cy="61" rx="3.6" ry="4.3" fill="#241917" stroke="${
        facialHair === "beard" ? "#f0eadc" : "none"
      }" stroke-width="1.2"/>`
    );
  }

  // Mustache
  if (facialHair === "mustache") {
    parts.push(
      `<path d="M39 57 Q44.5 52.5 50 55.8 Q55.5 52.5 61 57 Q55.5 59.5 50 57.6 Q44.5 59.5 39 57 Z" fill="${hairColor}"/>`
    );
  }

  // Eyewear
  if (eyewear === "round") {
    parts.push(
      `<g fill="rgba(255,255,255,0.16)" stroke="#f0d28b" stroke-width="2.2"><circle cx="40" cy="46" r="7.5"/><circle cx="60" cy="46" r="7.5"/><line x1="47.5" y1="46" x2="52.5" y2="46"/><line x1="28" y1="45" x2="32.5" y2="46"/><line x1="67.5" y1="46" x2="72" y2="45"/></g>`
    );
  } else if (eyewear === "square") {
    parts.push(
      `<g fill="rgba(255,255,255,0.16)" stroke="#1b1e24" stroke-width="2.5"><rect x="32" y="40" width="15.5" height="11.8" rx="2.6"/><rect x="52.5" y="40" width="15.5" height="11.8" rx="2.6"/><line x1="47.5" y1="45" x2="52.5" y2="45"/><line x1="28" y1="44" x2="32" y2="45"/><line x1="68" y1="45" x2="72" y2="44"/></g>`
    );
  } else if (eyewear === "catEye") {
    parts.push(
      `<g fill="rgba(255,230,235,0.14)" stroke="#d94862" stroke-width="2.3"><path d="M30.5 41 L46.5 42.5 Q47.5 51 39.5 51.5 Q32 51 30.5 41 Z"/><path d="M69.5 41 L53.5 42.5 Q52.5 51 60.5 51.5 Q68 51 69.5 41 Z"/><line x1="46.5" y1="44.5" x2="53.5" y2="44.5"/></g>`
    );
  } else if (eyewear === "sunglasses") {
    parts.push(
      `<g stroke="#141417" stroke-width="2.1"><rect x="31" y="40" width="17" height="11.8" rx="3.2" fill="#141417"/><rect x="52" y="40" width="17" height="11.8" rx="3.2" fill="#141417"/><line x1="48" y1="44" x2="52" y2="44"/><line x1="34" y1="42.5" x2="38.5" y2="49" stroke="rgba(255,255,255,0.42)" stroke-width="1.7" stroke-linecap="round"/><line x1="54.5" y1="42.5" x2="59" y2="49" stroke="rgba(255,255,255,0.42)" stroke-width="1.7" stroke-linecap="round"/></g>`
    );
  }

  // Front hair layer
  if (!isHijab) {
    if (hairStyle === "short") {
      parts.push(
        `<path d="M27 41 C27 22, 73 22, 73 41 C70 33, 61 31, 50 31 C39 31, 30 33, 27 41 Z" fill="${hairColor}"/>`,
        `<path d="M38 27 Q50 24 62 27" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.6" stroke-linecap="round"/>`
      );
    } else if (hairStyle === "sidepart") {
      parts.push(
        `<path d="M27 42 C26 21, 74 21, 73 41 C67 31, 52 29, 36 37 C32 38, 29 40, 27 42 Z" fill="${hairColor}"/>`
      );
    } else if (hairStyle === "spiky") {
      parts.push(
        `<path d="M27 40 L31 23 L40 31 L50 17 L59 30 L69 21 L73 40 C66 33, 34 33, 27 40 Z" fill="${hairColor}"/>`
      );
    } else if (
      hairStyle === "bob" ||
      hairStyle === "long" ||
      hairStyle === "ponytail" ||
      hairStyle === "pigtails" ||
      hairStyle === "bun"
    ) {
      parts.push(
        `<path d="M27 42 C28 21, 72 21, 73 42 C66 32, 57 30, 50 34 C43 30, 34 32, 27 42 Z" fill="${hairColor}"/>`
      );
    } else if (hairStyle === "curly") {
      parts.push(
        `<g fill="${hairColor}"><circle cx="34" cy="31" r="7"/><circle cx="45" cy="28" r="7.5"/><circle cx="56" cy="28" r="7.5"/><circle cx="66" cy="31" r="7"/></g>`
      );
    }
  }

  // Headwear (uses translucent shade path instead of SVG CSS filter for fast mobile rasterization)
  if (headwear === "headband") {
    parts.push(
      `<path d="M27 36 Q50 25 73 36" fill="none" stroke="${headwearColor}" stroke-width="5.2" stroke-linecap="round"/>`
    );
  } else if (headwear === "cap") {
    parts.push(
      `<path d="M26 35 C26 16, 74 16, 74 35 Z" fill="${headwearColor}"/>`,
      `<path d="M24 35 Q54 31 83 38 Q56 41.5 24 35 Z" fill="${headwearColor}"/>`,
      `<path d="M24 35 Q54 31 83 38 Q56 41.5 24 35 Z" fill="rgba(0,0,0,0.16)"/>`,
      `<circle cx="50" cy="20.5" r="2.2" fill="rgba(255,255,255,0.42)"/>`
    );
  } else if (headwear === "beanie") {
    parts.push(
      `<path d="M26 35 C27 14, 73 14, 74 35 Z" fill="${headwearColor}"/>`,
      `<rect x="24.5" y="29.5" width="51" height="9" rx="4" fill="${headwearColor}" stroke="rgba(0,0,0,0.22)" stroke-width="1.2"/>`,
      `<circle cx="50" cy="15" r="4.8" fill="${headwearColor}"/>`
    );
  } else if (headwear === "beret") {
    parts.push(
      `<path d="M24 34 C21 21, 46 14, 73 21 C81 24, 76 34, 72 35 Z" fill="${headwearColor}"/>`,
      `<line x1="49" y1="17" x2="51.5" y2="13" stroke="${headwearColor}" stroke-width="2.6" stroke-linecap="round"/>`
    );
  } else if (headwear === "bucket") {
    parts.push(
      `<path d="M31 32 L34 18 Q50 15 66 18 L69 32 Z" fill="${headwearColor}"/>`,
      `<path d="M21 35 Q50 28 79 35 Q76 40 50 38 Q24 40 21 35 Z" fill="${headwearColor}"/>`,
      `<path d="M21 35 Q50 28 79 35 Q76 40 50 38 Q24 40 21 35 Z" fill="rgba(0,0,0,0.14)"/>`,
      `<path d="M31.5 29.5 Q50 26.5 68.5 29.5" fill="none" stroke="rgba(0,0,0,0.28)" stroke-width="2.4"/>`
    );
  } else if (headwear === "headphones") {
    parts.push(
      `<path d="M23 47 C22 14, 78 14, 77 47" fill="none" stroke="${headwearColor}" stroke-width="4.5" stroke-linecap="round"/>`,
      `<rect x="19.5" y="41" width="7.5" height="16.5" rx="3.5" fill="${headwearColor}" stroke="rgba(0,0,0,0.28)" stroke-width="1"/>`,
      `<rect x="73" y="41" width="7.5" height="16.5" rx="3.5" fill="${headwearColor}" stroke="rgba(0,0,0,0.28)" stroke-width="1"/>`
    );
  }

  parts.push(`</svg>`);
  return parts.join("");
}

function getCharacterPortraitDataUri(character: TebakKarakterCharacter): string {
  const cached = portraitDataUriCache.get(character.id);
  if (cached) return cached;
  const svg = buildCharacterPortraitSvg(character);
  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  portraitDataUriCache.set(character.id, uri);
  return uri;
}

export const CharacterPortrait = memo(function CharacterPortrait({
  character,
  className = "h-full w-full",
}: CharacterPortraitProps) {
  const src = getCharacterPortraitDataUri(character);
  return (
    <img
      src={src}
      alt={character.name}
      decoding="async"
      draggable={false}
      className={`${className} block select-none object-cover`}
    />
  );
});

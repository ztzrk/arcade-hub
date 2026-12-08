import { memo } from "react";
import type { TebakKarakterCharacter } from "@arcade-hub/shared";

interface CharacterPortraitProps {
  character: TebakKarakterCharacter;
  className?: string;
}

function getEyebrowColor(hairColor: string, isHijab: boolean): string {
  if (isHijab) return "#241d1a";
  const lightHair = new Set(["#d6d6d2", "#e6bd5c", "#e06792", "#538fc4", "#9c66cc"]);
  if (lightHair.has(hairColor.toLowerCase())) {
    if (hairColor.toLowerCase() === "#d6d6d2") return "#7a7a75";
    if (hairColor.toLowerCase() === "#e6bd5c") return "#8c6922";
    return hairColor;
  }
  return hairColor;
}

export const CharacterPortrait = memo(function CharacterPortrait({
  character,
  className = "h-full w-full",
}: CharacterPortraitProps) {
  const {
    id,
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
  const gradId = `portrait-glow-${id}`;
  const clipShirtId = `shirt-clip-${id}`;

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      aria-label={character.name}
      role="img"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
          <stop offset="62%" stopColor="rgba(255,255,255,0.06)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.2)" />
        </radialGradient>
        <clipPath id={clipShirtId}>
          <path d="M14 100 C16 78, 31 73, 50 73 C69 73, 84 78, 86 100 Z" />
        </clipPath>
      </defs>

      {/* Card Backdrop */}
      <rect width="100" height="100" fill={bg} />
      <rect width="100" height="100" fill={`url(#${gradId})`} />

      {/* Hijab Back Drape */}
      {isHijab && (
        <g>
          <path
            d="M21 44 C21 16, 79 16, 79 44 L84 96 C70 100, 30 100, 16 96 Z"
            fill={headwearColor}
          />
          <path
            d="M24 58 Q50 82 76 58 L79 86 Q50 96 21 86 Z"
            fill="rgba(0,0,0,0.16)"
          />
        </g>
      )}

      {/* Back Hair Layer */}
      {!isHijab && hairStyle === "long" && (
        <g>
          <path
            d="M21 44 C19 18, 81 18, 79 44 L82 92 C72 95, 28 95, 18 92 Z"
            fill={hairColor}
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="0.8"
          />
          <path
            d="M26 56 Q24 72 26 86 M74 56 Q76 72 74 86"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      )}
      {!isHijab && hairStyle === "bob" && (
        <path
          d="M22 44 C22 19, 78 19, 78 44 L79 71 C73 75, 65 74, 62 70 L38 70 C35 74, 27 75, 21 71 Z"
          fill={hairColor}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="0.8"
        />
      )}
      {!isHijab && hairStyle === "curly" && (
        <g fill={hairColor}>
          <circle cx="25" cy="44" r="11.5" />
          <circle cx="75" cy="44" r="11.5" />
          <circle cx="24" cy="58" r="10.5" />
          <circle cx="76" cy="58" r="10.5" />
          <circle cx="33" cy="26" r="12" />
          <circle cx="67" cy="26" r="12" />
          <circle cx="50" cy="21" r="13" />
        </g>
      )}
      {!isHijab && hairStyle === "afro" && (
        <g>
          <g fill={hairColor}>
            <circle cx="50" cy="35" r="29.5" />
            <circle cx="26" cy="44" r="14.5" />
            <circle cx="74" cy="44" r="14.5" />
          </g>
          <path
            d="M34 18 Q44 12 56 15"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
      )}
      {!isHijab && hairStyle === "ponytail" && (
        <g>
          <path
            d="M68 33 C85 33, 90 56, 81 76 C74 74, 70 60, 68 45 Z"
            fill={hairColor}
          />
          <circle cx="69" cy="35" r="4.5" fill="#e6b44c" />
        </g>
      )}
      {!isHijab && hairStyle === "pigtails" && (
        <g>
          <path
            d="M27 37 C12 39, 9 60, 17 75 C23 73, 27 62, 29 48 Z"
            fill={hairColor}
          />
          <path
            d="M73 37 C88 39, 91 60, 83 75 C77 73, 73 62, 71 48 Z"
            fill={hairColor}
          />
          <circle cx="26" cy="38" r="3.8" fill="#e6b44c" />
          <circle cx="74" cy="38" r="3.8" fill="#e6b44c" />
        </g>
      )}
      {!isHijab && hairStyle === "bun" && (
        <g>
          <circle cx="50" cy="16" r="11.5" fill={hairColor} />
          <path
            d="M44 12 Q50 9 56 12"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Shoulders & Shirt */}
      <g clipPath={`url(#${clipShirtId})`}>
        <path
          d="M14 100 C16 78, 31 73, 50 73 C69 73, 84 78, 86 100 Z"
          fill={shirtColor}
        />
        {shirtStyle === "striped" && (
          <g fill="rgba(245,239,224,0.34)">
            <rect x="14" y="79" width="72" height="4" />
            <rect x="14" y="88" width="72" height="4" />
            <rect x="14" y="97" width="72" height="4" />
          </g>
        )}
        {shirtStyle === "vest" && (
          <g>
            <path d="M36 73 L50 100 L64 73 Z" fill="#ebe5d8" />
            <path
              d="M35 73 L46 95 M65 73 L54 95"
              stroke="rgba(0,0,0,0.24)"
              strokeWidth="2.2"
            />
          </g>
        )}
        {shirtStyle === "collar" && (
          <g>
            <path d="M40 73 L46 84 L50 79 L54 84 L60 73 Z" fill="#f3eee3" />
            <line
              x1="50"
              y1="79"
              x2="50"
              y2="100"
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1.4"
            />
            <circle cx="50" cy="87" r="1.2" fill="#f3eee3" />
            <circle cx="50" cy="94" r="1.2" fill="#f3eee3" />
          </g>
        )}
        {shirtStyle === "hoodie" && (
          <g>
            <path
              d="M32 74 Q50 86 68 74 L65 82 Q50 90 35 82 Z"
              fill="rgba(0,0,0,0.22)"
            />
            <path
              d="M44 82 L43 96 M56 82 L57 96"
              stroke="#ebe5d8"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        )}
        {shirtStyle === "tshirt" && (
          <path
            d="M39 74 Q50 84 61 74"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}
      </g>

      {/* Neck */}
      {!isHijab && (
        <>
          <rect x="43" y="64" width="14" height="14" rx="5" fill={skin} />
          <path
            d="M43 68 Q50 73 57 68"
            fill="none"
            stroke="rgba(0,0,0,0.18)"
            strokeWidth="2"
          />
        </>
      )}

      {/* Hijab Front Chest Drape */}
      {isHijab && (
        <path
          d="M27 59 C29 76, 38 86, 50 86 C62 86, 71 76, 73 59 L76 80 C68 92, 32 92, 24 80 Z"
          fill={headwearColor}
          stroke="rgba(0,0,0,0.15)"
          strokeWidth="1"
        />
      )}

      {/* Necklace Accessory */}
      {accessory === "necklace" && (
        <g fill="#f5e6c4" stroke="rgba(0,0,0,0.18)" strokeWidth="0.4">
          <circle cx="40" cy="77" r="2.1" />
          <circle cx="44.8" cy="79.8" r="2.2" />
          <circle cx="50" cy="80.8" r="2.4" />
          <circle cx="55.2" cy="79.8" r="2.2" />
          <circle cx="60" cy="77" r="2.1" />
        </g>
      )}

      {/* Bowtie Accessory */}
      {accessory === "bowtie" && (
        <g>
          <path d="M40 75 L49 79 L40 83 Z" fill="#d9483b" />
          <path d="M60 75 L51 79 L60 83 Z" fill="#d9483b" />
          <circle cx="50" cy="79" r="2.6" fill="#f3c969" />
        </g>
      )}

      {/* Scarf Accessory */}
      {accessory === "scarf" && (
        <g>
          <path
            d="M31 74 Q50 85 69 74 Q66 88 50 88 Q34 88 31 74 Z"
            fill="#d9a648"
          />
          <path
            d="M52 80 L61 98 L49 98 L46 82 Z"
            fill="#b8842d"
          />
          <path
            d="M36 78 Q50 84 64 78"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Ears (hidden under hijab) */}
      {!isHijab && (
        <>
          <circle cx="27.5" cy="49" r="5.5" fill={skin} />
          <circle cx="72.5" cy="49" r="5.5" fill={skin} />
          <circle cx="27.5" cy="49" r="2.5" fill="rgba(0,0,0,0.14)" />
          <circle cx="72.5" cy="49" r="2.5" fill="rgba(0,0,0,0.14)" />
        </>
      )}

      {/* Earrings */}
      {accessory === "earrings" && !isHijab && (
        <g fill="none" stroke="#f5ce69" strokeWidth="2.4">
          <circle cx="26.5" cy="56.8" r="3.4" />
          <circle cx="73.5" cy="56.8" r="3.4" />
        </g>
      )}

      {/* Head */}
      <rect x="28" y="25" width="44" height="46" rx="21" fill={skin} />
      {/* Subtle chin highlight/contour */}
      <path
        d="M33 63 Q50 72 67 63"
        fill="none"
        stroke="rgba(0,0,0,0.08)"
        strokeWidth="2"
      />

      {/* Hijab Inner Ciput & Frame */}
      {isHijab && (
        <g>
          <path
            d="M27.5 46 C27.5 23, 72.5 23, 72.5 46 C70 34, 62 29, 50 29 C38 29, 30 34, 27.5 46 Z"
            fill="rgba(0,0,0,0.32)"
          />
          <path
            d="M25 48 C25 19, 75 19, 75 48 C72.5 31, 63 26, 50 26 C37 26, 27.5 31, 25 48 Z"
            fill={headwearColor}
          />
        </g>
      )}

      {/* Bald shine */}
      {!isHijab && hairStyle === "bald" && headwear === "none" && (
        <path
          d="M38 30 Q46 26.5 54 29.5"
          fill="none"
          stroke="rgba(255,255,255,0.48)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}

      {/* Blush */}
      {accessory === "blush" && (
        <g fill="#eb6b75" opacity="0.52">
          <ellipse cx="35.5" cy="53.5" rx="5.2" ry="2.8" />
          <ellipse cx="64.5" cy="53.5" rx="5.2" ry="2.8" />
        </g>
      )}

      {/* Freckles */}
      {accessory === "freckles" && (
        <g fill="#7a4429" opacity="0.78">
          <circle cx="34.5" cy="52" r="1.2" />
          <circle cx="37.8" cy="54.2" r="1.15" />
          <circle cx="40.5" cy="51.6" r="1.1" />
          <circle cx="65.5" cy="52" r="1.2" />
          <circle cx="62.2" cy="54.2" r="1.15" />
          <circle cx="59.5" cy="51.6" r="1.1" />
        </g>
      )}

      {/* Cheek Band-aid */}
      {accessory === "bandaid" && (
        <g transform="rotate(-14 63 54)">
          <rect
            x="57.5"
            y="51.5"
            width="11"
            height="5"
            rx="2.2"
            fill="#f2d7b6"
            stroke="#b58d63"
            strokeWidth="0.9"
          />
          <rect x="61" y="52.2" width="4" height="3.6" rx="0.6" fill="#e5c199" />
          <circle cx="59.4" cy="54" r="0.5" fill="#9c754d" />
          <circle cx="66.6" cy="54" r="0.5" fill="#9c754d" />
        </g>
      )}

      {/* Facial Hair: Full Beard */}
      {facialHair === "beard" && (
        <path
          d="M28.5 50 C28.5 67.5, 38 73.5, 50 73.5 C62 73.5, 71.5 67.5, 71.5 50 C69 56, 63 58, 57 57 C54 56, 46 56, 43 57 C37 58, 31 56, 28.5 50 Z"
          fill={hairColor}
        />
      )}

      {/* Facial Hair: Goatee */}
      {facialHair === "goatee" && (
        <path
          d="M42.5 60 Q50 58 57.5 60 L55.5 70.5 Q50 72.5 44.5 70.5 Z"
          fill={hairColor}
        />
      )}

      {/* Nose */}
      <path
        d="M50 45.5 L48 52.8 L52.2 52.8"
        fill="none"
        stroke="rgba(0,0,0,0.28)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Eyes & Eyebrows */}
      <g>
        {/* Eyebrows */}
        {expression === "surprised" ? (
          <g
            fill="none"
            stroke={browColor}
            strokeWidth="2.3"
            strokeLinecap="round"
          >
            <path d="M34.5 38.5 Q40 34.5 44.5 38" />
            <path d="M55.5 38 Q60 34.5 65.5 38.5" />
          </g>
        ) : expression === "smirk" ? (
          <g
            fill="none"
            stroke={browColor}
            strokeWidth="2.3"
            strokeLinecap="round"
          >
            <path d="M34.5 41 Q40 39.5 44.5 41" />
            <path d="M55.5 40.5 Q60 37.5 65.5 40" />
          </g>
        ) : (
          <g
            fill="none"
            stroke={browColor}
            strokeWidth="2.3"
            strokeLinecap="round"
          >
            <path d="M34.5 40.5 Q40 38.5 44.5 40.5" />
            <path d="M55.5 40.5 Q60 38.5 65.5 40.5" />
          </g>
        )}

        {/* Left Eye */}
        {expression === "chill" ? (
          <g>
            <ellipse cx="40" cy="46.2" rx="3.4" ry="2.8" fill="#ffffff" />
            <circle cx="40" cy="46.4" r="2.2" fill="#1f1d1c" />
            <path
              d="M36 44.8 H44"
              stroke={skin}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M36 45.6 Q40 44.2 44 45.6"
              fill="none"
              stroke="#1f1d1c"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        ) : (
          <g>
            <ellipse
              cx="40"
              cy="46"
              rx={expression === "surprised" ? 3.9 : 3.5}
              ry={expression === "surprised" ? 4 : 3.4}
              fill="#ffffff"
            />
            <circle
              cx="40.2"
              cy="46.1"
              r={expression === "surprised" ? 2.4 : 2.3}
              fill="#1f1d1c"
            />
            <circle cx="41.1" cy="45" r="0.85" fill="#ffffff" />
          </g>
        )}

        {/* Right Eye */}
        {expression === "wink" ? (
          <path
            d="M55.8 46.2 Q60 42.5 64.2 46.2"
            fill="none"
            stroke="#1f1d1c"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        ) : expression === "chill" ? (
          <g>
            <ellipse cx="60" cy="46.2" rx="3.4" ry="2.8" fill="#ffffff" />
            <circle cx="60" cy="46.4" r="2.2" fill="#1f1d1c" />
            <path
              d="M56 44.8 H64"
              stroke={skin}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M56 45.6 Q60 44.2 64 45.6"
              fill="none"
              stroke="#1f1d1c"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        ) : (
          <g>
            <ellipse
              cx="60"
              cy="46"
              rx={expression === "surprised" ? 3.9 : 3.5}
              ry={expression === "surprised" ? 4 : 3.4}
              fill="#ffffff"
            />
            <circle
              cx="60.2"
              cy="46.1"
              r={expression === "surprised" ? 2.4 : 2.3}
              fill="#1f1d1c"
            />
            <circle cx="61.1" cy="45" r="0.85" fill="#ffffff" />
          </g>
        )}
      </g>

      {/* Mouth */}
      {expression === "smile" && (
        <path
          d="M42 59 Q50 66 58 59"
          fill="none"
          stroke={facialHair === "beard" ? "#f0eadc" : "#241917"}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      )}
      {expression === "laugh" && (
        <g>
          <path
            d="M41.5 58 Q50 68.5 58.5 58 Z"
            fill="#3b1919"
            stroke={facialHair === "beard" ? "#f0eadc" : "#241917"}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M43 58.5 H57 L56 61.2 H44 Z" fill="#ffffff" />
        </g>
      )}
      {expression === "wink" && (
        <path
          d="M43 59 Q50 65.5 58 58"
          fill="none"
          stroke={facialHair === "beard" ? "#f0eadc" : "#241917"}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      )}
      {expression === "smirk" && (
        <path
          d="M44 60 Q52 62 58 57.5"
          fill="none"
          stroke={facialHair === "beard" ? "#f0eadc" : "#241917"}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      )}
      {expression === "chill" && (
        <path
          d="M44 60 Q50 61.5 56 60"
          fill="none"
          stroke={facialHair === "beard" ? "#f0eadc" : "#241917"}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      {expression === "surprised" && (
        <ellipse
          cx="50"
          cy="61"
          rx="3.6"
          ry="4.3"
          fill="#241917"
          stroke={facialHair === "beard" ? "#f0eadc" : "none"}
          strokeWidth="1.2"
        />
      )}

      {/* Facial Hair: Mustache */}
      {facialHair === "mustache" && (
        <path
          d="M39 57 Q44.5 52.5 50 55.8 Q55.5 52.5 61 57 Q55.5 59.5 50 57.6 Q44.5 59.5 39 57 Z"
          fill={hairColor}
        />
      )}

      {/* Eyewear */}
      {eyewear === "round" && (
        <g fill="rgba(255,255,255,0.16)" stroke="#f0d28b" strokeWidth="2.2">
          <circle cx="40" cy="46" r="7.5" />
          <circle cx="60" cy="46" r="7.5" />
          <line x1="47.5" y1="46" x2="52.5" y2="46" />
          <line x1="28" y1="45" x2="32.5" y2="46" />
          <line x1="67.5" y1="46" x2="72" y2="45" />
        </g>
      )}
      {eyewear === "square" && (
        <g fill="rgba(255,255,255,0.16)" stroke="#1b1e24" strokeWidth="2.5">
          <rect x="32" y="40" width="15.5" height="11.8" rx="2.6" />
          <rect x="52.5" y="40" width="15.5" height="11.8" rx="2.6" />
          <line x1="47.5" y1="45" x2="52.5" y2="45" />
          <line x1="28" y1="44" x2="32" y2="45" />
          <line x1="68" y1="45" x2="72" y2="44" />
        </g>
      )}
      {eyewear === "catEye" && (
        <g fill="rgba(255,230,235,0.14)" stroke="#d94862" strokeWidth="2.3">
          <path d="M30.5 41 L46.5 42.5 Q47.5 51 39.5 51.5 Q32 51 30.5 41 Z" />
          <path d="M69.5 41 L53.5 42.5 Q52.5 51 60.5 51.5 Q68 51 69.5 41 Z" />
          <line x1="46.5" y1="44.5" x2="53.5" y2="44.5" />
        </g>
      )}
      {eyewear === "sunglasses" && (
        <g stroke="#141417" strokeWidth="2.1">
          <rect
            x="31"
            y="40"
            width="17"
            height="11.8"
            rx="3.2"
            fill="#141417"
          />
          <rect
            x="52"
            y="40"
            width="17"
            height="11.8"
            rx="3.2"
            fill="#141417"
          />
          <line x1="48" y1="44" x2="52" y2="44" />
          <line
            x1="34"
            y1="42.5"
            x2="38.5"
            y2="49"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <line
            x1="54.5"
            y1="42.5"
            x2="59"
            y2="49"
            stroke="rgba(255,255,255,0.42)"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Front Hair Layer */}
      {!isHijab && hairStyle === "short" && (
        <g>
          <path
            d="M27 41 C27 22, 73 22, 73 41 C70 33, 61 31, 50 31 C39 31, 30 33, 27 41 Z"
            fill={hairColor}
          />
          <path
            d="M38 27 Q50 24 62 27"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      )}
      {!isHijab && hairStyle === "sidepart" && (
        <path
          d="M27 42 C26 21, 74 21, 73 41 C67 31, 52 29, 36 37 C32 38, 29 40, 27 42 Z"
          fill={hairColor}
        />
      )}
      {!isHijab && hairStyle === "spiky" && (
        <path
          d="M27 40 L31 23 L40 31 L50 17 L59 30 L69 21 L73 40 C66 33, 34 33, 27 40 Z"
          fill={hairColor}
        />
      )}
      {!isHijab &&
        (hairStyle === "bob" ||
          hairStyle === "long" ||
          hairStyle === "ponytail" ||
          hairStyle === "pigtails" ||
          hairStyle === "bun") && (
          <path
            d="M27 42 C28 21, 72 21, 73 42 C66 32, 57 30, 50 34 C43 30, 34 32, 27 42 Z"
            fill={hairColor}
          />
        )}
      {!isHijab && hairStyle === "curly" && (
        <g fill={hairColor}>
          <circle cx="34" cy="31" r="7" />
          <circle cx="45" cy="28" r="7.5" />
          <circle cx="56" cy="28" r="7.5" />
          <circle cx="66" cy="31" r="7" />
        </g>
      )}

      {/* Headwear */}
      {headwear === "headband" && (
        <path
          d="M27 36 Q50 25 73 36"
          fill="none"
          stroke={headwearColor}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
      )}
      {headwear === "cap" && (
        <g>
          <path d="M26 35 C26 16, 74 16, 74 35 Z" fill={headwearColor} />
          <path
            d="M24 35 Q54 31 83 38 Q56 41.5 24 35 Z"
            fill={headwearColor}
            filter="brightness(0.84)"
          />
          <circle cx="50" cy="20.5" r="2.2" fill="rgba(255,255,255,0.42)" />
        </g>
      )}
      {headwear === "beanie" && (
        <g>
          <path d="M26 35 C27 14, 73 14, 74 35 Z" fill={headwearColor} />
          <rect
            x="24.5"
            y="29.5"
            width="51"
            height="9"
            rx="4"
            fill={headwearColor}
            stroke="rgba(0,0,0,0.22)"
            strokeWidth="1.2"
          />
          <circle cx="50" cy="15" r="4.8" fill={headwearColor} />
        </g>
      )}
      {headwear === "beret" && (
        <g>
          <path
            d="M24 34 C21 21, 46 14, 73 21 C81 24, 76 34, 72 35 Z"
            fill={headwearColor}
          />
          <line
            x1="49"
            y1="17"
            x2="51.5"
            y2="13"
            stroke={headwearColor}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
      )}
      {headwear === "bucket" && (
        <g>
          <path
            d="M31 32 L34 18 Q50 15 66 18 L69 32 Z"
            fill={headwearColor}
          />
          <path
            d="M21 35 Q50 28 79 35 Q76 40 50 38 Q24 40 21 35 Z"
            fill={headwearColor}
            filter="brightness(0.86)"
          />
          <path
            d="M31.5 29.5 Q50 26.5 68.5 29.5"
            fill="none"
            stroke="rgba(0,0,0,0.28)"
            strokeWidth="2.4"
          />
        </g>
      )}
      {headwear === "headphones" && (
        <g>
          <path
            d="M23 47 C22 14, 78 14, 77 47"
            fill="none"
            stroke={headwearColor}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <rect
            x="19.5"
            y="41"
            width="7.5"
            height="16.5"
            rx="3.5"
            fill={headwearColor}
            stroke="rgba(0,0,0,0.28)"
            strokeWidth="1"
          />
          <rect
            x="73"
            y="41"
            width="7.5"
            height="16.5"
            rx="3.5"
            fill={headwearColor}
            stroke="rgba(0,0,0,0.28)"
            strokeWidth="1"
          />
        </g>
      )}
    </svg>
  );
});

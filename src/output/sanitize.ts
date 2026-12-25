export const MAX_TEXT_LENGTH = 2000;
export const TRUNCATION_MARKER = "…[zkráceno]";

/**
 * C0/C1 znaky kromě \n a \t, zero-width, bidi override, oddělovače řádků,
 * invisible Unicode Tags, variation selectors, fillers a BOM. Nahrazujeme je
 * viditelným U+FFFD, aby se text nedal vizuálně schovat.
 */
// Vědomě filtrujeme řídicí znaky; pravidlo je pro tento soubor vypnuté v eslint.config.js.
const UNSAFE_CHARACTERS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u061C\u115F\u1160\u180E\u200B-\u200F\u2028-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFF9-\uFFFB\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gu;

export interface SanitizedText {
  text: string;
  truncated: boolean;
  modified: boolean;
}

/** Nahradí osamocené surrogate znaky (nevalidní Unicode) znakem U+FFFD. */
function wellFormed(value: string): { text: string; changed: boolean } {
  let text = "";
  let changed = false;
  for (const character of value) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
      text += "\uFFFD";
      changed = true;
    } else {
      text += character;
    }
  }
  return { text, changed };
}

/** Očistí text z upstreamu a bezpečně ho zkrátí podle počtu Unicode znaků. */
export function sanitizeText(value: string, maxLength: number = MAX_TEXT_LENGTH): SanitizedText {
  const normalized = value.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  const formed = wellFormed(normalized);
  let modified = formed.changed;
  const cleaned = formed.text.replace(UNSAFE_CHARACTERS, () => {
    modified = true;
    return "\uFFFD";
  });

  const characters = Array.from(cleaned);
  if (characters.length <= maxLength) {
    return { text: cleaned, truncated: false, modified };
  }
  return {
    text: `${characters.slice(0, maxLength).join("")}${TRUNCATION_MARKER}`,
    truncated: true,
    modified
  };
}

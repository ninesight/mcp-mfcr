export const MAX_TEXT_LENGTH = 2000;
export const TRUNCATION_MARKER = "…[zkráceno]";

/**
 * C0/C1 znaky kromě \n a \t, zero-width znaky, bidi override a BOM.
 * Nahrazujeme je viditelným U+FFFD, aby se text nedal vizuálně schovat.
 */
const UNSAFE_CHARACTERS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

export interface SanitizedText {
  text: string;
  truncated: boolean;
  modified: boolean;
}

/** Očistí text z upstreamu a bezpečně ho zkrátí podle počtu Unicode znaků. */
export function sanitizeText(value: string, maxLength: number = MAX_TEXT_LENGTH): SanitizedText {
  const normalized = value.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  let modified = normalized !== value;
  const cleaned = normalized.replace(UNSAFE_CHARACTERS, () => {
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

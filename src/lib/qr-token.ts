const TOKEN_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Generates an 8-character uppercase alphanumeric QR token.
 * Excludes ambiguous characters (0, O, 1, I) for easier manual reading.
 */
export function generateQrToken(
  existingTokens?: Set<string>,
  length = 8
): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let token = "";
    const randomValues = new Uint32Array(length);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      crypto.getRandomValues(randomValues);
    } else {
      for (let i = 0; i < length; i++) {
        randomValues[i] = Math.floor(Math.random() * TOKEN_CHARS.length);
      }
    }

    for (let i = 0; i < length; i++) {
      token += TOKEN_CHARS[randomValues[i] % TOKEN_CHARS.length];
    }

    if (!existingTokens || !existingTokens.has(token)) {
      existingTokens?.add(token);
      return token;
    }
  }

  // Fallback with timestamp suffix if collision persists
  const fallback = `${Date.now().toString(36).toUpperCase()}ABCDEFGH`.slice(
    0,
    length
  );
  existingTokens?.add(fallback);
  return fallback;
}

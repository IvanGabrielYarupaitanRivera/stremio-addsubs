/**
 * Utilidades de subtítulos: descompresión y decodificación de texto.
 *
 * Los enlaces de OpenSubtitles devuelven un `.gz` con codificación CP1252, y
 * Stremio necesita un SRT en UTF-8. Aquí se resuelven las dos cosas.
 */

/** Tabla de los caracteres que CP1252 cambia respecto a Latin-1 (0x80-0x9F). */
const CP1252_SPECIALS = {
  0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†", 0x87: "‡",
  0x88: "ˆ", 0x89: "‰", 0x8a: "Š", 0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž", 0x91: "‘",
  0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0x98: "˜",
  0x99: "™", 0x9a: "š", 0x9b: "›", 0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ",
};

/**
 * Convierte los bytes de un subtítulo en texto.
 *
 * Intenta UTF-8 primero (lo más común hoy); si no es válido, cae a CP1252.
 *
 * @param {ArrayBuffer|Uint8Array} buffer
 * @returns {string}
 */
export function decodeSubtitle(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  try {
    return stripBom(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return stripBom(decodeCp1252(bytes));
  }
}

/**
 * Decodifica bytes asumiendo CP1252 (Latin-1 con extras en 0x80-0x9F).
 *
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function decodeCp1252(bytes) {
  let out = "";
  for (const byte of bytes) {
    out += CP1252_SPECIALS[byte] ?? String.fromCharCode(byte);
  }
  return out;
}

/**
 * Descomprime un buffer si está en gzip; si no, lo devuelve tal cual.
 *
 * @param {ArrayBuffer} buffer
 * @returns {Promise<Uint8Array>}
 */
export async function maybeGunzip(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    return bytes;
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Quita el BOM si el archivo lo trae.
 *
 * @param {string} text
 * @returns {string}
 */
function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Bloques de publicidad que algunos subtítulos traen al principio. */
const AD_PATTERN = /osdb\.link|opensubtitles\.org|conviértete en miembro|watch online/i;

/** Un bloque de publicidad nunca es más largo que esto. */
const AD_MAX_LENGTH = 200;

/**
 * Limpia un SRT: quita bloques de publicidad y renumera las líneas.
 *
 * @param {string} text
 * @returns {string}
 */
export function cleanSrt(text) {
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const kept = [];
  for (const block of blocks) {
    const lines = block.split("\n");
    const timeIndex = lines.findIndex((line) => line.includes("-->"));
    if (timeIndex === -1) continue;
    const body = lines.slice(timeIndex + 1).join("\n").trim();
    if (AD_PATTERN.test(body) && body.length < AD_MAX_LENGTH) continue;
    kept.push([lines[timeIndex], body]);
  }

  return kept
    .map(([time, body], index) => `${index + 1}\n${time}\n${body}`)
    .join("\n\n")
    .concat("\n");
}

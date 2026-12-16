/**
 * Utilidades de subtítulos: descompresión, decodificación, tiempos y limpieza.
 *
 * Los enlaces de OpenSubtitles devuelven un `.gz` con codificación CP1252, y
 * Stremio necesita un SRT en UTF-8. Aquí se resuelven las dos cosas, además de
 * leer y reescribir los tiempos para poder re-sincronizar.
 */

/** Tabla de los caracteres que CP1252 cambia respecto a Latin-1 (0x80-0x9F). */
const CP1252_SPECIALS = {
  0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†", 0x87: "‡",
  0x88: "ˆ", 0x89: "‰", 0x8a: "Š", 0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž", 0x91: "‘",
  0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0x98: "˜",
  0x99: "™", 0x9a: "š", 0x9b: "›", 0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ",
};

/** Marca de tiempo de una línea SRT. */
const TIME_LINE = /(\d\d):(\d\d):(\d\d)[,.](\d\d\d)\s*-->\s*(\d\d):(\d\d):(\d\d)[,.](\d\d\d)/;

/** Bloques de publicidad que algunos subtítulos traen al principio. */
const AD_PATTERN =
  /osdb\.link|opensubtitles\.[a-z]{2,4}|conviértete en miembro|watch online|califica este subt[ií]tulo|subtitulado por|cansado de buscar|subtitles for any video|descarga(la|r)? (la )?app|https?:\/\/|www\./i;

/** Un bloque de publicidad nunca es más largo que esto. */
const AD_MAX_LENGTH = 200;

/**
 * Convierte los bytes de un subtítulo en texto.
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

  return kept.map(([time, body], index) => `${index + 1}\n${time}\n${body}`).join("\n\n") + "\n";
}

/**
 * Segundos de inicio de cada línea del subtítulo.
 *
 * @param {string} text
 * @returns {number[]}
 */
export function startTimes(text) {
  const times = [];
  for (const line of text.split("\n")) {
    const match = TIME_LINE.exec(line);
    if (match) times.push(toSeconds(match, 1));
  }
  return times;
}

/**
 * Suma un desfase a todos los tiempos del subtítulo.
 *
 * @param {string} text
 * @param {number} shift segundos (positivo = más tarde)
 * @returns {string}
 */
export function shiftSrt(text, shift) {
  return text
    .split("\n")
    .map((line) => {
      const match = TIME_LINE.exec(line);
      if (!match) return line;
      const start = Math.max(0, toSeconds(match, 1) + shift);
      const end = Math.max(0, toSeconds(match, 5) + shift);
      return `${formatTime(start)} --> ${formatTime(end)}`;
    })
    .join("\n");
}

/**
 * Convierte los grupos 1-4 (o 5-8) de una marca de tiempo a segundos.
 *
 * @param {RegExpExecArray} match
 * @param {number} offset
 * @returns {number}
 */
function toSeconds(match, offset) {
  return (
    Number(match[offset]) * 3600 +
    Number(match[offset + 1]) * 60 +
    Number(match[offset + 2]) +
    Number(match[offset + 3]) / 1000
  );
}

/**
 * Formatea segundos como `HH:MM:SS,mmm`.
 *
 * @param {number} seconds
 * @returns {string}
 */
function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const whole = Math.floor(seconds % 60);
  const millis = Math.round((seconds - Math.floor(seconds)) * 1000);
  const padded = (value, size) => String(value).padStart(size, "0");
  return `${padded(hours, 2)}:${padded(minutes, 2)}:${padded(whole, 2)},${padded(millis, 3)}`;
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

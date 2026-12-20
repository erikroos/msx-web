// MSX-tekenset "International" (BR-35, ADR-0014). Binnen de interpreter zijn
// strings gewone Unicode; alleen CHR$, ASC en SPRITE$-bytes vertalen.
//
// Bron voor 128–254: openMSX, share/unicodemaps/character_set_mappings/
// MSXVID.TXT (uit Unicode L2/21-235). Code 255 is de cursor en heeft geen teken.

const CURSOR = 0;

/** Unicode-codepunt per MSX-code, vanaf 128. */
// biome-ignore format: 8 per regel, zodat de tabel naast de bron te leggen is
const HIGH: readonly number[] = [
  // 80
  0x00c7, 0x00fc, 0x00e9, 0x00e2, 0x00e4, 0x00e0, 0x00e5, 0x00e7,
  0x00ea, 0x00eb, 0x00e8, 0x00ef, 0x00ee, 0x00ec, 0x00c4, 0x00c5,
  // 90
  0x00c9, 0x00e6, 0x00c6, 0x00f4, 0x00f6, 0x00f2, 0x00fb, 0x00f9,
  0x00ff, 0x00d6, 0x00dc, 0x00a2, 0x00a3, 0x00a5, 0x20a7, 0x0192,
  // A0
  0x00e1, 0x00ed, 0x00f3, 0x00fa, 0x00f1, 0x00d1, 0x00aa, 0x00ba,
  0x00bf, 0x2310, 0x00ac, 0x00bd, 0x00bc, 0x00a1, 0x00ab, 0x00bb,
  // B0
  0x00c3, 0x00e3, 0x0128, 0x0129, 0x00d5, 0x00f5, 0x0168, 0x0169,
  0x0132, 0x0133, 0x00be, 0x223d, 0x25c7, 0x2030, 0x00b6, 0x00a7,
  // C0
  0x2582, 0x259a, 0x2586, 0x1fb82, 0x25ac, 0x1fb85, 0x258e, 0x259e,
  0x258a, 0x1fb87, 0x1fb8a, 0x1fb99, 0x1fb98, 0x1fb6d, 0x1fb6f, 0x1fb6c,
  // D0
  0x1fb6e, 0x1fb9a, 0x1fb9b, 0x2598, 0x2597, 0x259d, 0x2596, 0x1fb96,
  0x0394, 0x2021, 0x03c9, 0x2588, 0x2584, 0x258c, 0x2590, 0x2580,
  // E0
  0x03b1, 0x00df, 0x0393, 0x03c0, 0x03a3, 0x03c3, 0x00b5, 0x03c4,
  0x03a6, 0x0398, 0x03a9, 0x03b4, 0x221e, 0x2205, 0x2208, 0x2229,
  // F0
  0x2261, 0x00b1, 0x2265, 0x2264, 0x2320, 0x2321, 0x00f7, 0x2248,
  0x00b0, 0x2219, 0x00b7, 0x221a, 0x207f, 0x00b2, 0x25a0, CURSOR,
];

/** Plek in het privégebied voor codes zonder UTF-16-teken in het basisvlak. */
const PRIVATE_BASE = 0xe000;

/** Wat de renderer toont voor die codes; alles uit U+2500–U+25FF. */
const SUBSTITUTES: Readonly<Record<number, string>> = {
  195: '▔',
  197: '▀',
  201: '▕',
  202: '▐',
  203: '▨',
  204: '▧',
  205: '▼',
  206: '▲',
  207: '▶',
  208: '◀',
  209: '▤',
  210: '▥',
  215: '▒',
  255: '▮',
};

const CHARS: readonly string[] = Array.from({ length: 256 }, (_, code) => {
  if (code < 128) return String.fromCharCode(code);
  const unicode = HIGH[code - 128] as number;
  const usable = unicode !== CURSOR && unicode <= 0xffff;
  return String.fromCharCode(usable ? unicode : PRIVATE_BASE + code);
});

const CODES: ReadonlyMap<string, number> = new Map(CHARS.map((ch, code) => [ch, code]));

/** Het teken bij een MSX-code 0–255. */
export function msxChar(code: number): string {
  return CHARS[code] as string;
}

/** De MSX-code van een teken; `?` (63) als het niet in de tabel staat. */
export function msxCode(ch: string): number {
  return CODES.get(ch) ?? 63;
}

/** Het teken om te tonen voor de inhoud van een schermcel. */
export function displayChar(charCode: number): string {
  return SUBSTITUTES[charCode - PRIVATE_BASE] ?? String.fromCharCode(charCode);
}

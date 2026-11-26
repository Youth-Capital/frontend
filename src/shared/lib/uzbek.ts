/**
 * The 2026 Uzbek Latin reform, applied to a string.
 *
 *     G' g'  ->  Ğ ğ        O' o'  ->  Ö ö
 *     Sh sh  ->  Ş ş        Ch ch  ->  Ç ç
 *
 * The platform's own Uzbek is written in the new letters already; this exists
 * for text that arrives from somewhere else and is known to be Uzbek. Today
 * that is one caller: the date library's Uzbek locale, which still spells
 * `Dushanba`, `Chorshanba`, `1-chi chorak` and `tushdan keyin` the old way.
 *
 * It is deliberately NOT a general-purpose converter and must not be pointed
 * at arbitrary strings. `sh` and `ch` are ordinary English letter pairs, so
 * running this over a mixed or English string turns `dashboard` into
 * `daşboard`. Use it only where the input is Uzbek by construction.
 *
 * The apostrophe is only consumed as part of `o'` and `g'`. The one in
 * `ma'lumot` is the tutuq belgisi — the twenty-ninth letter of the new
 * alphabet — and doing the paired letters first is what keeps them apart.
 * Every apostrophe variant is accepted on the way in, because the same text
 * arrives with ASCII quotes from one source and typographic ones from another.
 */

/** Applied in order: the paired letters first, so their apostrophe is gone. */
const RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/O['’‘ʻʼ`´]/g, "Ö"],
  [/o['’‘ʻʼ`´]/g, "ö"],
  [/G['’‘ʻʼ`´]/g, "Ğ"],
  [/g['’‘ʻʼ`´]/g, "ğ"],
  [/SH/g, "Ş"],
  [/Sh/g, "Ş"],
  [/sh/g, "ş"],
  [/CH/g, "Ç"],
  [/Ch/g, "Ç"],
  [/ch/g, "ç"],
];

export function toReformed(text: string): string {
  if (!text) return text;
  return RULES.reduce((out, [pattern, letter]) => out.replace(pattern, letter), text);
}

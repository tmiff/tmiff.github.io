import type { Locale } from "../types";

// Three marks may be used inside a text in pages.json:
//   \n     starts a new line at every screen width.
//   <wbr>  marks where a line may wrap when the screen is too narrow for it, so a line never wraps
//          in the middle of a phrase. In English, keep the space after the mark: "open<wbr> on".
//   [label](filmfreeway)  links the label to the FilmFreeway submission page. Keep the label in one phrase.
const PHRASE_MARK = "<wbr>";
const FILMFREEWAY_LINK = /\[([^\]]+)\]\(filmfreeway\)/g;

export function textLines(text: string): string[][] {
  return text.split("\n").map((line) => line.split(PHRASE_MARK));
}

// The pieces of one phrase, where every second piece is the label of a FilmFreeway link.
export function linkPieces(phrase: string): string[] {
  return phrase.split(FILMFREEWAY_LINK);
}

// The same text as one plain line, for places that cannot show line breaks, such as meta tags.
export function plainText(text: string, locale: Locale): string {
  return text.replace(FILMFREEWAY_LINK, "$1").replaceAll(PHRASE_MARK, "").replaceAll("\n", locale === "ja" ? "" : " ");
}

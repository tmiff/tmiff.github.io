export type Locale = "en" | "ja";
export type PageKey =
  | "home"
  | "about"
  | "submit"
  | "rules"
  | "selection"
  | "awards"
  | "winners"
  | "faq"
  | "contact"
  | "privacy"
  | "terms"
  | "verify";

export interface ContentSection {
  id: string;
  title: string;
  body: string[];
  items: string[];
}

export interface PageContent {
  seoTitle: string;
  eyebrow: string;
  title: string;
  intro: string;
  sections: ContentSection[];
}

export interface ImageSlotRecord {
  id: string;
  page: string;
  file: string;
  width: number;
  height: number;
  ratio: string;
  safeCrop: { x: string; y: string };
  alt: Record<Locale, string>;
  prompt: string;
  rightsStatus: string;
  approvalStatus: string;
  sourceRecord: string | null;
  display?: {
    position: string;
    mobilePosition?: string;
    scale?: number;
    mobileScale?: number;
  };
}

// A poster or still shown beside a film on the results page. Each image keeps its own shape.
export interface FilmStill {
  src: string;
  width: number;
  height: number;
  alt: Record<Locale, string>;
  // Where the file came from, and whether the film's makers have agreed to its use on the site.
  source: string;
  rightsStatus: "pending-confirmation" | "approved";
}

export interface WinnerRecord {
  cycleId: string;
  publishedAt: string;
  localeTitles: Record<Locale, string>;
  noAwards?: Array<{
    divisionId: "short" | "feature" | "documentary-pv";
    categoryId: string;
  }>;
  // Awards are shown in the order they appear here, which is the order the festival announces them.
  awards: Array<{
    // Omitted when the work does not belong to a runtime division, such as a screenplay.
    divisionId?: "short" | "feature" | "documentary-pv";
    // Required for a winner. An Honorable Mention is not given in a category, so it has none.
    categoryId?: string;
    // The award name as announced and printed for this cycle, when it differs from the category list
    // (for example 最優秀俳優賞 for best-actor).
    awardName?: Record<Locale, string>;
    // An Honorable Mention is listed after the winners and is shown as 佳作 / Honorable Mention.
    tier?: "winner" | "honorable-mention";
    filmTitle: string;
    // The title line exactly as printed on the certificate, when it says more than the film title
    // (for example “Gioiello” by Mika Kobayashi). Falls back to filmTitle.
    displayTitle?: string;
    recipientName: string;
    recipientCredit: "director" | "writer" | "actor";
    // For an award given to a person (director, actor): the name leads, as on the certificate, with the
    // film title under it.
    recipientFirst?: boolean;
    // The film's director, credited under the film title when the award went to someone else.
    directorName?: string;
    // Present only when the printed certificate carries an ID that the verify page can check.
    certificateId?: string;
    still?: FilmStill;
  }>;
  // The film shown as the opening screening of the awards event. It is not an award; it is listed
  // first, apart from the results.
  openingScreening?: {
    filmTitle: string;
    // The title line shown on the page, when it says more than the film title.
    displayTitle?: string;
    // File name for the title image, when the film title has no Latin letters to make one from.
    titleSlug?: string;
    directorName: string;
    still?: FilmStill;
  };
  // Films shown as special screenings at the event. They are not awards; they follow the opening
  // screening, in the order shown, apart from the results.
  specialScreenings?: Array<{
    filmTitle: string;
    directorName: string;
    still?: FilmStill;
  }>;
}

// The page behind a News item. Texts may use the marks described in config/text.ts.
export interface NewsArticle {
  slug: string;
  title: Record<Locale, string>;
  lead: Record<Locale, string>;
  sections: Array<{
    id: string;
    title: Record<Locale, string>;
    facts: Array<{ label: Record<Locale, string>; value: Record<Locale, string> }>;
    // "filmfreeway" stands for the FilmFreeway submission page set in config/site.json.
    link: { href: string; label: Record<Locale, string> };
  }>;
}

export interface NewsItem {
  id: string;
  date: string;
  title: Record<Locale, string>;
  href: Record<Locale, string>;
  // Present when the item has a page of its own at /news/<slug>/ and /ja/news/<slug>/.
  article?: NewsArticle;
}

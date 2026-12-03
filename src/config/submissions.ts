import rawFees from "./submission-fees.json";
import rawSchedule from "./schedule.json";
import type { Locale } from "../types";

export type SubmissionCycleId =
  | "opening"
  | "submission-deadline"
  | "nomination-notification"
  | "award-results";

export interface SubmissionCycleItem {
  id: SubmissionCycleId;
  date: string;
}

export interface SubmissionFeeCategory {
  id: string;
  en: string;
  ja: string;
  regular: { standard: number; gold: number };
  final: { standard: number; gold: number };
}

export const submissionCycle = rawSchedule.submissionCycle as SubmissionCycleItem[];
export const deadlineTimeAuthority = rawSchedule.deadlineTimeAuthority;
export const submissionFeeCurrency = rawFees.currency;
export const submissionFeeCategories = rawFees.categories as SubmissionFeeCategory[];

const cycleLabels: Record<Locale, Record<SubmissionCycleId, { title: string; timing: string }>> = {
  ja: {
    opening: { title: "募集開始", timing: "11月16日" },
    "submission-deadline": { title: "応募締切", timing: "12月11日" },
    "nomination-notification": { title: "ノミネート通知", timing: "12月14日" },
    "award-results": { title: "受賞結果発表", timing: "会場開催日<wbr>（12月19日・土）" }
  },
  en: {
    opening: { title: "Opening Date", timing: "November 16" },
    "submission-deadline": { title: "Submission Deadline", timing: "December 11" },
    "nomination-notification": { title: "Nomination Notification", timing: "December 14" },
    "award-results": { title: "Award Results Announcement", timing: "Event day\n(Saturday,<wbr> December 19)" }
  }
};

export function getSubmissionCycle(locale: Locale) {
  return submissionCycle.map((item) => ({ ...item, ...cycleLabels[locale][item.id] }));
}

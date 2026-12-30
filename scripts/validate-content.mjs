import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import sharp from "sharp";

const root = process.cwd();
const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"));
const errors = [];

const en = readJson("src/content/en/pages.json");
const ja = readJson("src/content/ja/pages.json");
const schedule = readJson("src/config/schedule.json");
const submissionFees = readJson("src/config/submission-fees.json");
const awards = readJson("src/config/awards.json");
const imageSlots = readJson("src/config/image-slots.json");
const winners = readJson("src/content/winners/records.json");
const winnerTitleImages = readJson("src/content/winners/title-images.json");
const news = readJson("src/content/news/items.json");

function section(page, id) {
  return page?.sections?.find((item) => item.id === id);
}

function requireTokens(value, tokens, label) {
  const text = JSON.stringify(value || {});
  for (const token of tokens) if (!text.includes(token)) errors.push(`Missing bilingual fact token ${token} in ${label}`);
}

function forbidPublicTokens(value, tokens, label) {
  const text = JSON.stringify(value || {}).toLowerCase();
  for (const token of tokens) {
    if (text.includes(token.toLowerCase())) errors.push(`Internal-facing token ${token} must not appear in ${label}`);
  }
}

const enKeys = Object.keys(en).sort();
const jaKeys = Object.keys(ja).sort();
if (JSON.stringify(enKeys) !== JSON.stringify(jaKeys)) {
  errors.push(`Page keys differ: en=${enKeys.join(",")} ja=${jaKeys.join(",")}`);
}

for (const key of enKeys) {
  const enPage = en[key];
  const jaPage = ja[key];
  if (!jaPage) continue;
  for (const field of ["seoTitle", "eyebrow", "title", "intro"]) {
    if (!String(enPage[field] || "").trim()) errors.push(`Missing en.${key}.${field}`);
    if (!String(jaPage[field] || "").trim()) errors.push(`Missing ja.${key}.${field}`);
  }
  const enIds = enPage.sections.map((section) => section.id);
  const jaIds = jaPage.sections.map((section) => section.id);
  if (JSON.stringify(enIds) !== JSON.stringify(jaIds)) {
    errors.push(`Section IDs differ on ${key}: en=${enIds.join(",")} ja=${jaIds.join(",")}`);
  }
  for (let index = 0; index < Math.min(enPage.sections.length, jaPage.sections.length); index += 1) {
    const enSection = enPage.sections[index];
    const jaSection = jaPage.sections[index];
    if (enSection.items.length !== jaSection.items.length) {
      errors.push(`Item count differs on ${key}.${enSection.id}`);
    }
    if (enSection.body.length !== jaSection.body.length) {
      errors.push(`Paragraph count differs on ${key}.${enSection.id}`);
    }
  }
}

if (schedule.durationBoundarySeconds !== 1800) errors.push("Duration boundary must be 1800 seconds.");
if (schedule.maxFinalistsPerDivision !== 5) errors.push("Maximum finalists per division must be 5.");
if (schedule.timezone !== "Asia/Tokyo") errors.push("Operational timezone must be Asia/Tokyo.");
if (schedule.deadlineTimeAuthority !== "FilmFreeway") errors.push("Deadline times must defer to FilmFreeway.");
const expectedSubmissionCycle = [
  { id: "opening", date: "2026-12-21" },
  { id: "submission-deadline", date: "2027-01-16" },
  { id: "nomination-notification", date: "2027-01-21" },
  { id: "award-results", date: "2027-02-21" }
];
if (JSON.stringify(schedule.submissionCycle) !== JSON.stringify(expectedSubmissionCycle)) {
  errors.push("Public submission cycle differs from the approved 3rd edition schedule.");
}
if (JSON.stringify(awards.divisions.map((item) => item.id)) !== JSON.stringify(["short", "feature", "documentary-pv"])) errors.push("Award divisions must be short, feature and documentary-pv in that order.");
if (awards.categories.length !== 12) errors.push("There must be exactly twelve configured award categories.");
const expectedMilestones = ["preselection:", "human-review:", "dual-approval:", "publication:last-day"];
const actualMilestones = schedule.milestones.map((item) => `${item.id}:${item.days || ""}`);
if (JSON.stringify(actualMilestones) !== JSON.stringify(expectedMilestones)) errors.push(`Monthly milestones differ from the approved contract: ${actualMilestones.join(", ")}`);
const expectedAwardIds = ["best-feature-film", "best-short-film", "best-documentary", "best-director", "best-cinematography", "best-producer", "best-writer", "best-actor", "best-actress", "best-supporting-actor", "best-supporting-actress", "best-promotional-video"];
if (JSON.stringify(awards.categories.map((item) => item.id)) !== JSON.stringify(expectedAwardIds)) errors.push("Award category IDs or ordering differ from the approved contract.");
const expectedFeeRows = new Map([
  ["best-feature-film", [45, 35]],
  ["best-short-film", [35, 25]],
  ["best-documentary", [45, 35]],
  ["best-promotional-video", [35, 25]],
  ["best-director", [25, 15]],
  ["best-cinematography", [25, 15]],
  ["best-producer", [25, 15]],
  ["best-writer", [25, 15]],
  ["best-actor", [25, 15]],
  ["best-actress", [25, 15]],
  ["best-supporting-actor", [25, 15]],
  ["best-supporting-actress", [25, 15]],
  ["all-categories", [200, 130]]
]);
if (submissionFees.currency !== "USD") errors.push("Submission fee currency must be USD.");
if (!submissionFees.source || !submissionFees.verifiedAt) errors.push("Submission fee source record is incomplete.");
if (submissionFees.categories.length !== expectedFeeRows.size) errors.push("Submission fee table must contain thirteen categories.");
if (JSON.stringify(submissionFees.categories.map((item) => item.id)) !== JSON.stringify([...expectedFeeRows.keys()])) {
  errors.push("Submission fee category IDs or ordering differ from the FilmFreeway record.");
}
for (const category of submissionFees.categories) {
  const expected = expectedFeeRows.get(category.id);
  if (!expected) {
    errors.push(`Unexpected submission fee category: ${category.id}`);
    continue;
  }
  const actual = [category.regular.standard, category.regular.gold];
  if (JSON.stringify(actual) !== JSON.stringify(expected)) errors.push(`Submission fees differ from the verified FilmFreeway record: ${category.id}`);
  if (!String(category.en || "").trim() || !String(category.ja || "").trim()) errors.push(`Submission fee category label is incomplete: ${category.id}`);
}
const expectedAwardDivisions = new Map([
  ["best-feature-film", ["feature"]],
  ["best-short-film", ["short"]],
  ["best-documentary", ["documentary-pv"]],
  ["best-director", ["short", "feature"]],
  ["best-cinematography", ["short", "feature"]],
  ["best-producer", ["short", "feature"]],
  ["best-writer", ["short", "feature"]],
  ["best-actor", ["short", "feature"]],
  ["best-actress", ["short", "feature"]],
  ["best-supporting-actor", ["short", "feature"]],
  ["best-supporting-actress", ["short", "feature"]],
  ["best-promotional-video", ["documentary-pv"]]
]);
if (awards.allowMultipleAwardsPerFilm !== true) errors.push("Multiple awards per film must remain allowed.");
if (awards.winnerRequiredPerCategory !== false) errors.push("A winner must not be required when no submitted film meets the published criteria.");
if (awards.allowNoAwardPerCategory !== true) errors.push("No Award must be permitted for each individual category.");
for (const award of awards.categories) {
  if (!String(award.en || "").trim() || !String(award.ja || "").trim()) errors.push(`Award label is incomplete: ${award.id}`);
  if (JSON.stringify(award.divisions) !== JSON.stringify(expectedAwardDivisions.get(award.id))) {
    errors.push(`Award division mapping differs from the approved contract: ${award.id}`);
  }
}

requireTokens(section(en.submit, "deadlines"), ["January 16", "February 21", "FilmFreeway"], "en.submit.deadlines");
requireTokens(section(ja.submit, "deadlines"), ["1月16日", "2月21日", "FilmFreeway"], "ja.submit.deadlines");
requireTokens(fs.readFileSync(path.join(root, "src/config/submissions.ts"), "utf8"), ["12月21日", "1月16日", "1月21日", "2月21日", "December 21", "January 16", "January 21", "February 21"], "the schedule table");
requireTokens(section(en.rules, "duration"), ["30:00", "30:01"], "en.rules.duration");
requireTokens(section(ja.rules, "duration"), ["30分00秒", "30分01秒"], "ja.rules.duration");
requireTokens(section(en.home, "monthly-cycle"), ["Submit page"], "en.home.monthly-cycle");
requireTokens(section(ja.home, "monthly-cycle"), ["応募ページ"], "ja.home.monthly-cycle");
requireTokens(section(en.faq, "result"), ["in-person event", "FilmFreeway"], "en.faq.result");
requireTokens(section(ja.faq, "result"), ["会場開催", "FilmFreeway"], "ja.faq.result");
forbidPublicTokens(en, ["pre-release", "preview mode", "FilmFreeway CSV", "approval record", "audit record", "private operations system", "not configured", "dual approval", "35:00", "35:01", "35 minutes", "12:00 JST", "zero eligible submissions", "21st of the previous month", "USD 40 per entry", "23:59 JST"], "English public content");
forbidPublicTokens(ja, ["公開前", "プレビュー", "CSV", "承認記録", "監査記録", "運営システム", "連携は未設定", "2名承認", "35分", "月末12:00", "対象作品が0本", "前月21日", "1作品あたり40米ドル", "20日23:59"], "Japanese public content");

const allowedSlots = new Map([
  ["home-hero", [1672, 941]],
  ["about-editorial", [2400, 1350]],
  ["selection-process", [2400, 1350]],
  ["film-submission", [1828, 860]],
  ["submission-rules", [1750, 899]],
  ["awards-materials", [2400, 1350]],
  ["home-screening", [1942, 809]],
  ["home-in-person", [1536, 1024]],
  ["home-sim-studio", [2371, 709]],
  ["home-online-experience", [1200, 1500]],
  ["home-production-craft", [1672, 941]],
  ["home-awards-craft", [1536, 1024]],
  ["submit-production", [1536, 1024]],
  ["rules-rights", [1536, 1024]],
  ["contact-still-life", [1536, 1024]]
]);
const requiredSlotIds = ["home-hero", "about-editorial", "selection-process", "film-submission", "awards-materials", "home-screening", "home-in-person"];
const configuredSlotIds = new Set(imageSlots.map((slot) => slot.id));
for (const id of requiredSlotIds) if (!configuredSlotIds.has(id)) errors.push(`Required image slot is missing: ${id}`);
if (configuredSlotIds.size !== imageSlots.length) errors.push("Image slot IDs must be unique.");

for (const slot of imageSlots) {
  const expected = allowedSlots.get(slot.id);
  if (!expected) {
    errors.push(`Unexpected image slot: ${slot.id}`);
    continue;
  }
  if (slot.width !== expected[0] || slot.height !== expected[1]) {
    errors.push(`Wrong dimensions for ${slot.id}: ${slot.width}x${slot.height}`);
  }
  if (!slot.safeCrop?.x || !slot.safeCrop?.y || !slot.alt?.en || !slot.alt?.ja || !slot.prompt) {
    errors.push(`Incomplete image ledger record: ${slot.id}`);
  }
  if (slot.rightsStatus !== "pending-generation") {
    const filePath = path.join(root, "public", slot.file.replace(/^\//, ""));
    if (!fs.existsSync(filePath)) {
      errors.push(`Generated image file is missing: ${slot.file}`);
    } else {
      const metadata = await sharp(filePath).metadata();
      if (metadata.width !== slot.width || metadata.height !== slot.height) {
        errors.push(`Actual dimensions for ${slot.id} are ${metadata.width}x${metadata.height}; expected ${slot.width}x${slot.height}.`);
      }
    }
  }
}

const certificateIds = new Set();
const validCategoryIds = new Set(awards.categories.map((item) => item.id));
const validDivisionIds = new Set(awards.divisions.map((item) => item.id));
const categoryById = new Map(awards.categories.map((item) => [item.id, item]));
const validTiers = new Set(["winner", "honorable-mention"]);
const validStillRights = new Set(["pending-confirmation", "approved"]);
// A poster or still beside a film: the file must exist at the recorded size, carry alt text in both
// languages, and record where it came from and whether its use has been agreed.
async function checkStill(still, label) {
  if (!still) return;
  if (!still.alt?.en || !still.alt?.ja) errors.push(`Film still requires English and Japanese alt text: ${label}`);
  if (!still.source) errors.push(`Film still requires a source: ${label}`);
  if (!validStillRights.has(still.rightsStatus)) errors.push(`Unknown rights status for film still in ${label}: ${still.rightsStatus}`);
  const filePath = path.join(root, "public", (still.src || "").replace(/^\//, ""));
  if (!still.src || !fs.existsSync(filePath)) {
    errors.push(`Film still file not found for ${label}: ${still.src}`);
  } else {
    const metadata = await sharp(filePath).metadata();
    if (metadata.width !== still.width || metadata.height !== still.height) {
      errors.push(`Film still for ${label} is ${metadata.width}x${metadata.height}; recorded as ${still.width}x${still.height}.`);
    }
  }
}
const validCredits = new Set(["director", "writer", "actor"]);
// A published cycle lists only the awards that were given. Categories without a winner are not
// required to appear; when they do appear under noAwards, they must not contradict a winner.
for (const cycle of winners) {
  if (!/^\d{4}-\d{2}$/.test(cycle.cycleId)) errors.push(`Invalid cycle ID: ${cycle.cycleId}`);
  if (!cycle.localeTitles?.en || !cycle.localeTitles?.ja) errors.push(`Missing localized cycle title: ${cycle.cycleId}`);
  if ((cycle.awards || []).length === 0) errors.push(`Published cycle ${cycle.cycleId} must list at least one award.`);
  const outcomeKeys = new Set();
  for (const award of cycle.awards || []) {
    const label = `${cycle.cycleId} ${award.filmTitle || award.categoryId}`;
    const tier = award.tier ?? "winner";
    // A winner is given in a category; an Honorable Mention is not.
    if (tier === "winner" && award.categoryId === undefined) errors.push(`Winner requires an award category: ${label}`);
    if (award.categoryId !== undefined && !validCategoryIds.has(award.categoryId)) errors.push(`Unknown award category: ${award.categoryId}`);
    if (award.divisionId !== undefined) {
      if (!validDivisionIds.has(award.divisionId)) errors.push(`Unknown division: ${award.divisionId}`);
      if (validCategoryIds.has(award.categoryId) && validDivisionIds.has(award.divisionId) && !categoryById.get(award.categoryId).divisions.includes(award.divisionId)) {
        errors.push(`Award category ${award.categoryId} does not apply to division ${award.divisionId}.`);
      }
    }
    if (award.awardName !== undefined && (!award.awardName.en || !award.awardName.ja)) errors.push(`Award name requires English and Japanese: ${label}`);
    if (!validTiers.has(tier)) errors.push(`Unknown award tier in ${label}: ${tier}`);
    if (!validCredits.has(award.recipientCredit)) errors.push(`Unknown recipient credit in ${label}: ${award.recipientCredit}`);
    // Only one winner per category and division; Honorable Mentions may sit beside a winner.
    if (tier === "winner") {
      const outcomeKey = `${award.divisionId ?? "none"}:${award.categoryId}`;
      if (outcomeKeys.has(outcomeKey)) errors.push(`Duplicate award outcome in ${cycle.cycleId}: ${outcomeKey}`);
      outcomeKeys.add(outcomeKey);
    }
    if (!award.filmTitle || !award.recipientName) errors.push(`Incomplete award record in ${label}`);
    // Film titles are shown as images in the certificate typeface (npm run generate:winner-titles).
    const titleImage = winnerTitleImages[`${cycle.cycleId}:${award.filmTitle}`];
    if (!titleImage) errors.push(`Missing title image for ${label}; run npm run generate:winner-titles.`);
    else if (!fs.existsSync(path.join(root, "public", titleImage.src))) errors.push(`Title image file not found for ${label}: ${titleImage.src}`);
    if (award.recipientFirst) {
      const nameImage = winnerTitleImages[`${cycle.cycleId}:recipient:${award.recipientName}`];
      if (!nameImage) errors.push(`Missing name image for ${label}: ${award.recipientName}; run npm run generate:winner-titles.`);
      else if (!fs.existsSync(path.join(root, "public", nameImage.src))) errors.push(`Name image file not found for ${label}: ${nameImage.src}`);
      if (award.recipientCredit !== "director" && !award.directorName) errors.push(`Award to a person requires the film's director in ${label}`);
    }
    if (award.certificateId !== undefined) {
      if (!award.certificateId) errors.push(`Empty certificate ID in ${label}`);
      if (certificateIds.has(award.certificateId)) errors.push(`Duplicate certificate ID: ${award.certificateId}`);
      certificateIds.add(award.certificateId);
    }
    await checkStill(award.still, label);
  }
  const screenings = [
    ...(cycle.openingScreening ? [{ film: cycle.openingScreening, label: `${cycle.cycleId} opening screening` }] : []),
    ...(cycle.specialScreenings || []).map((film) => ({ film, label: `${cycle.cycleId} special screening ${film.filmTitle || ""}` }))
  ];
  for (const { film, label } of screenings) {
    if (!film.filmTitle || !film.directorName) errors.push(`Incomplete screening record in ${label}`);
    const titleImage = winnerTitleImages[`${cycle.cycleId}:${film.filmTitle}`];
    if (!titleImage) errors.push(`Missing title image for ${label}; run npm run generate:winner-titles.`);
    else if (!fs.existsSync(path.join(root, "public", titleImage.src))) errors.push(`Title image file not found for ${label}: ${titleImage.src}`);
    await checkStill(film.still, label);
  }
  for (const noAward of cycle.noAwards || []) {
    if (!validCategoryIds.has(noAward.categoryId)) errors.push(`Unknown No Award category: ${noAward.categoryId}`);
    if (!validDivisionIds.has(noAward.divisionId)) errors.push(`Unknown No Award division: ${noAward.divisionId}`);
    if (validCategoryIds.has(noAward.categoryId) && validDivisionIds.has(noAward.divisionId) && !categoryById.get(noAward.categoryId).divisions.includes(noAward.divisionId)) {
      errors.push(`No Award category ${noAward.categoryId} does not apply to division ${noAward.divisionId}.`);
    }
    const outcomeKey = `${noAward.divisionId}:${noAward.categoryId}`;
    if (outcomeKeys.has(outcomeKey)) errors.push(`Duplicate award outcome in ${cycle.cycleId}: ${outcomeKey}`);
    outcomeKeys.add(outcomeKey);
  }
}

const newsIds = new Set();
const newsSlugs = new Set();
for (const item of news) {
  const requireBoth = (value, label) => {
    for (const locale of ["en", "ja"]) if (!String(value?.[locale] || "").trim()) errors.push(`Missing ${locale} ${label} in news item ${item.id}`);
  };
  if (newsIds.has(item.id)) errors.push(`Duplicate news item: ${item.id}`);
  newsIds.add(item.id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date || "")) errors.push(`News date must be YYYY-MM-DD: ${item.id}`);
  requireBoth(item.title, "title");
  requireBoth(item.href, "href");
  if (!item.article) continue;
  const { slug, title, lead, sections } = item.article;
  if (!/^[a-z0-9-]+$/.test(slug || "") || newsSlugs.has(slug)) errors.push(`News page address is missing or repeated: ${item.id}`);
  newsSlugs.add(slug);
  if (item.href?.en !== `/news/${slug}/` || item.href?.ja !== `/ja/news/${slug}/`) errors.push(`News item must link to its own page: ${item.id}`);
  requireBoth(title, "page title");
  requireBoth(lead, "page lead");
  for (const part of sections) {
    requireBoth(part.title, `section title (${part.id})`);
    for (const fact of part.facts) {
      requireBoth(fact.label, `label (${part.id})`);
      requireBoth(fact.value, `value (${part.id})`);
    }
    requireBoth(part.link?.label, `link label (${part.id})`);
    if (part.link?.href !== "filmfreeway" && !/^https:\/\//.test(part.link?.href || "")) errors.push(`News link must be "filmfreeway" or an https address: ${item.id} (${part.id})`);
  }
}
const thirdEdition = news.find((item) => item.article?.slug === "third-edition")?.article;
requireTokens(thirdEdition, ["12月21日", "1月16日（土）", "1月21日", "2月21日（日）", "December 21", "Saturday, January 16", "January 21", "Sunday, February 21"], "the 3rd edition news page");

const forbiddenPageFiles = ["news", "jury", "partners", "press", "history", "event", "venue"];
for (const page of forbiddenPageFiles) {
  const candidates = [path.join(root, "src/pages", `${page}.astro`), path.join(root, "src/pages/ja", `${page}.astro`)];
  if (candidates.some((candidate) => fs.existsSync(candidate))) errors.push(`Unverified public page must not exist yet: ${page}`);
}

if (errors.length) {
  console.error("Content validation failed:\n" + errors.map((item) => `- ${item}`).join("\n"));
  process.exit(1);
}

console.log(`Content validation passed: ${enKeys.length} bilingual pages, ${winners.length} published award cycles, ${imageSlots.length} image slots.`);

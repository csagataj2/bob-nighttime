import {BOB_MODULE_ID, REGION_KEYS} from "./constants.mjs";

const UUID_LINK_PATTERN = /@UUID\[([^\]]+)\]\{([^}]+)\}/;
const CHECK_TOKEN_PATTERN = /@Check\[([^\]]+)\]/g;

/** @param {string} value */
export function normalizeText(value) {
  return String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** @param {string} value */
function normalizeKey(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** @param {string} html */
function createTemplate(html) {
  const template = document.createElement("template");
  template.innerHTML = String(html ?? "");
  return template;
}

/**
 * Parse a chapter number from a journal name such as "1. The Haunted Shore".
 * @param {string} name
 * @returns {number|null}
 */
function parseChapterNumber(name) {
  const match = /^\s*(\d+)\s*\./.exec(String(name ?? ""));
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isInteger(value) && value >= 1 && value <= REGION_KEYS.length ? value : null;
}

/**
 * Parse one `@Check[...]` token into structured check data.
 * @param {string} inner
 */
export function parseCheckToken(inner) {
  const parts = String(inner ?? "").split("|");
  const type = parts.shift()?.trim() ?? "";
  const check = {raw: `@Check[${inner}]`, type, dc: null, name: "", options: [], traits: []};
  for (const part of parts) {
    const index = part.indexOf(":");
    if (index <= 0) continue;
    const key = part.slice(0, index).trim().toLowerCase();
    const value = part.slice(index + 1).trim();
    if (!value) continue;
    if (key === "dc") {
      const dc = Number(value);
      if (Number.isFinite(dc)) check.dc = dc;
    } else if (key === "name") {
      check.name = value;
    } else if (key === "options") {
      check.options = value.split(",").map((entry) => entry.trim()).filter(Boolean);
    } else if (key === "traits") {
      check.traits = value.split(",").map((entry) => entry.trim()).filter(Boolean);
    }
  }
  return check;
}

/** @param {string} html */
export function parseChecksFromHtml(html) {
  const checks = [];
  for (const match of String(html ?? "").matchAll(CHECK_TOKEN_PATTERN)) {
    checks.push(parseCheckToken(match[1]));
  }
  return checks;
}

/**
 * Find a paragraph inside a rules section by its leading strong label.
 * @param {ParentNode} root
 * @param {string} label
 * @returns {HTMLParagraphElement|null}
 */
function findRulesParagraph(root, label) {
  const wanted = normalizeKey(label);
  for (const paragraph of root.querySelectorAll("p")) {
    const strong = paragraph.querySelector("strong");
    if (!strong) continue;
    if (normalizeKey(strong.textContent) === wanted) return paragraph;
  }
  return null;
}

/**
 * Parse a chapter's Lucid Nightmares journal page.
 * @param {JournalEntryPage} page
 * @param {JournalEntry} journal
 */
function parseLucidPage(page, journal) {
  const chapterNumber = parseChapterNumber(journal.name);
  const key = chapterNumber ? REGION_KEYS[chapterNumber - 1] : null;
  if (!key) return null;

  const content = String(page.text?.content ?? "");
  if (!/resist\s+nightmare/i.test(content)) return null;

  const template = createTemplate(content);
  const stats = template.content.querySelector("section.stats");
  const rules = stats?.querySelector(".rules") ?? stats ?? template.content;

  const resistParagraph = findRulesParagraph(rules, "Resist Nightmare")
    ?? [...rules.querySelectorAll("p")].find((p) => /resist\s+nightmare/i.test(p.textContent));
  const critParagraph = findRulesParagraph(rules, "Critical Failure");
  const researchParagraph = findRulesParagraph(rules, "Research");

  const allChecks = parseChecksFromHtml(content);
  const resistCheck = parseChecksFromHtml(resistParagraph?.innerHTML ?? "")[0]
    ?? allChecks.find((check) => check.type === "will")
    ?? null;
  let dc = resistCheck?.dc ?? null;
  if (!Number.isFinite(dc)) {
    const match = /Resist\s+Nightmare[^@]*@Check\[will\|dc:(\d+)/i.exec(content);
    if (match) dc = Number(match[1]);
  }
  if (!Number.isFinite(dc)) return null;

  const header = stats?.querySelector("header");
  const heading = header?.querySelector("h4, h3, p");
  const title = normalizeText(heading?.textContent ?? header?.textContent ?? "") || page.name || "Nightmare";

  const fvttSection = template.content.querySelector("section.fvtt");
  const effectSource = fvttSection?.innerHTML ?? content;
  const effectMatch = UUID_LINK_PATTERN.exec(effectSource) ?? UUID_LINK_PATTERN.exec(content);

  const options = [...new Set([...(resistCheck?.options ?? []), "lucid-nightmare"])];

  return {
    key,
    chapter: chapterNumber,
    areaTitle: journal.name,
    title,
    dc,
    resistOptions: options,
    phobiaLabel: effectMatch?.[2]?.trim() ?? "",
    phobiaEffectUuid: effectMatch?.[1]?.trim() ?? null,
    critFailHtml: critParagraph?.innerHTML ?? "",
    researchHtml: researchParagraph?.innerHTML ?? "",
    sourceUuid: `JournalEntry.${journal.id}.JournalEntryPage.${page.id}`,
    journalId: journal.id,
    pageId: page.id
  };
}

/**
 * Parse a chapter's Ambushes journal page.
 * @param {JournalEntryPage} page
 * @param {JournalEntry} journal
 */
function parseAmbushPage(page, journal) {
  const chapterNumber = parseChapterNumber(journal.name);
  const key = chapterNumber ? REGION_KEYS[chapterNumber - 1] : null;
  if (!key) return null;

  const content = String(page.text?.content ?? "");
  if (!/@Check\[flat\|/i.test(content) || !/ambush/i.test(content)) return null;

  const template = createTemplate(content);
  const encounter = template.content.querySelector("section.encounter") ?? template.content;
  const header = encounter.querySelector("header");
  const creaturesElement = header?.querySelector(".creatures");
  const creatureMatch = UUID_LINK_PATTERN.exec(creaturesElement?.innerHTML ?? "");

  const levelElement = [...(header?.querySelectorAll("p") ?? [])]
    .find((p) => p !== creaturesElement && normalizeText(p.textContent));
  const level = normalizeText(levelElement?.textContent ?? "");

  const flatCheck = parseChecksFromHtml(content).find((check) => check.type === "flat") ?? null;
  let dc = flatCheck?.dc ?? null;
  if (!Number.isFinite(dc)) {
    const match = /@Check\[flat\|dc:(\d+)/i.exec(content);
    if (match) dc = Number(match[1]);
  }
  if (!Number.isFinite(dc)) return null;

  const rulesElement = encounter.querySelector(".rules");
  const creatureLabel = normalizeText(creatureMatch?.[2] ?? creaturesElement?.textContent ?? "");

  return {
    key,
    chapter: chapterNumber,
    areaTitle: journal.name,
    dc,
    level,
    creatureUuid: creatureMatch?.[1]?.trim() ?? null,
    creatureLabel,
    rulesHtml: rulesElement?.innerHTML ?? "",
    pageName: page.name,
    sourceUuid: `JournalEntry.${journal.id}.JournalEntryPage.${page.id}`,
    journalId: journal.id,
    pageId: page.id
  };
}

function createRegion(key, journal) {
  const chapter = REGION_KEYS.indexOf(key) + 1;
  return {
    key,
    chapter,
    areaTitle: journal?.name ?? `Chapter ${chapter}`,
    journalId: journal?.id ?? null,
    nightmare: null,
    ambush: null
  };
}

/**
 * Discover nightmare and ambush data from the installed Bastion journals.
 * @returns {{key: string, chapter: number, areaTitle: string, journalId: string|null, nightmare: object|null, ambush: object|null}[]}
 */
export function discoverRegions() {
  const regions = new Map();
  const journals = game.journal?.contents ?? game.journal ?? [];
  const getRegion = (key, journal) => {
    if (!regions.has(key)) regions.set(key, createRegion(key, journal));
    const region = regions.get(key);
    if (!region.journalId && journal?.id) {
      region.journalId = journal.id;
      region.areaTitle = journal.name;
    }
    return region;
  };

  for (const journal of journals) {
    const chapterNumber = parseChapterNumber(journal?.name);
    if (!chapterNumber) continue;
    const key = REGION_KEYS[chapterNumber - 1];
    const pages = journal.pages?.contents ?? journal.pages ?? [];
    for (const page of pages) {
      const content = String(page?.text?.content ?? "");
      if (page?.name === "Lucid Nightmares" && /resist\s+nightmare/i.test(content)) {
        const data = parseLucidPage(page, journal);
        if (data) getRegion(key, journal).nightmare = data;
      } else if (/ambush/i.test(page?.name ?? "") && /@Check\[flat\|/i.test(content)) {
        const data = parseAmbushPage(page, journal);
        if (data) getRegion(key, journal).ambush = data;
      }
    }
  }

  return REGION_KEYS
    .map((key) => regions.get(key))
    .filter(Boolean);
}

/**
 * Read the Lucid Nightmares Maximum RP value from the installed journals.
 * @returns {number|null}
 */
export function discoverLucidMaxRP() {
  const journals = game.journal?.contents ?? game.journal ?? [];
  for (const journal of journals) {
    const pages = journal.pages?.contents ?? journal.pages ?? [];
    for (const page of pages) {
      const content = String(page?.text?.content ?? "");
      if (!/Lucid\s+Nightmares:/i.test(content)) continue;
      const htmlMatch = /<strong>Lucid\s+Nightmares:<\/strong>[\s\S]{0,2500}?<strong>Maximum\s+RP<\/strong>\s*(\d+)/i.exec(content);
      if (htmlMatch) {
        const value = Number(htmlMatch[1]);
        if (Number.isFinite(value)) return value;
      }
      const text = content.replace(/<[^>]+>/g, " ");
      const textMatch = /Lucid\s+Nightmares:[\s\S]{0,2500}?Maximum\s+RP\s*(\d+)/i.exec(text);
      if (textMatch) {
        const value = Number(textMatch[1]);
        if (Number.isFinite(value)) return value;
      }
    }
  }
  return null;
}

/**
 * The current Campaign Manager active area id, falling back to the shore.
 * @returns {string}
 */
export function getCurrentAreaKey() {
  try {
    const campaign = game.settings.get(BOB_MODULE_ID, "campaign");
    const id = campaign?.activeArea?.id;
    if (REGION_KEYS.includes(id)) return id;
  } catch(error) {
    console.warn("bob-nighttime | Could not read Bastion Campaign Manager state", error);
  }
  return REGION_KEYS[0];
}

/** @returns {Actor[]} */
export function getPartyActors() {
  const partyMembers = game.actors?.party?.members;
  if (Array.isArray(partyMembers) && partyMembers.length) return [...partyMembers];
  if (partyMembers && typeof partyMembers[Symbol.iterator] === "function") {
    const members = [...partyMembers];
    if (members.length) return members;
  }
  return game.actors?.filter((actor) => {
    if (actor.type !== "character") return false;
    return game.users?.some((user) => !user.isGM && actor.testUserPermission(user, "OWNER"));
  }) ?? [];
}

/**
 * Party members that have at least one token on the active scene.
 * @returns {{id: string, uuid: string, name: string, img: string, tokenCount: number}[]}
 */
export function getPartyMembersForDialog() {
  const tokens = game.scenes?.active?.tokens?.contents ?? game.scenes?.active?.tokens ?? [];
  const members = [];
  for (const actor of getPartyActors()) {
    let tokenCount = 0;
    for (const token of tokens) {
      const tokenActor = token.actor;
      if (!tokenActor) continue;
      if (tokenActor.uuid === actor.uuid || tokenActor.id === actor.id) tokenCount += 1;
    }
    if (tokenCount === 0) continue;
    members.push({
      id: actor.id,
      uuid: actor.uuid,
      name: actor.name,
      img: actor.img ?? actor.prototypeToken?.texture?.src ?? "icons/svg/mystery-man.svg",
      tokenCount
    });
  }
  return members;
}

/**
 * Resolve a world item UUID (for example `Item.abc123`) to an Item document.
 * @param {string|null} uuid
 * @returns {Item|null}
 */
export function resolveItemByUuid(uuid) {
  if (!uuid) return null;
  let item = null;
  try {
    item = fromUuidSync(uuid);
  } catch(error) {
    item = null;
  }
  if (item?.documentName === "Item") return item;
  const id = String(uuid).split(".").pop();
  return id ? game.items?.get(id) ?? null : null;
}

import {NIGHT_TRAITS} from "./constants.mjs";
import {resolveItemByUuid} from "./discovery.mjs";
import {ensureUnsettledEffect} from "./effects.mjs";

const {TextEditor} = foundry.applications.ux;

/** @param {string} value */
export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

/**
 * Enrich Foundry/PF2e inline tokens (links and checks) with a safe fallback.
 * @param {string} html
 * @returns {Promise<string>}
 */
export async function enrichHTML(html) {
  try {
    return await TextEditor.implementation.enrichHTML(String(html ?? ""), {async: true});
  } catch(error) {
    console.warn("bob-nightmares | Could not enrich chat content", error);
    return escapeHTML(html);
  }
}

function capitalize(value) {
  const text = String(value ?? "");
  return text ? `${text[0].toLocaleUpperCase()}${text.slice(1)}` : text;
}

/**
 * Resolve the chapter phobia effect from its journal UUID, with a name fallback.
 * @param {object} nightmare
 * @returns {Item|null}
 */
export function resolvePhobiaEffect(nightmare) {
  const byUuid = resolveItemByUuid(nightmare?.phobiaEffectUuid ?? null);
  if (byUuid) return byUuid;
  const label = nightmare?.phobiaLabel;
  if (!label) return null;
  const names = new Set([label, `Effect: ${label}`]);
  return game.items?.find((item) => item.type === "effect" && names.has(item.name)) ?? null;
}

function effectLink(item, fallbackLabel) {
  if (!item) {
    return `<span class="bnm-missing-effect">${escapeHTML(fallbackLabel)} <em>(effect item not found)</em></span>`;
  }
  const uuid = item.uuid ?? `Item.${item.id}`;
  const img = item.img ?? "icons/svg/mystery-man.svg";
  return `<a class="bob-nightmares-effect-link" data-item-uuid="${escapeHTML(uuid)}" data-item-id="${escapeHTML(item.id ?? "")}" draggable="true"><img src="${escapeHTML(img)}" width="24" height="24" alt=""/> ${escapeHTML(item.name)}</a>`;
}

/**
 * Build the Nightmares chat card content.
 * @param {object} region
 * @returns {Promise<string>}
 */
export async function buildNightmareContent(region) {
  const nm = region.nightmare;
  const phobiaItem = resolvePhobiaEffect(nm);
  const unsettledItem = await ensureUnsettledEffect();

  const options = [...new Set([...(nm.resistOptions ?? []), "lucid-nightmare"])];
  const checkToken = `@Check[will|dc:${nm.dc}|name:Resist Nightmare|options:${options.join(",")}|showDC:gm]`;

  const [saveCheck, sourceLink, critFailHtml, researchHtml] = await Promise.all([
    enrichHTML(checkToken),
    enrichHTML(`@UUID[${nm.sourceUuid}]{${region.areaTitle} — Lucid Nightmares}`),
    enrichHTML(nm.critFailHtml),
    enrichHTML(nm.researchHtml)
  ]);

  const traitTags = NIGHT_TRAITS
    .map((trait) => `<span class="tag" data-trait="${trait}">${capitalize(trait)}</span>`)
    .join("");

  const phobiaName = nm.phobiaLabel || "Chapter phobia";

  return `
<div class="pf2e chat-card item-card bob-nightmares-card" data-region="${escapeHTML(region.key)}">
    <header class="card-header flexrow">
        <img src="icons/svg/sleep.svg" title="${escapeHTML(nm.title)}" width="36" height="36" alt=""/>
        <div class="bnm-card-titles">
            <h3>Nightmare: ${escapeHTML(nm.title)}</h3>
            <p class="bnm-chapter"><em>${escapeHTML(region.areaTitle)}</em></p>
        </div>
    </header>
    <div class="card-content">
        <p>The dream begins with the sinister figure carrying his staff and eerie green-glowing lantern...</p>
        <section class="tags paizo-style">${traitTags}</section>

        <div class="bnm-gm-details" data-visibility="gm">
            <p class="bnm-source"><strong>Source:</strong> ${sourceLink}</p>
            <p class="bnm-effect-line">
                <strong>Phobia effect (${escapeHTML(phobiaName)}):</strong>
                ${effectLink(phobiaItem, `Effect: ${nm.phobiaLabel}`)}
            </p>
            <p class="bnm-effect-line">
                <strong>Unsettled effect:</strong><br/><br/>
                ${effectLink(unsettledItem, "Effect: Unsettled")}
            </p>

            <div class="bnm-critical">
                <p>${critFailHtml}</p>
            </div>

            <div class="bnm-research">
                <p><strong>Lucid Nightmares Research (Maximum RP 5)</strong></p>
                <p>${researchHtml}</p>
            </div>

            <hr/>
            <ul class="bnm-outcomes">
                <li><strong>Critical Success:</strong> Lucid nightmare — the PC may attempt the Research checks above; no ill effect on waking.</li>
                <li><strong>Success:</strong> No effect.</li>
                <li><strong>Failure:</strong> Unsettled for 24 hours. The first time during this period when the PC gains the Frightened condition, increase its value by 1 (curse effect).</li>
                <li><strong>Critical Failure:</strong> As failure, plus the chapter's phobia effect for 24 hours. Once a PC endures this chapter's phobia, later Critical Failures are treated as Failures until the next region is unlocked.</li>
            </ul>
        </div>
    </div>
    <div class="card-buttons">
        <p><strong>Will Save:</strong> ${saveCheck}</p>
    </div>
    <footer class="card-footer">
        <span>Bastion of Blasphemies</span>
    </footer>
</div>`;
}

/**
 * Build the Night Ambushes chat card content.
 * @param {object} region
 * @param {{dc: number, die: number, total: number, success: boolean, aronRank2: boolean}} outcome
 * @returns {Promise<string>}
 */
export async function buildAmbushContent(region, outcome) {
  const ab = region.ambush;
  const creatureLink = ab.creatureUuid
    ? enrichHTML(`@UUID[${ab.creatureUuid}]{${ab.creatureLabel}}`)
    : Promise.resolve(escapeHTML(ab.creatureLabel));
  const [creatureHtml, sourceLink, rulesHtml] = await Promise.all([
    creatureLink,
    enrichHTML(`@UUID[${ab.sourceUuid}]{${region.areaTitle} — ${ab.pageName}}`),
    enrichHTML(ab.rulesHtml)
  ]);

  const outcomeClass = outcome.success ? "bnm-success" : "bnm-failure";
  const outcomeText = outcome.success
    ? "Success — the camp is undisturbed."
    : "Failure — the camp is ambushed!";

  return `
<div class="pf2e chat-card item-card bob-night-ambush-card" data-region="${escapeHTML(region.key)}">
    <header class="card-header flexrow">
        <img src="icons/svg/skull.svg" title="${escapeHTML(region.areaTitle)}" width="36" height="36" alt=""/>
        <div class="bnm-card-titles">
            <h3>Night Ambush — ${escapeHTML(region.areaTitle)}</h3>
        </div>
    </header>
    <div class="card-content">
        <p><strong>Flat Check:</strong> DC ${outcome.dc} — <span class="${outcomeClass}">${outcomeText}</span></p>
        <p><strong>d20:</strong> ${outcome.die} (total ${outcome.total})${outcome.aronRank2 ? " · Aron Mordimus support rank 2+ (DC 2)" : ""}</p>
        ${outcome.success ? `
        <p>The night passes without an ambush.</p>` : `
        <p><strong>Ambush!</strong> The party is attacked while they camp.</p>
        <div data-visibility="gm">
            <hr/>
            <p><strong>Encounter:</strong> ${escapeHTML(ab.level)} — ${creatureHtml}</p>
            <div class="bnm-ambush-rules">
                <p><strong>Ambush details:</strong></p>
                ${rulesHtml}
            </div>
            <p><strong>Source:</strong> ${sourceLink}</p>
            <p><strong>Night rules:</strong> After dark, enemies gain a +1 circumstance bonus to initiative checks and to saving throws against holy effects; PCs take a −1 circumstance penalty to saving throws against fear effects.</p>
        </div>`}
    </div>
    <footer class="card-footer">
        <span>Bastion of Blasphemies — Night Ambush</span>
    </footer>
</div>`;
}

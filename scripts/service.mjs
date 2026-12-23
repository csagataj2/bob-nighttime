import {MODULE_ID, NIGHT_TRAITS} from "./constants.mjs";
import {discoverRegions, getPartyActors} from "./discovery.mjs";
import {buildAmbushContent, buildNightmareContent} from "./cards.mjs";

/**
 * Trigger a chapter nightmare: target the selected party tokens and post the card.
 * @param {string} regionKey
 * @param {{actorIds?: string[]|null}} [options]
 * @returns {Promise<boolean>}
 */
export async function triggerNightmare(regionKey, {actorIds = null} = {}) {
  const region = discoverRegions().find((entry) => entry.key === regionKey && entry.nightmare);
  if (!region) {
    ui.notifications.error(game.i18n.localize("BOB_NIGHTMARES.Nightmares.ErrorNoRegion"));
    return false;
  }

  const party = getPartyActors();
  const wantedIds = Array.isArray(actorIds) && actorIds.length ? new Set(actorIds) : null;
  const selectedActors = wantedIds ? party.filter((actor) => wantedIds.has(actor.id)) : party;
  if (!selectedActors.length) {
    ui.notifications.warn(game.i18n.localize("BOB_NIGHTMARES.Nightmares.ErrorNoTargets"));
    return false;
  }

  const selectedIds = new Set(selectedActors.map((actor) => actor.id));
  const selectedUuids = new Set(selectedActors.map((actor) => actor.uuid));
  const placeables = canvas?.tokens?.placeables ?? [];
  const targetTokens = placeables.filter((token) => {
    const actor = token.actor;
    if (!actor) return false;
    return selectedUuids.has(actor.uuid) || selectedIds.has(actor.id);
  });

  if (!targetTokens.length) {
    ui.notifications.warn(game.i18n.localize("BOB_NIGHTMARES.Nightmares.ErrorNoTargets"));
    return false;
  }

  game.user.targets.clear?.();
  for (const token of targetTokens) {
    token.setTarget(true, {releaseOthers: false});
  }

  const content = await buildNightmareContent(region);
  const nightmare = region.nightmare;

  await ChatMessage.create({
    content,
    speaker: ChatMessage.getSpeaker({alias: game.i18n.localize("BOB_NIGHTMARES.Speaker.Nightmare")}),
    flags: {
      [MODULE_ID]: {
        kind: "nightmare",
        version: 1,
        region: region.key,
        dc: nightmare.dc,
        sourceUuid: nightmare.sourceUuid
      },
      "pf2e-toolbelt.targetHelper.targets": targetTokens.map((token) => token.document.uuid),
      pf2e: {
        origin: {type: "action"},
        context: {
          type: "saving-throw",
          dc: nightmare.dc,
          options: [...NIGHT_TRAITS]
        }
      }
    }
  });

  return true;
}

/**
 * Roll the night ambush flat check for a region and post the result.
 * @param {string} regionKey
 * @param {{aronRank2?: boolean, whisper?: boolean}} [options]
 * @returns {Promise<boolean>}
 */
export async function rollAmbushCheck(regionKey, {aronRank2 = false, whisper = false} = {}) {
  const region = discoverRegions().find((entry) => entry.key === regionKey && entry.ambush);
  if (!region) {
    ui.notifications.error(game.i18n.localize("BOB_NIGHTMARES.Ambushes.ErrorNoRegion"));
    return false;
  }

  const ambush = region.ambush;
  const dc = aronRank2 ? 2 : ambush.dc;
  const RollClass = foundry.dice?.Roll ?? Roll;
  const roll = await new RollClass("1d20").evaluate();
  const die = roll.dice?.[0]?.results?.[0]?.result ?? roll.total;
  const success = roll.total >= dc;

  const content = await buildAmbushContent(region, {
    dc,
    die,
    total: roll.total,
    success,
    aronRank2
  });

  const whisperIds = whisper
    ? game.users.filter((user) => user.isGM).map((user) => user.id)
    : [];

  await ChatMessage.create({
    content,
    speaker: ChatMessage.getSpeaker({alias: game.i18n.localize("BOB_NIGHTMARES.Ambushes.Speaker")}),
    whisper: whisperIds,
    flags: {
      [MODULE_ID]: {
        kind: "ambush",
        version: 1,
        region: region.key,
        dc,
        success,
        die,
        total: roll.total,
        aronRank2,
        timestamp: Date.now()
      }
    }
  });

  return true;
}

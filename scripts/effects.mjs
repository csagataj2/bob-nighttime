import {MODULE_ID} from "./constants.mjs";

const UNSETTLED_NAMES = new Set(["Effect: Unsettled", "Unsettled"]);

/**
 * Find the module's Unsettled effect in the world, if present.
 * @returns {Item|null}
 */
export function getUnsettledEffect() {
  return game.items?.find((item) => {
    if (item.type !== "effect") return false;
    return item.getFlag?.(MODULE_ID, "unsettled") === true || UNSETTLED_NAMES.has(item.name);
  }) ?? null;
}

/**
 * Return the world's Unsettled effect, creating it once if necessary.
 * The effect mirrors the adventure's Unsettled rule in a self-contained description.
 * @returns {Promise<Item>}
 */
export async function ensureUnsettledEffect() {
  const existing = getUnsettledEffect();
  if (existing) return existing;

  const data = {
    name: "Effect: Unsettled",
    type: "effect",
    img: "icons/magic/control/fear-fright-monster-grin-red-orange.webp",
    system: {
      description: {
        value: "<p>You remain unsettled by the nightmare for 24 hours. The first time during this period when you gain the @UUID[Compendium.pf2e.conditionitems.Item.TBSHQspnbcqxsmjL]{Frightened} condition, increase the value of the condition by 1. This is a curse effect.</p>"
      },
      rules: [],
      slug: "unsettled",
      traits: {value: [], otherTags: []},
      level: {value: 1},
      duration: {
        value: 24,
        unit: "hours",
        expiry: "turn-start",
        sustained: false
      },
      tokenIcon: {show: true},
      unidentified: false
    },
    flags: {
      [MODULE_ID]: {unsettled: true}
    }
  };

  const created = await Item.create([data], {renderSheet: false});
  return Array.isArray(created) ? created[0] : created;
}

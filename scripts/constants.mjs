export const MODULE_ID = "bob-nightmares";
export const BOB_MODULE_ID = "pf2e-bastion-of-blasphemies";
export const BOB_MANAGER_ID = "bastion-campaign-manager";

export const TEMPLATE_PATHS = Object.freeze({
  nightmares: `modules/${MODULE_ID}/templates/nightmares-dialog.hbs`,
  ambushes: `modules/${MODULE_ID}/templates/ambushes-dialog.hbs`
});

/** Campaign Manager area ids in chapter order. */
export const REGION_KEYS = Object.freeze([
  "shore",
  "grounds",
  "cellars",
  "reception",
  "dungeon",
  "private",
  "temple",
  "vault",
  "towers"
]);

/** Trait tags displayed on the nightmare card, matching the original macro. */
export const NIGHT_TRAITS = Object.freeze(["curse", "mental", "dream", "emotion", "fear"]);

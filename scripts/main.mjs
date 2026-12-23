import {
  BOB_MANAGER_ID,
  MODULE_ID,
  TEMPLATE_PATHS
} from "./constants.mjs";
import {
  discoverRegions,
  getCurrentAreaKey
} from "./discovery.mjs";
import {
  AmbushesDialog,
  NightmaresDialog
} from "./apps.mjs";
import {
  rollAmbushCheck,
  triggerNightmare
} from "./service.mjs";
import {ensureUnsettledEffect} from "./effects.mjs";

/**
 * Open the Nightmares dialog (GM only).
 * @param {{region?: string}} [options]
 * @returns {Application|null}
 */
export function openNightmaresDialog({region = null} = {}) {
  if (!game.user?.isGM) {
    ui.notifications.warn(game.i18n.localize("BOB_NIGHTMARES.GmOnly"));
    return null;
  }
  const existing = foundry.applications.instances.get(NightmaresDialog.DEFAULT_OPTIONS.id);
  if (existing) {
    if (region) existing.preselectedRegion = region;
    existing.render({force: true});
    existing.bringToTop?.();
    return existing;
  }
  const app = new NightmaresDialog();
  app.preselectedRegion = region;
  app.render({force: true});
  return app;
}

/**
 * Open the Night Ambushes dialog (GM only).
 * @param {{region?: string}} [options]
 * @returns {Application|null}
 */
export function openAmbushesDialog({region = null} = {}) {
  if (!game.user?.isGM) {
    ui.notifications.warn(game.i18n.localize("BOB_NIGHTMARES.GmOnly"));
    return null;
  }
  const existing = foundry.applications.instances.get(AmbushesDialog.DEFAULT_OPTIONS.id);
  if (existing) {
    if (region) existing.preselectedRegion = region;
    existing.render({force: true});
    existing.bringToTop?.();
    return existing;
  }
  const app = new AmbushesDialog();
  app.preselectedRegion = region;
  app.render({force: true});
  return app;
}

function createEnvironmentButton({icon, labelKey, tooltipKey, onClick}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "bob-nightmares-environment-button";
  button.dataset.tooltip = game.i18n.localize(tooltipKey);
  button.setAttribute("aria-label", game.i18n.localize(labelKey));
  const iconElement = document.createElement("i");
  iconElement.className = `fa-solid ${icon}`;
  iconElement.inert = true;
  const text = document.createElement("span");
  text.textContent = game.i18n.localize(labelKey);
  button.append(iconElement, text);
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return button;
}

function injectCampaignManagerEnvironment(app) {
  if (app?.id !== BOB_MANAGER_ID) return;
  const root = app.element instanceof HTMLElement ? app.element : app.element?.[0];
  const panel = root?.querySelector?.('.panel[data-tab="environment"]');
  if (!panel) return;
  if (panel.querySelector(":scope > .bob-nightmares-environment")) return;

  const fieldset = document.createElement("fieldset");
  fieldset.className = "bob-nightmares-environment";

  const legend = document.createElement("legend");
  legend.textContent = game.i18n.localize("BOB_NIGHTMARES.Environment.Legend");

  const hint = document.createElement("p");
  hint.className = "hint";
  hint.textContent = game.i18n.localize("BOB_NIGHTMARES.Environment.Hint");

  const actions = document.createElement("div");
  actions.className = "bob-nightmares-environment-actions";
  actions.append(
    createEnvironmentButton({
      icon: "fa-ghost",
      labelKey: "BOB_NIGHTMARES.Environment.Nightmares",
      tooltipKey: "BOB_NIGHTMARES.Environment.NightmaresTooltip",
      onClick: () => openNightmaresDialog()
    }),
    createEnvironmentButton({
      icon: "fa-campground",
      labelKey: "BOB_NIGHTMARES.Environment.Ambushes",
      tooltipKey: "BOB_NIGHTMARES.Environment.AmbushesTooltip",
      onClick: () => openAmbushesDialog()
    })
  );

  fieldset.append(legend, hint, actions);

  const skies = panel.querySelector(":scope > fieldset.skies");
  if (skies) skies.after(fieldset);
  else panel.append(fieldset);
}

/**
 * Bind draggable effect links once per rendered chat message, including old macro cards.
 * @param {ChatMessage} message
 * @param {HTMLElement|HTMLElement[]} html
 */
function onRenderChatMessageHTML(message, html) {
  const root = html instanceof HTMLElement ? html : html?.[0] ?? html;
  if (!(root instanceof HTMLElement)) return;
  if (root.dataset.bnmDragBound === "true") return;
  root.dataset.bnmDragBound = "true";

  root.addEventListener("dragstart", (event) => {
    const target = event.target instanceof Element
      ? event.target.closest(".bob-nightmares-effect-link, .nightmare-effect-link")
      : null;
    if (!target || !root.contains(target)) return;

    const uuid = target.dataset.itemUuid ?? null;
    const itemId = target.dataset.itemId ?? target.dataset.nightmareItemId ?? null;
    let item = null;
    if (uuid) {
      try {
        item = fromUuidSync(uuid);
      } catch(error) {
        item = null;
      }
    }
    if (!item && itemId) item = game.items?.get(itemId) ?? null;
    if (!item || typeof item.toDragData !== "function") {
      event.preventDefault();
      return;
    }

    event.dataTransfer.setData("text/plain", JSON.stringify(item.toDragData()));
    event.dataTransfer.effectAllowed = "copy";
  });
}

const api = {
  openNightmares: openNightmaresDialog,
  openAmbushes: openAmbushesDialog,
  triggerNightmare,
  rollAmbushCheck,
  discover: () => discoverRegions(),
  getCurrentArea: () => getCurrentAreaKey(),
  ensureUnsettledEffect
};

Hooks.once("init", () => {
  const module = game.modules.get(MODULE_ID);
  if (module) module.api = api;
  globalThis.bobNightmares = api;
});

Hooks.once("ready", async () => {
  try {
    await foundry.applications.handlebars.loadTemplates([
      TEMPLATE_PATHS.nightmares,
      TEMPLATE_PATHS.ambushes
    ]);
  } catch(error) {
    console.error(`${MODULE_ID} | Could not load templates`, error);
  }
});

const onApplicationRender = (app) => injectCampaignManagerEnvironment(app);
Hooks.on("renderApplicationV2", onApplicationRender);
Hooks.on("renderApplication", onApplicationRender);
Hooks.on("renderChatMessageHTML", onRenderChatMessageHTML);

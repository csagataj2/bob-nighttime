import {TEMPLATE_PATHS} from "./constants.mjs";
import {resolvePhobiaEffect} from "./cards.mjs";
import {
  discoverRegions,
  getCurrentAreaKey,
  getPartyMembersForDialog
} from "./discovery.mjs";
import {rollAmbushCheck, triggerNightmare} from "./service.mjs";

const {Application, HandlebarsApplicationMixin} = foundry.applications.api;

function selectRegion(regions, requested, activeKey) {
  if (regions.some((region) => region.key === requested)) return requested;
  if (regions.some((region) => region.key === activeKey)) return activeKey;
  return regions[0]?.key ?? null;
}

export class NightmaresDialog extends HandlebarsApplicationMixin(Application) {
  static DEFAULT_OPTIONS = {
    id: "bob-nightmares-dialog",
    tag: "div",
    classes: ["bob-nightmares-app", "themed"],
    window: {
      title: "BOB_NIGHTMARES.Nightmares.Title",
      icon: "fa-solid fa-ghost",
      resizable: false,
      contentClasses: ["bob-nightmares-dialog"]
    },
    position: {width: 560},
    actions: {
      cancel: NightmaresDialog.#onCancel,
      trigger: NightmaresDialog.#onTrigger,
      openJournal: NightmaresDialog.#onOpenJournal
    }
  };

  static PARTS = {
    form: {template: TEMPLATE_PATHS.nightmares}
  };

  preselectedRegion = null;

  #domAbort = null;

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const activeKey = getCurrentAreaKey();
    const regions = discoverRegions()
      .filter((region) => region.nightmare)
      .map((region) => {
        const effect = resolvePhobiaEffect(region.nightmare);
        return {
          key: region.key,
          chapter: region.chapter,
          areaTitle: region.areaTitle,
          nightmare: {
            title: region.nightmare.title,
            dc: region.nightmare.dc,
            phobiaLabel: region.nightmare.phobiaLabel || "—",
            effectName: effect?.name ?? "",
            effectFound: Boolean(effect),
            sourceUuid: region.nightmare.sourceUuid
          }
        };
      });

    const selectedKey = selectRegion(regions, this.preselectedRegion, activeKey);
    for (const region of regions) region.selected = region.key === selectedKey;

    context.regions = regions;
    context.selectedKey = selectedKey;
    context.party = getPartyMembersForDialog();
    context.loadError = regions.length === 0;
    return context;
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.#domAbort?.abort();
    this.#domAbort = new AbortController();
    const {signal} = this.#domAbort;

    const form = this.element?.querySelector("form.bnm-form");
    if (!form) return;
    form.addEventListener("submit", (event) => event.preventDefault(), {signal});

    const select = form.querySelector("select[name='region']");
    select?.addEventListener("change", () => {
      const value = select.value;
      for (const detail of form.querySelectorAll(".bnm-region-detail")) {
        detail.hidden = detail.dataset.region !== value;
      }
    }, {signal});
  }

  async close(options) {
    this.#domAbort?.abort();
    this.#domAbort = null;
    return super.close(options);
  }

  static async #onCancel() {
    await this.close();
  }

  static async #onOpenJournal(event, target) {
    const uuid = target?.dataset?.uuid;
    if (!uuid) return;
    const document = await fromUuid(uuid);
    document?.sheet?.render({force: true});
  }

  static async #onTrigger() {
    const form = this.element?.querySelector("form.bnm-form");
    if (!form) return;
    const regionKey = form.querySelector("select[name='region']")?.value;
    const actorIds = [...form.querySelectorAll("input[name='actors']:checked")].map((input) => input.value);
    if (!regionKey) {
      ui.notifications.warn(game.i18n.localize("BOB_NIGHTMARES.Nightmares.ErrorNoRegion"));
      return;
    }
    if (!actorIds.length) {
      ui.notifications.warn(game.i18n.localize("BOB_NIGHTMARES.Nightmares.ErrorNoTargets"));
      return;
    }

    try {
      const triggered = await triggerNightmare(regionKey, {actorIds});
      if (triggered) await this.close();
    } catch(error) {
      console.error("bob-nightmares |", error);
      ui.notifications.error(game.i18n.format("BOB_NIGHTMARES.Notifications.Error", {
        message: error?.message ?? String(error)
      }));
    }
  }
}

export class AmbushesDialog extends HandlebarsApplicationMixin(Application) {
  static DEFAULT_OPTIONS = {
    id: "bob-nightmares-ambushes-dialog",
    tag: "div",
    classes: ["bob-nightmares-app", "themed"],
    window: {
      title: "BOB_NIGHTMARES.Ambushes.Title",
      icon: "fa-solid fa-campground",
      resizable: false,
      contentClasses: ["bob-nightmares-dialog"]
    },
    position: {width: 540},
    actions: {
      cancel: AmbushesDialog.#onCancel,
      roll: AmbushesDialog.#onRoll
    }
  };

  static PARTS = {
    form: {template: TEMPLATE_PATHS.ambushes}
  };

  preselectedRegion = null;

  #domAbort = null;

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const activeKey = getCurrentAreaKey();
    const regions = discoverRegions()
      .filter((region) => region.ambush)
      .map((region) => ({
        key: region.key,
        chapter: region.chapter,
        areaTitle: region.areaTitle,
        ambush: {
          dc: region.ambush.dc,
          level: region.ambush.level,
          creatureLabel: region.ambush.creatureLabel
        }
      }));

    const selectedKey = selectRegion(regions, this.preselectedRegion, activeKey);
    for (const region of regions) region.selected = region.key === selectedKey;

    context.regions = regions;
    context.selectedKey = selectedKey;
    context.loadError = regions.length === 0;
    return context;
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.#domAbort?.abort();
    this.#domAbort = new AbortController();
    const {signal} = this.#domAbort;

    const form = this.element?.querySelector("form.bnm-form");
    if (!form) return;
    form.addEventListener("submit", (event) => event.preventDefault(), {signal});

    const select = form.querySelector("select[name='region']");
    const aronCheckbox = form.querySelector("input[name='aronRank2']");

    const syncDetails = () => {
      const value = select?.value;
      for (const detail of form.querySelectorAll(".bnm-region-detail")) {
        const visible = detail.dataset.region === value;
        detail.hidden = !visible;
        if (!visible) continue;
        const dcValue = detail.querySelector(".bnm-dc-value");
        const normalDc = detail.dataset.baseDc || dcValue?.textContent || "";
        if (dcValue) dcValue.textContent = aronCheckbox?.checked ? "2" : normalDc;
      }
    };

    select?.addEventListener("change", syncDetails, {signal});
    aronCheckbox?.addEventListener("change", syncDetails, {signal});
    syncDetails();
  }

  async close(options) {
    this.#domAbort?.abort();
    this.#domAbort = null;
    return super.close(options);
  }

  static async #onCancel() {
    await this.close();
  }

  static async #onRoll() {
    const form = this.element?.querySelector("form.bnm-form");
    if (!form) return;
    const regionKey = form.querySelector("select[name='region']")?.value;
    const aronRank2 = Boolean(form.querySelector("input[name='aronRank2']")?.checked);
    const whisper = Boolean(form.querySelector("input[name='whisper']")?.checked);
    if (!regionKey) {
      ui.notifications.warn(game.i18n.localize("BOB_NIGHTMARES.Ambushes.ErrorNoRegion"));
      return;
    }

    try {
      const posted = await rollAmbushCheck(regionKey, {aronRank2, whisper});
      if (posted) await this.close();
    } catch(error) {
      console.error("bob-nightmares |", error);
      ui.notifications.error(game.i18n.format("BOB_NIGHTMARES.Notifications.Error", {
        message: error?.message ?? String(error)
      }));
    }
  }
}

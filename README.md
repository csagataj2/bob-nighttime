# Bastion of Blasphemies Nighttime

An **unofficial companion module** for the Foundry VTT module [Pathfinder: Bastion of Blasphemies](https://foundryvtt.com/packages/pf2e-bastion-of-blasphemies).

It turns the **Nightmares** and **Night Ambushes** macros into a maintained module for the Bastion Campaign Manager. Version 2.0.0 rebrands the module from **Bastion of Blasphemies Nightmares** (`bob-nightmares`) to **Nighttime** (`bob-nighttime`) now that it covers ambushes as well.

- Adds **Nightmares** and **Night Ambushes** buttons to the **Environment** tab of the Campaign Manager.
- Preselects the party's current unlocked region from the Campaign Manager.
- **Nightmares dialog**: region selector with nightmare title, Will DC, phobia effect and a link to the installed journal page; party-token checklist for the save card targets.
- **Nightmare chat card**: clickable Will save with proper PF2e check options (`lucid-nightmare` + chapter options), GM-only phobia and Unsettled effect drag links, the chapter's critical-failure text, and clickable Lucid Nightmares Research checks with their original PF2e options and traits.
- Resolves phobia effects by their journal item UUIDs, so official item-name typos (such as `Effect: Aracnophobia` in Chapter 8) do not break the links.
- Creates a module-managed **Effect: Unsettled** item once with the adventure's 24-hour Unsettled rule, a proper duration and automation-ready description.
- **Night Ambushes dialog**: region selector with the discovered flat-check DC, encounter level and creatures; Aron Mordimus rank 2+ option (DC 2); whisper-to-GM option.
- **Ambush chat card**: flat check roll and outcome, creature and source journal links on a failed check, encounter notes and night rules for the GM.
- Drag links on new and previously created macro cards keep working after a reload.
- Exposes a small macro API (see below).

This module does not contain Bastion module code, journal prose, artwork, fonts, or packs. It reads chapter nightmare and ambush data from the copy of *Bastion of Blasphemies* already imported in your world. It is not affiliated with or endorsed by Paizo Inc. or Foundry Gaming LLC.

## Screenshots

![Nightmares & Ambushes section in the Campaign Manager's Environment tab](docs/images/environment-tab.png)

*The **Nightmares & Ambushes** section in the Campaign Manager's **Environment** tab.*

![Nightmares dialog with region details, journal link, and party checklist](docs/images/nightmares-dialog.png)

*The **Nightmares** dialog with region-aware details and party token targets.*

![Night Ambushes dialog with flat check preview, journal link, and options](docs/images/ambushes-dialog.png)

*The **Night Ambushes** dialog with the region flat check, journal link, Aron Mordimus option, and whisper option.*

![Top of the Nightmare chat card showing effect links](docs/images/nightmare-card.png)

*The top of the **Nightmare** chat card showing the header, GM-only source link, phobia effect, and Unsettled effect link. Journal-derived paragraphs are omitted from this screenshot.*

![Top of the Night Ambush result card after a failed flat check](docs/images/ambush-card.png)

*The top of the **Night Ambush** result card after a failed flat check, showing the encounter link. Journal-derived ambush notes are omitted from this screenshot.*

Screenshots use the module running in a test world with the Bastion of Blasphemies journals imported. Journal prose is read from the installed journals at runtime and is never bundled in this repository.

## Requirements

- Foundry Virtual Tabletop 14 (minimum 14.368, verified 14)
- Pathfinder Second Edition system 8.6.1 or later
- The official `pf2e-bastion-of-blasphemies` module, version 1.0.1 verified, with its journals imported into the world

## Installation

Install with this manifest URL in Foundry's **Add-on Modules → Install Module** screen:

```text
https://github.com/csagataj2/bob-nighttime/releases/latest/download/module.json
```

Enable **Bastion of Blasphemies Nighttime** in your world.

## Usage

Open the Campaign Manager (the launcher in the Actors directory, or the **Open Campaign Manager** macro), switch to the **Environment** tab, and use the **Nightmares** or **Night Ambushes** button in the **Nightmares & Ambushes** section.

If you still have the original **Nightmares** or **Night Ambushes** world macros, replace their script with a call to the module API to keep using them from the hotbar:

```js
globalThis.bobNighttime.openNightmares(); // or openAmbushes()
```

### Macro API

`game.modules.get("bob-nighttime").api` and `globalThis.bobNighttime` expose:

- `openNightmares({region}?)` — open the Nightmares dialog (GM only).
- `openAmbushes({region}?)` — open the Night Ambushes dialog (GM only).
- `triggerNightmare(regionKey, {actorIds}?)` — post a Nightmare card and target the selected party tokens.
- `rollAmbushCheck(regionKey, {aronRank2?, whisper?}?)` — roll the ambush flat check and post the result.
- `discover()` — read the chapter nightmare and ambush data discovered from the installed journals.
- `getCurrentArea()` — the current Campaign Manager active area id.
- `ensureUnsettledEffect()` — get or create the module's Unsettled effect.

Region keys follow the Campaign Manager areas: `shore`, `grounds`, `cellars`, `reception`, `dungeon`, `private`, `temple`, `vault`, `towers`.

## How discovery works

On demand, the module scans the installed Bastion chapter journals for pages named **Lucid Nightmares** and **Ambushes**:

1. Nightmare pages provide the nightmare title, Resist Nightmare Will check (DC and options), critical-failure paragraph, Research checks, and the linked phobia effect item.
2. Ambush pages provide the flat-check DC, encounter level, creature link and encounter text.
3. The current chapter is matched to the Campaign Manager's active area to preselect the same region.
4. Journal prose is displayed from the installed pages at card render time and is never bundled with this module.

If your world does not have the Bastion journals imported, the dialogs show a warning instead of posting incomplete cards.

## Compatibility

- Works with or without [Bastion of Blasphemies Research Manager](https://foundryvtt.com/packages/bob-research-manager). Lucid Nightmare Research checks use the same checks already discovered there.
- Existing **Nightmares** / **Night Ambushes** chat cards from the old macros keep their effect drag links through this module's chat hook.

## License

MIT

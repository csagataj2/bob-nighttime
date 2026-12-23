# Changelog

## 2.0.2 - 2026-12-23

- Rephrased the ambush card's night-rules summary to avoid any verbatim wording overlap with the adventure text.

## 2.0.1 - 2026-12-23

- Removed remaining adventure-specific wording from the module source: Lucid Nightmares Maximum RP is now read from the installed journals, and card/effect summaries use the module's own wording.
- Replaced README screenshots with crops that do not show journal-derived prose.

## 2.0.0 - 2026-12-23

- Rebranded the module from **Bastion of Blasphemies Nightmares** (`bob-nightmares`) to **Bastion of Blasphemies Nighttime** (`bob-nighttime`) to reflect that it handles both Nightmares and Night Ambushes.
- Renamed the global macro API from `bobNightmares` to `bobNighttime`, along with localization keys and CSS class prefixes.
- Added UI screenshots to the README.

## 1.0.4 - 2026-12-23

- Added an "Open ambush journal page" link to the Night Ambushes dialog, opening the selected region's Ambushes journal page in read-only view mode.

## 1.0.3 - 2026-12-23

- Moved the nightmare journal page link into the GM-only details block so players only see the plain chapter name.

## 1.0.2 - 2026-12-23

- Removed the "(drag onto affected character)" hint from the Nightmare card and placed the Unsettled effect link on its own line after a blank line following the "Unsettled effect:" label.

## 1.0.1 - 2026-12-23

- Changed the Nightmares dialog's journal link to use Foundry's native journal content link, opening the Lucid Nightmares page in read-only view mode.

## 1.0.0 - 2026-12-23

- Initial public release.
- Added Nightmares and Night Ambushes buttons to the Environment tab of the Campaign Manager.
- Added chapter-aware Nightmares dialog with current-region preselection, nightmare details and party target selection.
- Added Nightmare chat cards with proper PF2e Will check options, journal source links, critical-failure text, clickable Lucid Nightmare Research checks and GM-only effect drag links.
- Resolved phobia effects by journal item UUID (fixing the Chapter 8 `Aracnophobia` name mismatch) and added a module-managed Unsettled effect with the 24-hour duration and rule description.
- Added the bundled Night Ambushes flat-check dialog (Aron Mordimus rank 2+ and whisper options) and result card with encounter details.
- Kept effect drag links working on old macro cards after a reload.
- Exposed a macro API for opening either dialog or triggering either workflow from macros.

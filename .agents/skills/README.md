# UI agent skills

Read the relevant skills before changing the UI. `AGENTS.md` wins if a skill conflicts with it.

`.claude/skills` is a symlink to this folder. Keep one copy of each skill.

## Vendored skills

These files are unchanged from upstream. Do not edit them here.

| Skill | Source | Commit | License |
| --- | --- | --- | --- |
| `break-ui` | https://github.com/emilkowalski/skills/tree/f2a50de0df80919bea4a498af1c7d2b38bce5ebf/skills/break-ui | `f2a50de` | [MIT, Emil Kowalski](_licenses/emilkowalski-skills.LICENSE) |
| `emil-design-eng` | https://github.com/emilkowalski/skills/tree/f2a50de0df80919bea4a498af1c7d2b38bce5ebf/skills/emil-design-eng | `f2a50de` | [MIT, Emil Kowalski](_licenses/emilkowalski-skills.LICENSE) |
| `fix-layout-shift` | https://github.com/emilkowalski/skills/tree/f2a50de0df80919bea4a498af1c7d2b38bce5ebf/skills/fix-layout-shift | `f2a50de` | [MIT, Emil Kowalski](_licenses/emilkowalski-skills.LICENSE) |
| `review-animations` | https://github.com/emilkowalski/skills/tree/f2a50de0df80919bea4a498af1c7d2b38bce5ebf/skills/review-animations | `f2a50de` | [MIT, Emil Kowalski](_licenses/emilkowalski-skills.LICENSE) |
| `capacitor-accessibility` | https://github.com/Cap-go/capgo-skills/tree/1adb2f139ec1fbccb0e2499a43e7208a03b3ed74/skills/capacitor-accessibility | `1adb2f1` | [MIT, Capgo](_licenses/capgo-skills.LICENSE) |
| `capacitor-native-feel` | https://github.com/Cap-go/capgo-skills/tree/1adb2f139ec1fbccb0e2499a43e7208a03b3ed74/skills/capacitor-native-feel | `1adb2f1` | [MIT, Capgo](_licenses/capgo-skills.LICENSE) |
| `safe-area-handling` | https://github.com/Cap-go/capgo-skills/tree/1adb2f139ec1fbccb0e2499a43e7208a03b3ed74/skills/safe-area-handling | `1adb2f1` | [MIT, Capgo](_licenses/capgo-skills.LICENSE) |

The emilkowalski skills are pinned to a commit that still has `review-animations`, which later upstream commits no longer include.

TripFlow is a Vue web app. In the three Capgo skills, use the web guidance (touch, hover, safe areas, accessibility) and skip native packaging, Capacitor config, and device build steps.

## Project skill

| Skill | Source | License |
| --- | --- | --- |
| `design-checklist` | Written for Leduc IT projects and adapted for this repo, distilled from https://www.checklist.design/ | Same as this repo |

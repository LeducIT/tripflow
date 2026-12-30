---
name: design-checklist
description: UI design checklists for web app work. Use for any screen layout, styling change, component build, or visual review, including touch targets, safe areas, margins, scrolling, typography, colour contrast, forms, dialogs, and empty, loading, and error states.
---

# Design checklist

Checklists distilled from [Checklist Design](https://www.checklist.design/), combined with a few general layout rules. `AGENTS.md` wins over anything here.

## Three rules for every screen

1. **It feels right on a phone.** Real controls, immediate press feedback, no hover styles stuck after a tap, no tap flash, no zoom when an input takes focus.
2. **Uniform left and right margins.** Headers, titles, cards, rows, forms, and footer actions share one horizontal inset, plus the safe-area inset. Nothing sits a few pixels off from its neighbours.
3. **No unnecessary scrolling.** Content that can fit in the viewport does. No dead space pushing the primary action below the fold, and never any horizontal overflow.

## Open only what fits the task

| Task | Reference |
| --- | --- |
| Margins, scrolling, and touch feel in detail | `references/layout-rules.md` |
| Phone screens: touch targets, safe areas, sheets, gestures | `references/mobile.md` |
| Forms, async states, lists, keyboard, accessibility | `references/web-app.md` |
| Type, spacing, colour, component states, icons | `references/design-system.md` |

## Pair with the vendored skills

- Touch and hover tells: `capacitor-native-feel`
- Notch and home indicator insets: `safe-area-handling`
- Screen readers, text size, contrast: `capacitor-accessibility`
- Interaction polish and motion: `emil-design-eng`, `review-animations`
- Layout shift and worst-case data: `fix-layout-shift`, `break-ui`

## Review output

Report only real defects. For each one, give the file and line, the checklist item it fails and what the user sees, and the smallest fix.

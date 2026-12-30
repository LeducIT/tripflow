# Mobile checklist

Distilled from [Checklist Design: Mobile](https://www.checklist.design/mobile).

## Touch targets

- Every control is at least 44 by 44px, including icon-only buttons (use padding).
- Adjacent targets are spaced so a thumb does not hit the wrong one.
- Frequent actions sit within thumb reach. Destructive and rare actions stay out of the way.
- Every tap gives visible feedback at once.

## Safe areas and keyboard

- Backgrounds extend to the screen edges with `viewport-fit=cover`. Text and controls stay inside the insets.
- Focused inputs stay visible above the on-screen keyboard.

## Navigation

- Each screen shows where the user is and how to go back.
- Back and close controls sit in predictable places.

## Sheets and dialogs

- Give each one a short heading, clear actions, and an obvious way out.
- Support backdrop tap and Escape as well as a cancel button.
- Separate destructive actions from neutral ones, and confirm anything irreversible.
- Size to content. When content is long, scroll the body and keep the actions in view.

## Gestures

- Never hide an action behind a gesture alone.
- Set `touch-action` on drag surfaces so they do not fight page scroll.

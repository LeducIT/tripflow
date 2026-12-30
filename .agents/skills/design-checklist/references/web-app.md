# Web app checklist

Distilled from [Checklist Design: Web App](https://www.checklist.design/web-app), [Design System](https://www.checklist.design/design-system), and [Flows](https://www.checklist.design/flows).

## Forms

- Every input has a visible label. A placeholder is not a label.
- Use the right `type`, `inputmode`, and `autocomplete`.
- Show errors next to the field, say how to fix them, and clear them as the user types.
- Keep what the user typed after an error or a failed request.
- Show progress on the submit button without resizing it, and block duplicate submits.

## Async states

- Each view handles loading, populated, empty, and error.
- Loading matches the final layout so nothing jumps.
- Empty explains what belongs here and offers the action to add it.
- Error says what failed in plain words and offers a retry.
- Routine saves use quiet inline status. Dialogs are for destructive choices.

## Lists and settings

- Titles, metadata, and trailing actions line up from row to row.
- Confirm and cancel keep the same positions in every dialog.

## Keyboard and accessibility

- Every control works with Tab, Enter, and Space, in a logical order.
- `:focus-visible` is clear and high contrast.
- Dialogs trap focus, close on Escape, and return focus to the trigger.
- Use real buttons, links, inputs, and headings before ARIA.
- Announce status changes with `role="status"` or `role="alert"`.

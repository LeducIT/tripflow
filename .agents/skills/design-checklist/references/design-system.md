# Design system checklist

Distilled from [Checklist Design: Design System](https://www.checklist.design/design-system).

## Type

- Use a small defined scale, not one-off sizes.
- Body text is 14px or larger, inputs 16px or larger.
- Use `font-variant-numeric: tabular-nums` for times and durations.
- Size text in `rem` so it follows the user's settings.

## Spacing and shape

- Take spacing from a 4px or 8px scale.
- Space related items closer than separate groups before reaching for borders.
- Use a small set of radii. Nested corners get a smaller radius than their container.

## Colour

- Reference semantic tokens, not raw values.
- Text contrast is at least 4.5:1, large text and control outlines at least 3:1.
- Never rely on colour alone.
- In dark themes, separate surfaces with lightness steps or borders, not shadows.

## Component states

- Define default, pressed, hover (pointer devices only), focus-visible, disabled, and loading.
- State changes do not change a control's size.

## Buttons and icons

- One primary action per screen or dialog. Destructive actions look different.
- Icons share one stroke weight and frame size.
- Decorative icons are `aria-hidden`. Icon-only buttons have a translated label.

# Layout rules

## Touch feel

- Put hover styles behind `@media (hover: hover) and (pointer: fine)`.
- Set `-webkit-tap-highlight-color: transparent` and give every control an `:active` state.
- Use `user-select: none` on controls only, never on text people may want to copy.
- Keep inputs at 16px or larger so iOS does not zoom. Do not disable pinch zoom on the web.
- Animate only `transform` and `opacity`, and respect `prefers-reduced-motion`.

## Uniform margins

- Define one horizontal margin per screen class and use it for headers, titles, cards, rows, inputs, and primary actions.
- Combine it with `env(safe-area-inset-left)` and `env(safe-area-inset-right)`.
- Align card text, row titles, and headings on shared vertical lines.
- Check by drawing a vertical line down each content edge of a screenshot. Every block should meet it unless it is deliberately full-bleed.

## No unnecessary scrolling

- Size focused screens such as sign-in and short dialogs so everything, including the primary action, fits.
- Prefer `100dvh` or flex layouts to `100vh`.
- Long lists scroll. Headers and primary actions stay reachable.
- Test at 375px and 390px wide, with the longest translation, for horizontal overflow.
- When large text makes fitting impossible, scroll vertically. Never overlap or clip.

## Reject on sight

- A primary button cut off or just below the fold with empty space above it.
- Uneven left and right gaps between header, cards, and actions.
- Content under the notch or the home indicator.
- A horizontal scrollbar or a clipped right edge.

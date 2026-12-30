# Agent guide

TripFlow is a Vue 3 web app. It is not a native, Capacitor, or Ionic app.

## UI work

Before changing any UI, read [`.agents/skills/README.md`](.agents/skills/README.md) and the skills that fit the task. Start with `design-checklist` and `emil-design-eng`. If a skill conflicts with this file, this file wins.

- Use the tokens and component classes in `src/style.css`. Do not add raw colours or new radii in components.
- Add every user-facing string to both `src/i18n/locales/en.json` and `src/i18n/locales/fr.json`.
- Check light and dark themes at 390px and 1440px wide.
- Test and take screenshots with `pnpm dev:mock`, which uses invented data. Never use real accounts or trips.
- Skill files under `.agents/skills/` are vendored, except `design-checklist`. Do not edit them.

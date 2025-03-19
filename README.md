# Vue.js + DaisyUI Project

This is a modern Vue.js project built with TypeScript, Tailwind CSS, and DaisyUI 5. It features a responsive design and includes a light/dark theme switcher.

## Features

- Vue.js 3 with TypeScript
- DaisyUI 5 components
- Tailwind CSS for styling
- Responsive layout
- Light/Dark theme switching
- Vite for fast development

## Prerequisites

- Node.js (v16 or higher)
- pnpm package manager

## Getting Started

1. Install dependencies:
```bash
pnpm install
```

2. Start the development server:
```bash
pnpm dev
```

3. Build for production:
```bash
pnpm build
```

4. Preview production build:
```bash
pnpm preview
```

## Project Structure

- `src/` - Source files
  - `App.vue` - Main application component
  - `style.css` - Global styles and Tailwind/DaisyUI configuration
- `public/` - Static assets
- `index.html` - Entry HTML file

## Customization

- Theme configuration can be modified in `tailwind.config.js`
- Additional DaisyUI themes can be added in the `daisyui.themes` array
- Global styles can be adjusted in `src/style.css`

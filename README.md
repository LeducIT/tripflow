# TripFlow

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

## Deployment

This project is configured for deployment to Cloudflare Pages.

### Setting up Cloudflare Pages Deployment

1. Create a Cloudflare account if you don't have one: https://dash.cloudflare.com/sign-up
2. Go to the Cloudflare Dashboard and select "Pages"
3. Click "Create a project" and select "Connect to Git"
4. Select your GitHub repository
5. Configure your project:
   - Project name: `tripflow` (or your preferred name)
   - Production branch: `main`
   - Build command: `pnpm install && pnpm build`
   - Build output directory: `dist`
   - Environment variables: Add the Supabase environment variables (see below)

6. Click "Save and Deploy"

Cloudflare Pages will automatically deploy your site whenever you push to your repository. Each commit to your main branch will trigger a new production deployment, and pull requests will generate preview deployments.

### Environment Variables

This project requires the following environment variables to be set in your Cloudflare Pages project settings:

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anonymous key |

To add these variables:
1. Go to your Cloudflare Pages project
2. Navigate to Settings → Environment variables
3. Add the variables for both Production and Preview environments

The Supabase environment variables can be found in your Supabase project dashboard under Project Settings > API.

For local development, create a `.env` file in the root directory with these variables (see `.env.example` for a template).

### SPA Routing Configuration

This project is configured as a Single Page Application (SPA) and includes special files for proper routing on Cloudflare Pages:

- `public/_redirects` - Ensures that all routes redirect to index.html for client-side routing
- `public/_routes.json` - Configures how Cloudflare Pages handles routes for the SPA

These files ensure that when users navigate directly to a route (e.g., `https://yourdomain.com/trips/123`), they'll be correctly directed to your application rather than receiving a 404 error.

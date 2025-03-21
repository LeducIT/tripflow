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

This project is configured for automated deployment to Cloudflare Pages using GitHub Actions.

### Setting up Cloudflare Pages

1. Create a Cloudflare account if you don't have one: https://dash.cloudflare.com/sign-up
2. Go to the Cloudflare Dashboard and select "Pages"
3. Click "Create a project" and select "Connect to Git"
4. Select your GitHub repository
5. Configure your project:
   - Project name: `tripflow` (or your preferred name)
   - Production branch: `main`
   - Build command: `pnpm install && pnpm build`
   - Build output directory: `dist`
   - Environment variables: Add any necessary environment variables for Supabase (see below)

### GitHub Actions Configuration

The repository includes a GitHub Actions workflow configuration at `.github/workflows/cloudflare-pages-deploy.yml`. 

To enable automatic deployments:

1. In your GitHub repository, go to Settings > Secrets and variables > Actions
2. Add the following secrets:
   - `CLOUDFLARE_API_TOKEN`: Your Cloudflare API token with Pages permissions
   - `CLOUDFLARE_ACCOUNT_ID`: Your Cloudflare account ID
   - `VITE_SUPABASE_URL`: Your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY`: Your Supabase anonymous key

Your API token can be created at https://dash.cloudflare.com/profile/api-tokens. Use the "Create Custom Token" option with the following permissions:
- Account > Cloudflare Pages > Edit
- Account > Account Settings > Read

Your Account ID can be found in the URL when viewing your Cloudflare dashboard: `https://dash.cloudflare.com/<ACCOUNT_ID>/pages`

The Supabase environment variables can be found in your Supabase project dashboard under Project Settings > API.

Once set up, every push to the main branch will trigger a deployment to Cloudflare Pages.

### Environment Variables

This project uses the following environment variables:

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anonymous key |

For local development, create a `.env` file in the root directory with these variables (see `.env.example` for a template).

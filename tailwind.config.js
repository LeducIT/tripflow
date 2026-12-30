/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  future: {
    // Touch browsers keep :hover applied after a tap, so only use it where a pointer can hover.
    hoverOnlyWhenSupported: true
  },
  theme: {
    extend: {
      // Values live in src/style.css so that light and dark themes share one set of names.
      colors: {
        page: 'var(--page)',
        surface: 'var(--surface)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        danger: 'var(--danger)',
        success: 'var(--success)'
      },
      borderRadius: {
        control: 'var(--radius-control)',
        surface: 'var(--radius-surface)'
      },
      fontFamily: {
        sans: ['Barlow', 'Barlow Fallback', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
}

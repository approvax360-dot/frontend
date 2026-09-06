/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        lora: ['Lora', 'Georgia', 'Times New Roman', 'serif'],
        playfair: ['"Playfair Display"', 'Georgia', 'Times New Roman', 'serif'],
        hand: ['Caveat', 'cursive'],
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(90deg, #6C3BFF 0%, #00C6FF 100%)',
        'gradient-brand-vertical': 'linear-gradient(180deg, #6C3BFF 0%, #00C6FF 100%)',
      },
      colors: {
        lightBG: '#f8fafc',
        lightBorder: '#e2e8f0',
        lightPrimary: '#2563eb',
        darkBG: '#0f172a',
        darkSurface: '#1e293b',
        darkAccent: '#38bdf8',
        surface: 'var(--surface)',
        'surface-raised': 'var(--surface-raised)',
        'surface-sunken': 'var(--surface-sunken)',
        'surface-table': 'var(--surface-table)',
        'border-subtle': 'var(--border-subtle)',
        'border-table': 'var(--border-table)',
        primary: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          muted: 'var(--color-primary-muted)',
        },
        accent: {
          DEFAULT: 'var(--color-accent)',
          hover: 'var(--color-accent-hover)',
          muted: 'var(--color-accent-muted)',
        },
        ink: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          caption: 'var(--text-caption)',
        },
        status: {
          success: 'var(--status-success)',
          'success-muted': 'var(--status-success-muted)',
          attention: 'var(--status-attention)',
          'attention-muted': 'var(--status-attention-muted)',
          critical: 'var(--status-critical)',
          'critical-muted': 'var(--status-critical-muted)',
        },
      },
      fontSize: {
        'page-title': ['1.25rem', { lineHeight: '1.5rem', fontWeight: '600' }],
        'workspace-title': ['1.0625rem', { lineHeight: '1.375rem', fontWeight: '600' }],
        section: ['0.875rem', { lineHeight: '1.25rem', fontWeight: '500' }],
        title: ['0.9375rem', { lineHeight: '1.375rem', fontWeight: '500', letterSpacing: '-0.01em' }],
        body: ['0.875rem', { lineHeight: '1.25rem' }],
        secondary: ['0.8125rem', { lineHeight: '1.125rem', fontWeight: '400' }],
        caption: ['0.75rem', { lineHeight: '1rem' }],
      },
      transitionDuration: {
        fast: 'var(--duration-fast)',
      },
      transitionTimingFunction: {
        enterprise: 'var(--ease-out)',
      },
      keyframes: {
        'fade-in-up': {
          '0%': {
            opacity: '0',
            transform: 'translateY(20px)',
          },
          '100%': {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
        'fade-in-down': {
          '0%': {
            opacity: '0',
            transform: 'translateY(-20px)',
          },
          '100%': {
            opacity: '1',
            transform: 'translateY(0)',
          },
        },
        'fade-in-left': {
          '0%': {
            opacity: '0',
            transform: 'translateX(-30px)',
          },
          '100%': {
            opacity: '1',
            transform: 'translateX(0)',
          },
        },
        'fade-in-right': {
          '0%': {
            opacity: '0',
            transform: 'translateX(30px)',
          },
          '100%': {
            opacity: '1',
            transform: 'translateX(0)',
          },
        },
        'floaty': {
          '0%, 100%': {
            transform: 'translateY(0px)',
          },
          '50%': {
            transform: 'translateY(-10px)',
          },
        },
        'gradient-shift': {
          '0%, 100%': {
            backgroundPosition: '0% 50%',
          },
          '50%': {
            backgroundPosition: '100% 50%',
          },
        },
        'flow-light': {
          '0%': {
            transform: 'translateX(0%)',
          },
          '100%': {
            transform: 'translateX(250%)',
          },
        },
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.6s ease-out forwards',
        'fade-in-down': 'fade-in-down 0.6s ease-out forwards',
        'fade-in-left': 'fade-in-left 0.6s ease-out forwards',
        'fade-in-right': 'fade-in-right 0.6s ease-out forwards',
        'floaty': 'floaty 8s ease-in-out infinite',
        'gradient-shift': 'gradient-shift 15s ease infinite',
        'flow-light': 'flow-light 18s linear infinite',
      },
    },
  },
  plugins: [],
}


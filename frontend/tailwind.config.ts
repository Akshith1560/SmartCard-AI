import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eef4ff',
          100: '#dde9ff',
          200: '#c2d8ff',
          300: '#97bdff',
          400: '#5e9bff',
          500: '#0071e3',   /* Apple primary-focus #0071e3 */
          600: '#0066cc',   /* Apple primary Action Blue #0066cc */
          700: '#004c90',
          800: '#003b6d',
          900: '#00294e',
          950: '#051c35',
        },
        indigoTint: {
          500: '#5856d6',
          600: '#5e5ce6',
        },
        accent: {
          50: '#eafaf0',
          100: '#d0f4de',
          200: '#a3e9be',
          300: '#6dd798',
          400: '#30d158',
          500: '#28cd41',
          600: '#1b9e3e',
          700: '#147a30',
          800: '#105f26',
          900: '#0c471d',
        },
        warning: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#ffd60a',
          500: '#ff9f0a',
          600: '#c96a00',
          700: '#9e5300',
        },
        danger: {
          50: '#fff2f2',
          100: '#ffe0df',
          500: '#ff3b30',
          600: '#d70015',
          700: '#a80010',
        },
        surface: {
          DEFAULT: '#f5f5f7', /* Apple canvas-parchment */
          card: '#ffffff',    /* Apple canvas */
          dark: '#000000',
          darkCard: '#1a1a1e',
          darkElevated: '#26262e',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Segoe UI"',
          'Roboto',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          '"SF Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      borderRadius: {
        none: '0px',
        xs: '5px',
        sm: '8px',
        md: '11px',
        lg: '18px',
        pill: '9999px',
        full: '9999px',
        xl: '0.875rem',
        '2xl': '1.125rem',
        '3xl': '1.375rem',
        '4xl': '1.75rem',
      },
      boxShadow: {
        /* Apple DESIGN.md: no shadows on cards, buttons, or text.
           Shadow is reserved for product imagery only. */
        'product-shadow': 'rgba(0, 0, 0, 0.22) 3px 5px 30px 0',
        /* Soft hairline ring used on utility cards instead of drop shadow */
        'hairline-ring': '0 0 0 1px rgba(0, 0, 0, 0.08)',
        glass: '0 8px 32px 0 rgb(0 0 0 / 0.07), inset 0 1px 0 0 rgb(255 255 255 / 0.65)',
        'glass-dark': '0 12px 36px 0 rgb(0 0 0 / 0.45), inset 0 1px 0 0 rgb(255 255 255 / 0.09)',
      },
      transitionTimingFunction: {
        apple: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

export default config

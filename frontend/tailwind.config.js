/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Emerald Editorial — Primary
        primary: 'rgb(var(--primary) / <alpha-value>)',
        'primary-container': 'rgb(var(--primary-container) / <alpha-value>)',
        'on-primary': 'rgb(var(--on-primary) / <alpha-value>)',
        'on-primary-container': 'rgb(var(--on-primary-container) / <alpha-value>)',
        'inverse-primary': 'rgb(var(--inverse-primary) / <alpha-value>)',
        'primary-fixed': '#b0f0d6',
        'primary-fixed-dim': '#95d3ba',

        // Surface
        surface: 'rgb(var(--surface) / <alpha-value>)',
        'surface-dim': 'rgb(var(--surface-variant) / <alpha-value>)',
        'surface-bright': 'rgb(var(--surface) / <alpha-value>)',
        'surface-container-lowest': 'rgb(var(--surface-container-lowest) / <alpha-value>)',
        'surface-container-low': 'rgb(var(--surface-container-low) / <alpha-value>)',
        'surface-container': 'rgb(var(--surface-container) / <alpha-value>)',
        'surface-container-high': 'rgb(var(--surface-container-high) / <alpha-value>)',
        'surface-container-highest': 'rgb(var(--surface-variant) / <alpha-value>)',
        'surface-variant': 'rgb(var(--surface-variant) / <alpha-value>)',

        // On Surface
        'on-surface': 'rgb(var(--on-surface) / <alpha-value>)',
        'on-surface-variant': 'rgb(var(--on-surface-variant) / <alpha-value>)',
        'inverse-surface': 'rgb(var(--inverse-surface) / <alpha-value>)',
        'inverse-on-surface': 'rgb(var(--inverse-on-surface) / <alpha-value>)',

        // Secondary
        secondary: 'rgb(var(--secondary) / <alpha-value>)',
        'on-secondary': 'rgb(var(--on-surface) / <alpha-value>)',
        'secondary-container': 'rgb(var(--secondary-container) / <alpha-value>)',
        'on-secondary-container': 'rgb(var(--on-surface) / <alpha-value>)',

        // Tertiary (Charcoal)
        tertiary: 'rgb(var(--premium-charcoal) / <alpha-value>)',
        'on-tertiary': 'rgb(var(--on-primary) / <alpha-value>)',
        'tertiary-container': 'rgb(var(--premium-charcoal) / <alpha-value>)',
        'on-tertiary-container': 'rgb(var(--on-surface) / <alpha-value>)',

        // Outline
        outline: 'rgb(var(--outline) / <alpha-value>)',
        'outline-variant': 'rgb(var(--outline-variant) / <alpha-value>)',

        // Error
        error: 'rgb(var(--error) / <alpha-value>)',
        'on-error': '#ffffff',
        'error-container': 'rgb(var(--error-container) / <alpha-value>)',
        'on-error-container': '#ffffff',

        // Background
        background: 'rgb(var(--surface) / <alpha-value>)',
        'on-background': 'rgb(var(--on-surface) / <alpha-value>)',

        // Custom Premium Colors
        'premium-charcoal': 'rgb(var(--premium-charcoal) / <alpha-value>)',
        'premium-gold': 'rgb(var(--premium-gold) / <alpha-value>)',
        'premium-border': 'rgb(var(--premium-border) / <alpha-value>)',
        'premium-green': '#064e3b',
      },
      fontFamily: {
        headline: ['Lora', 'Georgia', 'serif'],
        body: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
      },
      fontSize: {
        'headline-xl': ['40px', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '600' }],
        'headline-lg': ['32px', { lineHeight: '1.25', fontWeight: '600' }],
        'headline-lg-mobile': ['28px', { lineHeight: '1.2', fontWeight: '600' }],
        'headline-md': ['24px', { lineHeight: '1.3', fontWeight: '500' }],
        'headline-sm': ['18px', { lineHeight: '1.35', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '1.6', fontWeight: '400' }],
        'body-md': ['16px', { lineHeight: '1.5', fontWeight: '400' }],
        'body-sm': ['14px', { lineHeight: '1.4', fontWeight: '400' }],
        'label-caps': ['12px', { lineHeight: '1', letterSpacing: '0.05em', fontWeight: '700' }],
      },
      borderRadius: {
        DEFAULT: '0.25rem',
        sm: '0.125rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem',
        '3xl': '1.5rem',
        full: '9999px',
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        xxl: '48px',
        'sidebar-width': '260px',
        gutter: '20px',
      },
      boxShadow: {
        premium: '0px 4px 20px rgba(0, 0, 0, 0.04)',
        'premium-md': '0px 8px 32px rgba(0, 0, 0, 0.08)',
      },
    },
  },
  plugins: [],
}

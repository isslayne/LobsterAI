/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{ts,tsx}', './index.html'],
  theme: {
    extend: {
      colors: {
        base: 'var(--t-bg)',
        sidebar: 'var(--t-sidebar)',
        surface: {
          DEFAULT: 'var(--t-surface)',
          hover: 'var(--t-surface-hover)',
          muted: 'var(--t-surface-muted)',
          elevated: 'var(--t-surface-elevated)',
          inset: 'var(--t-surface-inset)',
        },
        border: {
          DEFAULT: 'var(--t-border)',
          elevated: 'var(--t-border-elevated)',
        },
        content: {
          DEFAULT: 'var(--t-text)',
          secondary: 'var(--t-text-secondary)',
          tertiary: 'var(--t-text-tertiary)',
        },
        accent: {
          DEFAULT: 'var(--t-accent)',
          hover: 'var(--t-accent-hover)',
          light: 'var(--t-accent-light)',
          bg: 'var(--t-accent-bg)',
          'bg-hover': 'var(--t-accent-bg-hover)',
          'bg-strong': 'var(--t-accent-bg-strong)',
          'bg-subtle': 'var(--t-accent-bg-subtle)',
          border: 'var(--t-accent-border)',
          pale: 'var(--t-accent-pale)',
          dark: 'var(--t-accent-dark)',
          ring: 'var(--t-accent-ring)',
        },
        danger: {
          DEFAULT: 'var(--t-danger)',
          bg: 'var(--t-danger-bg)',
        },
        success: 'var(--t-success)',
        warning: 'var(--t-warning)',
      },
      borderColor: {
        DEFAULT: 'var(--t-border)',
      },
      boxShadow: {
        'focus-accent': '0 0 0 3px var(--t-accent-ring)',
        subtle: 'var(--t-shadow-subtle)',
        card: 'var(--t-shadow-card)',
        elevated: 'var(--t-shadow-elevated)',
        modal: 'var(--t-shadow-modal)',
        popover: 'var(--t-shadow-popover)',
        search: 'var(--t-shadow-search)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"SF Mono"', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      animation: {
        'popover-in': 'popover-in 150ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'popover-out': 'popover-out 100ms cubic-bezier(0.4, 0, 1, 1) forwards',
        'modal-in': 'modal-in 250ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'modal-out': 'modal-out 200ms cubic-bezier(0.4, 0, 1, 1) forwards',
        'toast-in': 'toast-in 300ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'toast-out': 'toast-out 200ms cubic-bezier(0.4, 0, 1, 1) forwards',
        'fade-in': 'fade-in 200ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'fade-out': 'fade-out 150ms cubic-bezier(0.4, 0, 1, 1) forwards',
        'list-item-in': 'list-item-in 250ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'shimmer': 'shimmer 2s linear infinite',
        'spin-slow': 'spin 3s linear infinite',
        'panel-slide-in': 'panel-slide-in 250ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'panel-slide-out': 'panel-slide-out 200ms cubic-bezier(0.4, 0, 1, 1) forwards',
        'blink': 'blink 1s ease-in-out infinite',
      },
      keyframes: {
        'popover-in': {
          from: { opacity: '0', transform: 'scale(0.96) translateY(4px)' },
          to: { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'popover-out': {
          from: { opacity: '1', transform: 'scale(1) translateY(0)' },
          to: { opacity: '0', transform: 'scale(0.96) translateY(4px)' },
        },
        'modal-in': {
          from: { opacity: '0', transform: 'scale(0.96) translateY(8px)' },
          to: { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'modal-out': {
          from: { opacity: '1', transform: 'scale(1) translateY(0)' },
          to: { opacity: '0', transform: 'scale(0.96) translateY(8px)' },
        },
        'toast-in': {
          from: { opacity: '0', transform: 'translateY(-100%)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'toast-out': {
          from: { opacity: '1', transform: 'translateY(0)' },
          to: { opacity: '0', transform: 'translateY(-100%)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'fade-out': {
          from: { opacity: '1' },
          to: { opacity: '0' },
        },
        'list-item-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1' },
        },
        'shimmer': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(200%)' },
        },
        'panel-slide-in': {
          from: { opacity: '0', transform: 'translateY(-12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'panel-slide-out': {
          from: { opacity: '1', transform: 'translateY(0)' },
          to: { opacity: '0', transform: 'translateY(-12px)' },
        },
        'blink': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};

/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#000000',
        'on-primary': '#ffffff',
        'spring-mint': '#00f0a0',
        'on-spring-mint': '#000000',
        'surface': '#ecffe0',
        'on-surface': '#000000',
        'on-surface-muted': '#646d78',
        'surface-card': '#ffffff',
        'on-surface-card': '#000000',
        'surface-subtle': '#f2f4f5',
        'outline': '#e5e7eb',
      },
      borderRadius: {
        'card-tl': '8px',
        'card-main': '40px',
        'pill-primary': '28px',
        'pill-secondary': '36px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '48px',
        'btn-px-primary': '40px',
        'btn-px-secondary': '32px',
        'btn-py': '16px',
      },
      fontFamily: {
        'display': ['"Titillium Web"', 'sans-serif'],
        'headline': ['"Titillium Web"', 'sans-serif'],
        'body': ['"Inter"', 'sans-serif'],
        'label': ['"Inter"', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['64px', { lineHeight: '70px', letterSpacing: '-1px', fontWeight: '700' }],
        'display-lg-mobile': ['32px', { lineHeight: '38px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'headline-sm': ['20px', { lineHeight: '26px', letterSpacing: '-0.2px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '300' }],
        'body-sm': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '500' }],
        'label-lg': ['16px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '600' }],
        'label-step': ['13px', { lineHeight: '16px', letterSpacing: '0px', fontWeight: '700' }],
      },
      transitionDuration: {
        'state-change': '150ms',
      },
      transitionDelay: {
        'state-change': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;

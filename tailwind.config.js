/** @type {import('tailwindcss').Config} */
// Üç yönetim panelinin tasarım dilleri tek yapılandırmada:
//  - ink / brand          → WillToYou (açık, sade)
//  - surface / primary …  → Yarış Kazan (koyu, Stitch tokenları)
//  - cs.*                 → Çekilişle Sat (lacivert + turuncu)
//  - org.*                → Organize Yönetim kabuğu
// Renk adları çakışmaz; yazı tipi her modülün kök sarmalayıcısında ayarlanır.
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Organize Yönetim kabuğu
        org: { 50: '#f5f6f8', 100: '#e8eaef', 200: '#cfd3dc', 400: '#8a91a3', 500: '#5c6478', 700: '#2b3142', 800: '#1c2130', 900: '#11141d', 950: '#0a0c12' },
        // WillToYou
        ink: { 50: '#f3f5f9', 100: '#e3e8f1', 200: '#c5cfe0', 300: '#98a8c5', 400: '#6a7ea4', 500: '#4a5f88', 600: '#384a6e', 700: '#1e2a4a', 800: '#16213d', 900: '#0e1628' },
        brand: { 50: '#eef8f9', 400: '#4fb0bb', 500: '#3b9aa5', 600: '#2f7f9a', 700: '#256680' },
        // Çekilişle Sat
        cs: {
          navy: '#052655',
          navyDeep: '#031935',
          blue: '#155AB0',
          orange: '#FD7801',
          orangeDeep: '#E65F00',
          amber: '#FEA202',
          surface: '#F4F7FC',
          text: '#0B1F3F',
          muted: '#6B7A90',
          border: '#E3E9F3',
          success: '#1E9E5A',
          danger: '#E53935'
        },
        // Yarış Kazan
        'surface-dim': '#0d1322',
        'on-error-container': '#ffdad6',
        'inverse-surface': '#dde2f7',
        'inverse-on-surface': '#2a3040',
        'on-primary-fixed': '#351000',
        'on-surface-variant': '#e2bfb0',
        surface: '#0d1322',
        'on-tertiary-fixed-variant': '#005236',
        'on-tertiary-fixed': '#002113',
        'on-primary': '#561f00',
        'tertiary-container': '#00ae78',
        'on-background': '#dde2f7',
        'secondary-fixed': '#ffddb8',
        'on-tertiary': '#003824',
        'on-surface': '#dde2f7',
        secondary: '#ffb95f',
        'surface-container': '#191f2f',
        'on-primary-fixed-variant': '#7a3000',
        'on-tertiary-container': '#003925',
        'surface-variant': '#2f3445',
        'surface-tint': '#ffb693',
        'secondary-container': '#ee9800',
        'primary-fixed-dim': '#ffb693',
        'on-secondary-fixed-variant': '#653e00',
        'surface-container-lowest': '#080e1d',
        error: '#ffb4ab',
        primary: '#ffb693',
        'surface-container-high': '#242a3a',
        'primary-fixed': '#ffdbcc',
        'tertiary-fixed-dim': '#4edea3',
        'inverse-primary': '#a04100',
        'outline-variant': '#5a4136',
        'on-primary-container': '#572000',
        'surface-container-highest': '#2f3445',
        'on-secondary-fixed': '#2a1700',
        'primary-container': '#ff6b00',
        'surface-container-low': '#151b2b',
        'surface-bright': '#333949',
        'tertiary-fixed': '#6ffbbe',
        outline: '#a98a7d',
        'secondary-fixed-dim': '#ffb95f',
        'on-secondary-container': '#5b3800',
        tertiary: '#4edea3',
        background: '#0d1322',
        'on-secondary': '#472a00',
        'error-container': '#93000a',
        'on-error': '#690005'
      },
      spacing: {
        'gutter-mobile': '0.75rem',
        'space-xs': '0.25rem',
        margin: '1.5rem',
        'space-xl': '2rem',
        'space-md': '1rem',
        'margin-mobile': '1rem',
        'space-lg': '1.5rem',
        'space-sm': '0.5rem',
        gutter: '1rem'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        jakarta: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        'headline-xl-mobile': ['Plus Jakarta Sans'],
        'label-sm': ['Plus Jakarta Sans'],
        'headline-lg-mobile': ['Plus Jakarta Sans'],
        'label-md': ['Plus Jakarta Sans'],
        'body-lg': ['Plus Jakarta Sans'],
        'body-md': ['Plus Jakarta Sans'],
        'headline-lg': ['Plus Jakarta Sans'],
        'headline-md': ['Plus Jakarta Sans'],
        'label-currency': ['JetBrains Mono'],
        'headline-xl': ['Plus Jakarta Sans'],
        'body-sm': ['Plus Jakarta Sans'],
        'label-timer': ['JetBrains Mono'],
        'headline-sm': ['Plus Jakarta Sans']
      },
      fontSize: {
        'headline-xl-mobile': ['28px', { lineHeight: '34px', fontWeight: '800' }],
        'label-sm': ['11px', { lineHeight: '14px', fontWeight: '600' }],
        'headline-lg-mobile': ['22px', { lineHeight: '28px', fontWeight: '700' }],
        'label-md': ['13px', { lineHeight: '18px', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'headline-lg': ['28px', { lineHeight: '36px', fontWeight: '700' }],
        'headline-md': ['20px', { lineHeight: '26px', fontWeight: '700' }],
        'label-currency': ['20px', { lineHeight: '24px', fontWeight: '700' }],
        'headline-xl': ['36px', { lineHeight: '44px', fontWeight: '800' }],
        'body-sm': ['12px', { lineHeight: '16px', fontWeight: '400' }],
        'label-timer': ['32px', { lineHeight: '36px', fontWeight: '700' }],
        'headline-sm': ['18px', { lineHeight: '24px', fontWeight: '600' }]
      }
    }
  },
  plugins: []
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Inter var"',
          'Inter',
          '"PingFang SC"',
          '"HarmonyOS Sans SC"',
          '"Microsoft YaHei"',
          'system-ui',
          'sans-serif',
        ],
      },
      colors: {
        ink: '#0B1220',
        deep: '#080D18',
        mist: '#F6F7FB',
        line: '#E7E9F0',
        brand: {
          50: '#EEF0FF',
          100: '#E0E3FF',
          200: '#C7CCFF',
          300: '#A5ABFF',
          400: '#8489FA',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
        },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(11,18,32,.04), 0 8px 24px -16px rgba(11,18,32,.18)',
        card: '0 1px 2px rgba(11,18,32,.04), 0 10px 30px -18px rgba(11,18,32,.22)',
        lift: '0 2px 4px rgba(11,18,32,.04), 0 24px 48px -24px rgba(79,70,229,.35)',
        inset: 'inset 0 1px 0 rgba(255,255,255,.06)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1rem',
        '3xl': '1.375rem',
      },
      letterSpacing: {
        tightest: '-0.035em',
      },
      keyframes: {
        floatUp: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        pop: { '0%': { opacity: '0', transform: 'scale(.96)' }, '100%': { opacity: '1', transform: 'scale(1)' } },
        slideIn: {
          '0%': { opacity: '0', transform: 'translateX(24px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
      },
      animation: {
        floatUp: 'floatUp .5s cubic-bezier(.22,1,.36,1) both',
        pop: 'pop .18s ease-out both',
        slideIn: 'slideIn .28s cubic-bezier(.22,1,.36,1) both',
        shimmer: 'shimmer 2.4s linear infinite',
      },
    },
  },
  plugins: [],
}
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Hi Massage brand — #1387c0 · #faedd1 · #f4520d
        'zen': {
          teal: '#1387c0',
          'teal-light': '#3ba0d4',
          'teal-dark': '#0e6a96',
          red: '#f4520d',
          'red-light': '#ff6b35',
          'red-dark': '#d9480b',
          navy: '#0c4a6e',
          'navy-light': '#1387c0',
          'navy-dark': '#083549',
          sage: '#faedd1',
          'sage-light': '#fdf8ef',
          'sage-dark': '#f5e4c0',
          cream: '#faedd1',
          sand: '#e5dcc8',
          gold: '#f4520d',
        }
      },
      fontFamily: {
        'display': ['Playfair Display', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', 'Georgia', 'serif'],
        'body': ['DM Sans', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', 'system-ui', 'sans-serif'],
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'fade-in': 'fadeIn 0.6s ease-out',
        'slide-up': 'slideUp 0.6s ease-out',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        }
      }
    },
  },
  plugins: [],
}

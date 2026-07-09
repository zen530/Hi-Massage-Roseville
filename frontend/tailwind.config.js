/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // From the logo - sage green, teal, navy
        'zen': {
          sage: '#9DB5A0',
          'sage-light': '#C5D5C7',
          'sage-dark': '#7A9A7E',
          teal: '#4A9B9B',
          'teal-light': '#6BBABA',
          'teal-dark': '#3A7B7B',
          navy: '#1E3A5F',
          'navy-light': '#2E5A8F',
          'navy-dark': '#0E2A4F',
          cream: '#F8F6F3',
          sand: '#E8E4DF',
        }
      },
      fontFamily: {
        'display': ['Playfair Display', 'Georgia', 'serif'],
        'body': ['DM Sans', 'system-ui', 'sans-serif'],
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



// Tailwind CSS 4 runs as a PostCSS plugin under Next.js. It also handles
// @import and vendor prefixes, so postcss-import and autoprefixer are gone.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;

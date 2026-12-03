// Tailwind scans these files for class names and writes only the classes it finds into carousel-editor/tailwind.css.
// Classes put together in code from pieces (e.g. "bg-" + colour) aren't found, so write class names out in full.
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["carousel-editor/carousel.html", "carousel-editor/carousel.js"],
  theme: { extend: {} },
  plugins: []
};

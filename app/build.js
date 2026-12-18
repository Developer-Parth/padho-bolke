// One place for the build identity. The page shows it in the footer and the
// service worker names its cache with it, so a browser running a cached build
// says so instead of pretending to be current.
self.PB_BUILD = "2026-12-18.16";

// Everything a cold offline open needs. Deliberately excludes /api/ and the two
// unused font files (fonts-b.css, fonts-c.css are not linked by index.html).
self.PB_SHELL = [
  "./",
  "index.html",
  "build.js",
  "styles.css",
  "content.js",
  "motion.js",
  "audio-zip.js",
  "app.js",
  "document-import.js",
  "vendor/pdf.min.js",
  "vendor/pdf.worker.min.js"
];

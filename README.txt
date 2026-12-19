MFM LUXURY TRAVEL — CLEAN STATIC DEMO

Files
- index.html      Page structure and content
- styles.css      Single production stylesheet
- script.js       Interactions and data
- assets/         Images, ornaments, favicon, lookbook pages and PDF

Maintenance rules
- Keep production CSS in styles.css. Do not create version-layer stylesheets.
- Keep production JavaScript in script.js unless the site is intentionally modularized later.
- Use stable asset filenames and relative paths.
- Remove abandoned selectors, assets and experiments instead of stacking overrides.
- Preserve responsive QA at 360, 390, 430, 458, 768, 1024 and 1440 px when changing layout.

Static-hosting note
The access screen is a client-side privacy gate for a portfolio demo. It discourages casual access but is not server-side authentication.

Derived image renditions (originals are kept)
- assets/images/hero/       Lake Como desktop 960/1440/2200 and mobile portrait crop 600/800
- assets/images/edit/       960 px Departure Edit / Voyages renditions
- assets/lookbook/preview/  Cover 560/900 for the Maddy Lens section
- assets/lookbook/reader/   20 reader pages at 1200 px (WebP q78); the PDF loads only from its link

Needs Maddy's review before the preview is shared
- Maddy's Lens quotes on all nine Departure Edit / Voyage entries (written as her voice).
- The letter from Maddy and its pull quote (first-person copy).
- "A true travel magazine, made for Maddy." and the Maddy Lens description.
- "Private travel design · Since 2016" (founding year).
- Partner/affiliate logos, the trusted-circle rail and "Independent affiliate of CSB Travel · Virtuoso member".
- Client review quotes and names.
- Voyage ship names, suite categories and season claims (sample itineraries).
- Image stand-ins: Norwegian Fjords uses the Lake Como photo, Alaska uses Whistler, Caribbean uses Bora Bora.
- Invitation copy ("Private preview for Maddy Moffitt", "A redesign concept, arranged for MFM.").
- Ticket number label "MFM ticket · Edit 02 / 05" (main showed a placeholder "MFM ticket number: 0123456789").

Maddy Lens page turn
- assets/js/lens-curl.js is a plain-JS port of the Bible Adventures "Read With Me" PageFlip
  (bible-adventures-web: src/lib/read/page-curl.ts and src/lib/read/curl-renderer.ts); the
  turn pipeline in script.js follows src/lib/read/controller.ts (820 ms auto turn, drag with
  28% threshold / flick release, settle 160–540 ms). It is fetched only when the reader is
  first opened, and never with prefers-reduced-motion. Without WebGL a CSS hinge turn runs
  the same timeline.

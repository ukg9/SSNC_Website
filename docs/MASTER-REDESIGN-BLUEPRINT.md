# SSNC Foundation — Master Website Redesign Blueprint

## Approved design
Complete experiential rebuild: Spirituality & Nature, dynamic hybrid, editorial typography (Playfair Display and Inter), original SSNC logo/name/CIN, dynamic adaptive header and minimal institutional footer. Desktop and mobile receive the same narrative and motion intent; use responsive framing, keyboard/touch controls and reduced-motion fallback.

**Primary and opening colour: Forest Green #315640.** Deep Forest #10291F is secondary, reserved for later cinematic depth. Sage #8FA58B, Spiritual Gold #C5A66B, Earth #E9DCC4, Ivory #FAF8F2.

## Pages
- Home: layered premium homepage; Arrival, Connection, Panchamahabhuta (Earth, Water, Fire, Air, Space), Awakening, Purpose; Foundation essence, services, founder, spiritual philosophy, community, legacy preview, consultation.
- About: founder's original portrait and biography, philosophy, existing Lord Dhanvantari section and Sanskrit shloka, mission and institutional identity.
- Legacy: animated living tree, documentary chapters, interactive original photographic archive and year navigation. Centre established 2010; earliest photographs 2012; Foundation incorporated 2026. Separate pre-incorporation history from Foundation activities.
- Services: six existing services; cinematic introduction, quick service navigation, sticky image/text showcases, accurate claims and distinction between spiritual practices and medical treatments.
- Consultation: minimal professional, preserve existing Formspree form without a new appointment system.
- Remove Education as a standalone page; preserve relevant outreach content and redirect old URL.

## Technical option E
Semantic static HTML, CSS and vanilla JS; GSAP/ScrollTrigger when warranted; selective SVG, Canvas/WebGL only where justified. Optimized WebP/AVIF and selective silent video. No scroll hijacking, content visible without JS, accessible reduced-motion mode. Authentic photos for founder and activities; generated imagery only for illustrative nature/spiritual scenes.

## Delivery
Separate branch redesign/immersive-ssnc. Keep main and live Netlify site unchanged. First implementation: primary palette, native scroll prototype and shared visual system; then complete five-page redesign, content reconciliation, Education redirects, responsive testing and Netlify preview. Production only after review.

## Audit notes
Existing compiled Tailwind, shared header/footer partials and sync script, Swiper homepage, optimized images, Legacy lightbox, Formspree, sitemap and redirects. Actual Netlify project settings not independently verified; no netlify.toml found. Existing homepage telephone link misses a digit and other pages list a different contact number; verify primary contact before unifying. Correct inconsistent 2012 origin note in Legacy to 2010. Preserve historical photos. Review service claims and testimonials, verify practitioner portrait, and do not test the form by sending unsolicited submissions. Existing visuals are initial stand-ins, not final cinematic assets.

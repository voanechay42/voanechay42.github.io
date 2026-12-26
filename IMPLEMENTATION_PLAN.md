# NoBan Website Redesign — Implementation Plan

## Scope

Redesign the existing GitHub Pages site at https://voanechay42.github.io/ in the repository `voanechay42/voanechay42.github.io`.

The visual direction is inspired by https://topkaproduct.com/ but must remain an original NoBan design. Preserve NoBan's identity and use the supplied NoBan logo and genuine application screenshots.

This document is a plan only. Do not replace the live page until the design draft is approved.

## Current repository baseline

The current site is a single-page static HTML/CSS/JavaScript experience:

- `index.html`: a launch/countdown page with the NoBan wordmark, date, countdown, dot/snow canvases and SVG text-noise filter.
- `style.css`: custom fonts from `assets/NoBan.ttf` and `assets/NoBan1.otf`; black/white palette; full-screen layout and animation styles.
- `script.js`: countdown target currently set to `2026-12-31T21:00:00Z`, animated star placeholders, canvas dot background and snow particle effects. It also blocks context menu, selection, common developer-tools shortcuts, view-source and save shortcuts.
- Current HTML points to `assets/NoBan.png` for the favicon/apple-touch icon.

Important: preserve useful existing brand assets and custom fonts where appropriate, but remove obsolete countdown/launch-page behavior when the approved landing page replaces it. Do not retain anti-inspection keyboard/context-menu blocking; it harms accessibility and does not provide meaningful protection.

## Approved design direction / content structure

1. **Sticky translucent navigation** — actual NoBan logo, section anchors, primary download CTA.
2. **Hero** — concise product positioning, primary CTA, restrained motion and a strong NoBan visual.
3. **Product demonstration** — use the genuine `noban-menu.png` and `noban-service.png` screenshots; preserve aspect ratios and do not fabricate interface screenshots.
4. **Capabilities** — compact cards using only verified project capabilities and accurate wording.
5. **Latest release** — exactly one latest release, short changelog, publication date, and download CTA; include a link to all releases.
6. **FAQ** — accessible accordion with answers that are supported by project documentation.
7. **Closing CTA and footer** — GitHub/release links and valid site navigation only.

## Visual system

Use the NoBan palette:

- Background: `#111010`
- Card/surface: `#1C1918`
- Accent: `#FF6B5B`
- Main text: `#F4EDE0`
- Secondary text: `#A99B94`
- Dividers: `#302A28`

Use Topka Product only as a reference for overall composition, hierarchy and polish. Do not clone its exact layout, copy, illustrations, branding or assets. Keep the result minimal, responsive, accessible and recognizably NoBan. Avoid excessive glow, generic shield imagery, fake badges and unsupported marketing claims.

## Dynamic release data

The release section must never hardcode a version number, release date, changelog or asset URL.

Primary source:
- GitHub Releases API: `https://api.github.com/repos/voanechay42/NoBan/releases/latest`

Use the response fields:
- `tag_name` for release version (normalize a leading `v` only for display if needed; retain the exact tag for URLs).
- `name` for release title, falling back to `tag_name`.
- `published_at` for release date.
- `body` for changelog text, rendered safely as text/limited Markdown (never inject raw HTML).
- `html_url` for the release page.
- `assets[]` for downloadable files. Select a real asset by a documented/verified rule; if no suitable asset exists, link to the release page instead of inventing a download URL.

Secondary consistency source:
- `https://raw.githubusercontent.com/voanechay42/NoBan/main/service/version.txt`

Use this file as a version cross-check, not as the source for release notes or downloadable assets. If its value disagrees with the latest release tag, display the authoritative latest release from GitHub Releases and avoid presenting the mismatch as a confirmed version. Consider a small neutral fallback/status note only if necessary.

Resilience:
- Fetch the latest release on page load with a sensible timeout.
- Cache the last successful response in `localStorage` with a timestamp.
- If the API is unavailable or rate-limited, show cached release information if present; otherwise show a graceful fallback linking to the releases page.
- Never leave the release block blank or display fabricated sample data as if it were live.
- Use safe DOM APIs / `textContent` for untrusted release metadata. Do not use `innerHTML` with raw GitHub release body.
- Keep all release data client-side; no token or secret belongs in public GitHub Pages code.

## Proposed implementation layout

Retain the simple static GitHub Pages architecture unless the codebase inspection reveals a strong reason to change it:

- `index.html`: semantic section structure, accessible navigation, metadata and section anchors.
- `style.css`: design tokens, responsive layout, motion, focus states and reduced-motion support.
- `script.js`: release API integration, safe changelog formatting, cache/fallback behavior, FAQ interactions and small UI enhancements.
- `assets/`: actual NoBan logo, favicon, screenshots and any existing approved fonts.

Prefer vanilla HTML/CSS/JavaScript; do not introduce a build system or framework for a static landing page without a concrete need.

## Implementation sequence

1. Review the existing repository tree and identify the canonical logo, favicon, fonts and screenshot asset paths. Do not assume filenames or overwrite existing assets.
2. Finalize and approve the Superdesign draft, ensuring the real logo and screenshots are visibly used.
3. Map each approved section to semantic HTML and confirm all CTA destinations.
4. Implement the page structure and visual system in a feature branch.
5. Implement latest-release loading, version cross-check, cache, error states and safe rendering.
6. Validate desktop/mobile layouts, keyboard navigation, focus visibility, reduced motion, image loading, API success, API failure, empty assets and version mismatch.
7. Review the rendered GitHub Pages preview and fix regressions before merging.
8. Merge only after visual and functional approval.

## Acceptance checklist

- [ ] Design approved on Superdesign canvas.
- [ ] NoBan logo and real app screenshots used.
- [ ] No fabricated product claims or fake release information.
- [ ] Latest release is the only release highlighted in the download section.
- [ ] Version, date, changelog and download link are obtained dynamically from GitHub.
- [ ] `version.txt` is used as a consistency check, not as a substitute for release metadata.
- [ ] Cached/fallback UI works when GitHub API is unavailable.
- [ ] No secrets or tokens are shipped to the browser.
- [ ] Responsive and accessible on desktop and mobile.
- [ ] Existing launch/countdown effects and anti-inspection blocking are removed if no longer part of the approved design.
- [ ] GitHub Pages preview has been manually reviewed before merge.

## Explicit non-goals

- Do not implement NoBan Client or application functionality on the website.
- Do not add a multi-version download grid; show only the latest release plus a link to all releases.
- Do not copy Topka Product 1:1.
- Do not publish unverified v9.0 details before that release exists in the public GitHub repository.


## Current implementation status

The first landing-page implementation is now present on `noban-website-redesign-plan`; the default `main` branch remains unchanged.

Implemented in this branch:
- Replaced the old full-screen countdown page with the NoBan landing-page structure.
- Added responsive navigation, hero, feature cards, interface showcase, latest-release panel, FAQ and footer.
- Added the NoBan logo asset and interface visuals. The launcher panel is a scalable vector preview based on the supplied screenshot; the service panel uses the supplied screenshot.
- Added GitHub Releases integration for the latest public release only.
- Added `service/version.txt` consistency checking, a 14-day local cache, timeout handling and a graceful GitHub-unavailable state.
- Added safe text rendering for release notes, keyboard-accessible navigation/FAQ controls and reduced-motion handling.

Initial checks completed:
- JavaScript syntax check passed.
- HTML internal section links were checked.
- CSS parser reported no top-level syntax errors.
- Release rendering was tested with a mocked GitHub response.
- Cached-release fallback was tested with a simulated network failure.

Still required before merging:
- Visual review in a real browser at desktop, tablet and mobile widths.
- Confirm the final launcher preview treatment and all page copy.
- Check the live GitHub Pages build from the feature branch or a temporary preview.
- Final manual review and approval.

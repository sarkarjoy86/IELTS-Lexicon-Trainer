# IELTS Lexicon Pro — Computer-Based IELTS Listening & Spelling Practice

A production-ready, zero-error audited web application for **Computer-Delivered IELTS Listening Vocabulary & Spelling Mastery**, built with **React 18, Vite, and Tailwind CSS v4**.

## Highlights
- **Complete 37-Category Handout Dataset (`src/data/vocabulary.js`):** All 922 distinct IELTS vocabulary terms & phrases (~1,200 total words) extracted from the two source sheets, audited against Cambridge British English standards, with source print typos corrected (`burring fossil` → `burning fossil`, `canoing` → `canoeing`, `stream train` → `steam train`, `breaks` → `brakes`, duplicate removals) and US English variants gracefully accepted (`colour/color`, `centre/center`, `cheque/check`, `aluminium/aluminum`, etc.).
- **Dual-Experience Responsive Architecture:**
  - **Desktop (PC):** Fixed left productivity sidebar, multi-column category browser, and keyboard-first CD-IELTS controls (`Enter` submit/next, `Ctrl+Space` or `Alt+R` replay audio, `Alt+H` hint, `Alt+A` AI Coach, `Alt+B` bookmark).
  - **Mobile:** Dedicated compact header, fixed thumb-friendly Bottom Navigation Bar, swipeable Flashcard Deck, and anti-autocorrect exam input (`autoCorrect="off"`, `spellCheck={false}`).
- **Authentic Multi-Accent Pronunciation:** Web Speech API integration supporting **British (`en-GB`)**, **Australian (`en-AU`)**, and **American (`en-US`)** accents at `0.75x`, `1.0x`, and `1.25x` speeds.
- **Smart Character-Level Mistake Diff & Muscle-Memory Fix:** Highlights exact missing letters, extra letters, substitutions, and swapped adjacent pairs side-by-side.
- **Google Gemini AI Spelling Coach:** Generates structured 4-part coaching (Exact Mistake Analysis, Syllable Breakdown & Pronunciation Tip, Memorable Mnemonic, and IELTS Listening Context Sentence) with automatic local caching and an offline linguistic fallback coach.

## Local Development

```bash
npm install
npm run dev
```

## Environment Variables
Configure `.env` (already pre-configured with fallback support, plus an in-app API Key manager in **Settings**):
```env
VITE_GEMINI_API_KEY=your_api_key_here
VITE_GEMINI_PROJECT_NAME=projects/106913100687
VITE_GEMINI_PROJECT_NUMBER=106913100687
```

## Zero-Friction Deployment
- **Vercel:** Import repo or run `vercel` (`vercel.json` SPA rewrites included).
- **Netlify:** Connect repo or drag-and-drop `dist/` after `npm run build` (`netlify.toml` redirects included).
- **GitHub Pages:** `vite.config.js` uses `base: './'`, so deploying `dist/` to `gh-pages` works out of the box on any repository subpath.

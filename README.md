# IELTS Lexicon Pro — Computer-Based IELTS Listening & Cloud Spelling Platform

A production-ready, zero-error audited web application for **Computer-Delivered IELTS Listening Vocabulary & Spelling Mastery**, built with **React 18, Vite, Tailwind CSS v4, Firebase Auth, Cloud Firestore, and Google Gemini AI**.

## Highlights
- **Complete 37-Category Handout Dataset (`src/data/vocabulary.js`):** All 922 distinct IELTS vocabulary terms & phrases (~1,200 total words) extracted from the two source handouts, audited against Cambridge British English standards, with source print typos fixed and US English equivalents gracefully accepted.
- **Smart Target-Days Timeline & Daily Mission (`src/utils/studyPlanner.js`):** Calculates your exact daily target from your remaining days or IELTS exam date, building a balanced daily mission across Mistakes, High-Risk Traps, Personal Custom Words, and Round-Robin category distribution.
- **Firebase Auth + Production-Mode Cloud Firestore (`src/utils/firebaseClient.js`, `firestore.rules`):**
  - Free Guest Mode (`localStorage`) for instant practice of all 1,200 core words without forced registration.
  - Persistent Cloud Sign-In (`browserLocalPersistence`) via **Google One-Click OAuth** or **Email + Mandatory Verification Link** to sync progress, daily goals, custom vocabulary, and personal Gemini API keys across PC & Mobile (with a clean Flutter-ready Firestore schema).
- **Excel / MS Word / CSV Personal Word Importer (`src/components/CustomWordsImporterModal.jsx`):** Paste lists directly from Excel or Word; Gemini AI audits spelling, assigns IELTS categories, adds tips/variants, saves to your cloud database, and updates your daily goal automatically.
- **Live Google Gemini AI Spelling Coach (`src/utils/geminiCoach.js`):** Powered by low-latency `gemini-3.5-flash-lite` / `gemini-3.5-flash` with auto-discovery, in-app Free API Key setup guide (`ApiKeyGuideModal.jsx`), and offline fallback.

## Local Development

```bash
npm install
npm run dev
```

## Environment Variables (`.env` / Vercel)
```env
VITE_GEMINI_API_KEY=your_gemini_api_key
VITE_GEMINI_PROJECT_NAME=projects/106913100687
VITE_GEMINI_PROJECT_NUMBER=106913100687

VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

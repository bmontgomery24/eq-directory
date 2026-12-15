// =====================================================================
//  FIREBASE CONFIG  —  PASTE YOUR PROJECT'S CONFIG BELOW
// =====================================================================
//  Firebase console → Project settings (gear icon) → General →
//  "Your apps" → Web app → SDK setup and configuration → Config.
//
//  Replace every value that starts with PASTE_ with the real value.
//  Keep the quotes. Example of a filled-in apiKey:  apiKey: "AIzaSy...",
//
//  These values are NOT secret (every Firebase web app ships them to the
//  browser). Security comes from sign-in + firestore.rules.
// =====================================================================

export const firebaseConfig = {
  apiKey:            "AIzaSyDuwuiF8B58lneXXC8K6f_QuXWdGkmZ6kk",
  authDomain:        "eq-directory.firebaseapp.com",
  projectId:         "eq-directory",
  storageBucket:     "eq-directory.firebasestorage.app",
  messagingSenderId: "566779695299",
  appId:             "1:566779695299:web:f4d8551734503ea05d9276"
};

// Optional: the public link members will use (shown in the admin Share
// panel and encoded in the QR code). Leave "" to use this page's own
// address automatically. Example: "https://bmontgomery24.github.io/eq-directory/"
export const APP_SHARE_URL = "https://bmontgomery24.github.io/eq-directory/";

// Firebase JS SDK version loaded from the Google CDN (no build step).
export const FIREBASE_SDK_VERSION = "12.7.0";

/* ===== Neko Heist online settings =====
   Firebase project: nekoheist-90c0a (Firebase console > Project settings > General > Your apps > Neko Heist Web).
   These values are meant to be public: security comes from the Firestore rules (firestore.rules).
   Set this to null to run offline only (computer manors, progress saved on the device). */
window.NEKO_FIREBASE = window.NEKO_FIREBASE || {
  apiKey: "AIzaSyB4UcH2-hHS_4_pa3DOOox5MQImMHlLFfU",
  authDomain: "nekoheist-90c0a.firebaseapp.com",
  projectId: "nekoheist-90c0a",
  storageBucket: "nekoheist-90c0a.firebasestorage.app",
  messagingSenderId: "524285235680",
  appId: "1:524285235680:web:675be2ff583b59f9199b85",
  // Web Push key for notifications on the website: Firebase console > Project settings > Cloud Messaging > Web Push certificates
  // > Generate key pair, then paste the "Key pair" here. Left empty, the Notifications switch is hidden on the website.
  vapidKey: ""
};

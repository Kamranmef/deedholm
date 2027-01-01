/* Accounts and rankings.
   These are the settings of the Firebase project behind the live game. If you host your own copy, put your own here (steps are in SETUP-ACCOUNTS.md), or leave apiKey empty.
   These values are meant to be public: what protects players is the rules file, server/firestore.rules.
   With apiKey empty the game works without accounts, saved in the browser. */
window.DEEDHOLM_FIREBASE = {
  apiKey: "AIzaSyBT6_55E9t3c0Nuwodl-wc59OC4PnTYUIE",
  authDomain: "deedholm-98bb1.firebaseapp.com",
  projectId: "deedholm-98bb1",
  storageBucket: "deedholm-98bb1.firebasestorage.app",
  messagingSenderId: "491947843697",
  appId: "1:491947843697:web:2daf4f1b15187a0b533bd0"
};

/* The address players can write to about privacy, reports and the terms. It is shown on privacy.html and terms.html. While it is empty they are sent to the project page on GitHub. */
window.DEEDHOLM_CONTACT = "";

/* Messages between friends. Ready-made lines are always there. Typing is for friends who both said they are 18 or over, and only while this is true.
   Read "Before you switch typing on" in SETUP-ACCOUNTS.md first: in the UK it brings duties under the Online Safety Act. */
window.DEEDHOLM_CHAT = { typing: false };

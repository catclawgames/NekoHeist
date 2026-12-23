# Neko Heist

Lead a crew of cat burglars through trap-filled Japanese manors, steal the treasure, and build a base other players will try to rob.

**Play:** https://catclawgames.github.io/NekoHeist/

This repo is the website build: `index.html` is the whole game. Online play (accounts, raids, leaderboard) is enabled by putting Firebase settings in `firebase-config.js`; without them the game runs offline against computer manors.

## Notifications

Players can turn on Notifications in their profile to hear about a break-in on their manor ("[Name] broke in to your manor") or a friend request ("[Name] sent you a friend request") while the game is closed. Friend heists never notify. To switch this on for the project:

1. Firebase console > Project settings > Cloud Messaging > Web Push certificates > Generate key pair. Paste the key into `vapidKey` in `firebase-config.js`.
2. Firestore rules: let each player read and write only their own push document:
   ```
   match /push/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
   ```
3. Upgrade the project to the Blaze plan (Cloud Functions needs it), then deploy the server code in `functions/`: `npm install --prefix functions` and `firebase deploy --only functions`.

The phone apps use the Capacitor push plugin (`@capacitor/push-notifications`) with the same server code.

## Credits

The orchestral replay music uses recordings from the [Versilian Community Sample Library (VSCO 2 Community Edition)](https://github.com/sgossner/VSCO-2-CE), released into the public domain (CC0). They are packed into `orch.mp3`.

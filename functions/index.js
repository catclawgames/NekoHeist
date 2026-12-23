// Neko Heist server: sends the "while you're away" notifications.
// A device's push address is saved by the game in push/{uid} (see pushSync in game.html) when the player turns Notifications on.
//  - a new raids/{id} (a rated break-in; friend heists are kept in fraids and never notify)  ->  "[Name] broke in to your manor"
//  - a new freq/{id} friend request                                                          ->  "[Name] sent you a friend request"
// Deploy with:  firebase deploy --only functions   (needs the Blaze plan; see README)
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const admin = require('firebase-admin');
admin.initializeApp();

const GAME_URL = 'https://catclawgames.github.io/NekoHeist/';

async function sendTo(uid, body, tag) {
  const ref = admin.firestore().doc('push/' + uid);
  const snap = await ref.get();
  const tokens = ((snap.exists && snap.data().tokens) || []).filter(t => typeof t === 'string' && t);
  if (!tokens.length) return;
  const title = 'Neko Heist';
  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: { title, body, tag },
    webpush: { headers: { Urgency: 'high' }, fcmOptions: { link: GAME_URL } },
    android: { priority: 'high', notification: { tag } },
    apns: { payload: { aps: { sound: 'default' } } }
  });
  // addresses that no longer work (app removed, permission taken away) are cleared out
  const bad = [];
  res.responses.forEach((r, i) => {
    const code = (r.error && r.error.code) || '';
    if (!r.success && /registration-token-not-registered|invalid-registration-token/.test(code)) bad.push(tokens[i]);
  });
  if (bad.length) await ref.set({ tokens: admin.firestore.FieldValue.arrayRemove(...bad) }, { merge: true });
}

const nameOf = v => String(v || 'Someone').replace(/[\r\n]/g, ' ').trim().slice(0, 16) || 'Someone';

exports.raidNotify = onDocumentCreated('raids/{id}', async ev => {
  const r = ev.data && ev.data.data();
  if (!r || !r.defender || r.attacker === r.defender || r.dormant) return;   // dormant: made while the defender was away for a long time
  if (Date.now() - (r.at || 0) > 6 * 3600e3) return;   // a break-in that was queued offline and only arrived hours later isn't news any more
  await sendTo(r.defender, `${nameOf(r.attackerName)} broke in to your manor`, 'raid');
});

exports.friendRequestNotify = onDocumentCreated('freq/{id}', async ev => {
  const q = ev.data && ev.data.data();
  if (!q || q.kind !== 'req' || q.status !== 'pending' || !q.to || q.from === q.to) return;
  await sendTo(q.to, `${nameOf(q.fromName)} sent you a friend request`, 'freq-' + q.from);
});

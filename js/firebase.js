import { firebaseConfig } from "./firebase-config.js";

const isConfigured = () =>
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId &&
  !Object.values(firebaseConfig).some(value => String(value).startsWith("YOUR_"));

export async function initializeFirebase({ onAuth, onError }) {
  if (!isConfigured()) {
    onError(new Error("Firebase is not configured yet. Add your web app settings in js/firebase-config.js."));
    return false;
  }
  try {
    const root = "https://www.gstatic.com/firebasejs/13.5.0/firebase-";
    const [appSdk, authSdk, dbSdk] = await Promise.all(
      ["app", "auth", "firestore"].map(name => import(`${root}${name}.js`))
    );
    const app = appSdk.initializeApp(firebaseConfig);
    const auth = authSdk.getAuth(app);
    const db = dbSdk.getFirestore(app);
    const session = {
      signIn: (email, password) => authSdk.signInWithEmailAndPassword(auth, email, password),
      signUp: (email, password) => authSdk.createUserWithEmailAndPassword(auth, email, password),
      signOut: () => authSdk.signOut(auth),
      subscribeDays: (uid, callback, onError) => dbSdk.onSnapshot(
        dbSdk.collection(db, "users", uid, "days"), snapshot => {
          const records = {};
          snapshot.forEach(document => { const value=document.data(); records[value.date || document.id]=value; });
          callback(records);
        }, onError
      ),
      saveDay: (uid, record) => dbSdk.setDoc(dbSdk.doc(db, "users", uid, "days", record.date), record),
      subscribeBaselines: (uid, callback, onError) => dbSdk.onSnapshot(
        dbSdk.doc(db, "users", uid, "settings", "baselines"),
        snapshot => callback(snapshot.exists() ? (snapshot.data().values || {}) : {}), onError
      ),
      saveBaselines: (uid, values) => dbSdk.setDoc(
        dbSdk.doc(db, "users", uid, "settings", "baselines"), { values }
      )
    };
    window.wushilandAuth = session;
    authSdk.onAuthStateChanged(auth, user => onAuth(user, session), onError);
    return true;
  } catch (error) { onError(error); return false; }
}

# Setup and deployment

## 1. Configure Firebase

1. Open the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Add a **Web app** in Project settings → General → Your apps.
3. Copy the web app configuration into `js/firebase-config.js`, replacing all `YOUR_...` placeholders.
4. In Authentication → Sign-in method, enable **Email/Password**.
5. Create a Cloud Firestore database.
6. In Authentication → Settings → Authorized domains, add your GitHub Pages domain (for example, `yourname.github.io`).

The Firebase web config is expected to be visible in a frontend website. It is not a private server key. Never put a service-account private key in this project.

## 2. Publish Firestore security rules

In Firestore Database → Rules, publish:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

These rules isolate each account's daily records and settings. Do not use public read/write rules.

## 3. Data layout

```text
users/{uid}/days/{YYYY-MM-DD}
users/{uid}/settings/baselines
```

Daily documents contain the date, day type, time checkpoints, total made, thrown out, and net usage proxy. Fallback estimates are stored in that user's settings document.

## 4. Run locally

```bash
python -m http.server 8000
```

Open `http://localhost:8000`. Firebase must be configured before the login page can be used. The website intentionally does not silently fall back to browser-only storage, because that could make users think their records are syncing when they are not.

## 5. Deploy to GitHub Pages

1. Create a GitHub repository.
2. Upload the contents of this project folder to the repository root (so `index.html` is at the root).
3. In repository Settings → Pages, choose **Deploy from a branch**.
4. Select the `main` branch and `/ (root)` folder, then save.
5. Wait for GitHub Pages to publish the site.
6. Add the published `yourname.github.io` domain to Firebase Authentication's authorized domains.

## Account and shop data

This version stores records separately for each login. Two staff accounts do not automatically share records. If the goal changes to a shared shop-wide record book, redesign around shop membership and approved staff access.

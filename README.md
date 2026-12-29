# Wushiland Prep

A responsive browser-based prep forecasting dashboard for tracking daily production and estimating what to prepare next.

## Features

- Email/password account creation and login with Firebase Authentication.
- Cloud Firestore storage separated by Firebase user ID.
- Date-based daily history with previous/next date navigation.
- Timestamped production checkpoints.
- Closing totals for made and thrown-out quantities.
- Per-user fallback estimates.
- Lightweight Ridge Regression forecasting with a historical baseline fallback.
- Responsive static website suitable for GitHub Pages.

## Tech stack

HTML, CSS, JavaScript ES modules, Firebase Authentication, Cloud Firestore, GitHub Pages, and a JavaScript Ridge Regression model.

## Project structure

```text
wushiland-prep/
├── index.html
├── css/styles.css
├── js/data.js
├── js/firebase-config.js
├── js/firebase.js
├── js/main.js
└── js/model.js
```

## Getting started

1. Follow `SETUP.md` to create and configure a Firebase project.
2. Put the Firebase Web App config in `js/firebase-config.js`.
3. Enable Email/Password Authentication and create Firestore.
4. Publish the Firestore rules from `SETUP.md`.
5. Run locally with `python -m http.server 8000`, or deploy the folder to GitHub Pages.

## Data model

```text
users/{uid}/days/{YYYY-MM-DD}
users/{uid}/settings/baselines
```

Each login sees only its own records when the recommended Firestore security rules are enabled. Daily history and forecast fallback settings load from Firestore after sign-in.

## Forecasting notes

The model uses timestamped cumulative-use checkpoints and closing net usage (total made minus thrown out) as a rough historical demand target. It is not a generative AI model. Until enough checkpoint history is available, the app uses historical daily estimates and configurable fallback values.

## Limitations

- Shop operating hours are currently configured for 11 AM–10 PM.
- Net made-minus-waste is only a proxy for demand.
- Records are private to each account, not shared across employees.
- Forecasts should be evaluated against actual outcomes before operational reliance.

# Wushiland Prep

**Smarter preparation. Better daily operations.**

Wushiland Prep is a preparation forecasting tool designed to help staff make better decisions about daily production.

Instead of relying entirely on guesswork, the application uses recorded production checkpoints and historical preparation data to estimate what should be prepared next.

## Features

- **Prep Forecasting:** Get estimates for how much to prepare based on current conditions and historical patterns.
- **Daily Checkpoints:** Record production throughout the day to track how preparation progresses.
- **Daily History:** Review previously recorded production and preparation data.
- **Closing Records:** Record total quantities prepared and discarded at the end of the day.
- **Personal Accounts:** Sign in to access your saved records.
- **Responsive Interface:** Access the application from a desktop, tablet, or mobile browser.

## Getting Started

1. Open the Wushiland Prep website.
2. Create an account using your email and password.
3. Sign in to access the preparation dashboard.
4. Select the current day type and enter the relevant operating conditions.
5. Enter current batch and available preparation quantities.
6. Review the recommended preparation estimates.
7. Save checkpoints throughout the day to build a record of production.
8. At closing, record the total quantities prepared and discarded.

## How Forecasting Works

Wushiland Prep uses historical production checkpoints and closing records to estimate preparation needs.

The forecasting system combines historical averages with a lightweight regression model when sufficient historical data is available.

Forecasts are estimates rather than guaranteed demand predictions. Staff should continue using their judgment when deciding how much to prepare.

## Data and Privacy

Each account has its own saved records. Users can access their own historical preparation data after signing in.

Records are stored using Firebase Authentication and Cloud Firestore.

Currently, records are associated with individual accounts and are not automatically shared between employees.

## Important Notes

- Forecast accuracy improves as more reliable historical records are collected.
- Closing totals use quantities prepared minus quantities discarded as an approximate measure of usage.
- Actual customer demand may differ from estimated usage.
- Preparation recommendations should always be reviewed by staff before making production decisions.

---

**Wushiland Prep**  
A tool for smarter daily preparation.
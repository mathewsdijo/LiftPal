# LiftPal – Workout Tracker (PWA)

LiftPal is a mobile-first workout tracker for solo and buddy sessions. It runs as a static web app that you can add to your iPhone home screen. All data stays on your device in IndexedDB. There's no login and no backend, and the app works offline.

## Files
```
index.html            App shell
styles.css            Dark, iOS-style UI
js/app.js             App logic (feed, logging, progress, settings, import/export)
js/xlsx-lite.js       Built-in .xlsx/.csv reader & writer (no external libraries)
manifest.json         PWA manifest
sw.js                 Service worker (offline support)
icons/                App icons
```
There are no external dependencies or CDNs: the charts are inline SVG, and the spreadsheet code is built in.

## Host on GitHub Pages
1. Create a new GitHub repository, for example `liftpal`.
2. Upload **the contents** of this folder to the root of the repo, keeping the `js/` and `icons/` folders.
3. Go to **Settings → Pages → Build and deployment**, set **Source: Deploy from a branch**, then **Branch: main / (root)** → **Save**.
4. After a minute or two, the app is live at `https://<your-username>.github.io/liftpal/`.

You can also drag the folder onto **Netlify Drop** (app.netlify.com/drop). The app must be served over **HTTPS** for offline mode and installation to work.

## Add to your iPhone home screen
1. Open the URL in **Safari**.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Launch LiftPal from the icon. It opens full-screen like a native app.

Note: iOS keeps separate storage for Safari and the home-screen app. Log your workouts in the home-screen app, and use **Export** regularly as a backup.

## Using the app
- **Feed:** shows a summary card (workouts, total volume and streak for This Week, This Month or All Time), All / Solo / Buddy filter pills, and sessions grouped by date. Tap a session to see details, edit it or delete it.
- **"+" (Log Workout):** use the Solo | Buddy toggle, enter a name, date, time and notes, then add exercises from a searchable list or create your own. Log reps × weight per set with "+ Add set" and "Copy last set". Each exercise shows "Last time", and volume and estimated 1RM update as you type.
- **Progress:** filter by mode and range (1M/3M/6M/1Y/All). Pick an exercise to see estimated 1RM and volume charts, plus a sessions-per-week chart (Solo/Buddy stacked), personal records and all-time totals.
- **Settings:** set the unit label (lb/kg), export or import data, download templates, or clear all data.

**Calculations:** set volume = reps × weight. Estimated 1RM uses the Epley formula, weight × (1 + reps/30), taken from the best set; a 1-rep set uses the weight lifted.

## Spreadsheet format (download / upload)
Each row is one set:

`SessionID, Date, Time, SessionName, Mode (Solo/Buddy), Exercise, SetNumber, Reps, Weight (lb), SetVolume, Est1RM, SessionNotes`

- **Export** to .xlsx or .csv from the **⋯** menu or Settings. On iPhone, the Share sheet opens so you can choose **Save to Files**.
- **Import** a .xlsx or .csv file. A preview shows **New / Updated / Duplicate** sessions before anything is saved. Rows are matched by `SessionID`. Updated sessions are only overwritten if you turn on the overwrite switch.
- **Adding rows in Excel:** reuse a SessionID to group sets into one session, or leave it blank and rows with the same Date + Time + SessionName are grouped automatically. Date, Exercise and Reps are required. SetVolume and Est1RM are recalculated by the app, so you can leave them blank.

## Updating the app later
After changing any file, edit `sw.js` and change `const CACHE = 'liftpal-v1'` to `'liftpal-v2'` (and so on), then re-upload. Your workout data isn't affected.

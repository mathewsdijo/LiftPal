# LiftPal – Workout Tracker (PWA)

LiftPal is a mobile-first workout tracker for solo and buddy sessions. It runs as a static web app (no backend or login) that you add to your iPhone home screen. Data is stored on the device in IndexedDB, and the app works offline.

## Files
```
index.html        App shell
styles.css        Dark, iOS-style UI
js/app.js         App logic
js/xlsx-lite.js   Built-in .xlsx/.csv reader & writer (no external libraries)
manifest.json     PWA manifest
sw.js             Service worker (offline support)
icons/            App icons
```

## Updating your GitHub Pages site
1. In the `liftpal` repo, choose **Add file → Upload files**.
2. Drag in **all** of these files and folders, replacing the old ones, then **Commit**.
3. Wait about a minute, then fully close the home-screen app and open it again. If you still see the old version, close and reopen it once more.

Workouts you already logged are kept and upgraded automatically.

## Logging a workout
- **Solo | Buddy toggle.** Buddy mode shows **Me** and **Buddy** side by side for every set. Solo mode shows one person.
- **Equipment chips** on each exercise. The app picks a sensible default and remembers whatever you choose for each exercise.
  - **Bar + plates:** tap the weight box to open the plate calculator. Pick the bar (45 / 35 / 25 / 15 lb, no bar, or custom), then tap plates to add **one side**. Total = bar + 2 × plates per side. Tap "Same as before" to reuse the previous set's plates.
  - **Dumbbell / Kettlebell / Cable / Bodyweight:** type the weight. For dumbbells, enter the weight of one dumbbell.
- **Reps are optional.** The main thing tracked is weight per set. Volume (weight × reps) and estimated 1RM (Epley) are only calculated for sets with reps.
- **+ Set / Copy last / Superset.** "Superset" links another exercise to the last set, with its own weight (and equipment) for Me and Buddy.

## Progress
Use the **Me | Buddy** toggle to switch whose progress is shown. The page includes:
- a top-weight chart, plus estimated 1RM and volume charts when reps are logged
- sessions per week
- personal records (heaviest weight)
- all-time totals

## Spreadsheet (download / upload)
Each row is one set for one person:

`SessionID, Date, Time, SessionName, Mode, Exercise, Equipment, SetNumber, Person (Me/Buddy), Weight (lb), Reps, BarWeight, PlatesPerSide, SupersetOf, SetVolume, Est1RM, SessionNotes`

- **PlatesPerSide** looks like `45+10`.
- **SupersetOf** names the main exercise when the row is a superset partner (same SetNumber).
- **Import** shows New / Updated / Duplicate sessions before anything is saved. Existing sessions are only overwritten if you turn that on.
- Files from the earlier version (without Person or Equipment columns) still import. Those rows are treated as "Me".

## Hosting from scratch
GitHub repo → upload these files to the root → **Settings → Pages → Deploy from a branch → main / (root)**. Then open the site in Safari, tap **Share → Add to Home Screen**.

When you change files later, bump `CACHE` in `sw.js` (for example to `liftpal-v3`).

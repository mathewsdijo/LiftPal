# LiftPal – Workout Tracker (PWA)

LiftPal is a mobile-first workout tracker for solo workouts or training with buddies. It runs as a static web app that you add to your iPhone home screen. Data is saved on the phone and can also sync to one shared Google Sheet.

## Files
```
index.html, styles.css, js/app.js, js/xlsx-lite.js   The app
manifest.json, sw.js, icons/                          PWA install + offline support
google-apps-script.gs                                 Paste into your Google Sheet for syncing
```

## Updating your GitHub Pages site
Upload everything **except** `google-apps-script.gs` to the repo root, replacing the old files, and commit. Then fully close and reopen the home-screen app. Workouts already on the phone are kept and upgraded automatically.

## Buddies
- **Settings → Workout buddies:** rename a buddy, tap **+ Add buddy** to add more, or tap the trash icon to remove one. Past workouts keep their names and numbers.
- **In a workout:** switch to **Buddy** and tap who is training with you (any number of people).
  - Tap **+ Guest** for someone joining just once. Guests are saved only in that workout and are not added to your buddy list.
- **Layout:** with 2 people, sets show side by side. With 3 or more, each set lists one line per person.
- **Progress:** pick a person at the top to see their charts and records.

## Shared Google Sheet (one-time setup, about 5 minutes)
1. Create a Google Sheet and share it with your buddy.
2. In the sheet, open **Extensions → Apps Script**, delete the sample code, and paste in all of `google-apps-script.gs`.
3. Change `SYNC_KEY` to your own secret word, then click **Save**.
4. Click **Deploy → New deployment**, set the type to **Web app**, set **Execute as** to **Me** and **Who has access** to **Anyone**, then click **Deploy**. Approve access when asked, and copy the **Web app URL** (it ends in `/exec`).
5. In LiftPal, go to **Settings → Google Sheet sync** and enter your name, the URL and the key. Your buddy enters the same URL and key in their app, with **their own** name.

How syncing works:
- The app syncs when it opens, after every save, and when you tap **Sync now** (also in the **⋯** menu).
- Each row in the sheet is one set for one person, matched by the **Person** name.
  - Your buddy's phone shows your sets under your name, and theirs under "Me".
  - Each person's name in the app must match the name the other person gave them as a buddy, for example "Dijo" and "Vibin".
- You can edit cells directly in the sheet; the change appears in the apps on their next sync.
  - If you add rows by hand, give each workout a unique `SessionID`.
- Deleting a workout in the app removes it from the sheet. **Clear all data** only clears that phone.
- If you edit the script later, publish the change with **Deploy → Manage deployments → Edit → Version: New version**.
- Keep the URL and key private. Anyone who has both can change the sheet.

**Why Google Sheets instead of OneDrive Excel:** syncing with an Excel file on OneDrive requires registering an app in Microsoft Azure and signing in with a Microsoft account on every phone. Work accounts often block this. The Google Sheet approach needs no sign-in inside the app, and you can still download the data as an Excel file at any time.

## Logging tips
- **Equipment chips per exercise:**
  - **Bar + plates** opens the plate calculator. Enter the plates on one side; total = bar + 2 × plates per side.
  - **Dumbbell, kettlebell and cable:** type the weight. For dumbbells, enter the weight of one dumbbell.
- **Reps are optional.** Volume and estimated 1RM appear only for sets that have reps.
- **Superset** links another exercise to the last set.

## Backup files
**Settings → Backup files** exports or imports .xlsx/.csv files using the same columns as the sheet. Importing shows a preview first.

When you change files later, bump `CACHE` in `sw.js` (for example to `liftpal-v4`).

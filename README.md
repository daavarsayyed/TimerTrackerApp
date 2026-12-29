# TimerTracker

An Android app for daily prayer and roohani routine: prayer and jamaat times, a section for each prayer, nafl times, a tahajjud alarm, a voice counter before prayer, and a live wallpaper.

**APK:** download `TimerTracker.apk` from the Releases page. A new APK is built on every change.

- `app/src/main/assets/www`: screens and time calculation (offline)
- `app/src/main/java`: alarms, voice, Bluetooth, location, wallpaper
- `tests`: calculation tests, run `node tests/engine.test.js`

The signing key is not in this repository. It is kept in Settings > Secrets and variables > Actions as `SIGNING_KEY`.

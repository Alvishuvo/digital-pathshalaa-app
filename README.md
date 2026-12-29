# Digital Pathshalaa — Android app

Capacitor WebView app for https://digitalpathshalaa.com

- App ID: com.digitalpathshalaa.app
- Build: push to `main` → GitHub Actions builds signed APK (direct install) and AAB (Play Store). Download from the Actions run → Artifacts.
- Signing keystore: `android/app/dp-release.keystore` + `android/keystore.properties` (keep this repo PRIVATE; back these two files up — the Play Store needs the same key for every update).
- New version: bump `versionCode` and `versionName` in `android/app/build.gradle`, then push.

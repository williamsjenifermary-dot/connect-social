# Connect Social Android test app

This is a small Android WebView wrapper for the existing Connect Social website.

The APK loads:
https://williamsjenifermary-dot.github.io/connect-social/

To build a test APK:
1. Open the repository's Actions tab on GitHub.
2. Select "Build Connect Social Android APK".
3. Select "Run workflow".
4. When the run finishes, download the "Connect-Social-Test-APK" artifact.
5. Extract the ZIP and install app-debug.apk on an Android test phone.

This is a debug/testing APK, not a Play Store release. Rebuild after website changes only if the wrapper itself changes; the app loads the live website.

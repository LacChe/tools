# Tools for Android

A small companion to the web hub: you sign in with your hub account, and it offers the To-do home screen widget
(`tools/todo/`, same Supabase tables). The app icon and sign-in colours are taken from `icons/` and `themes/default/shared.css` at build time.

## One-time signing setup

Every release must be signed with the same key, or Android will not install it over the old one.
On your own computer (needs Java's `keytool`), choose a long password and run:

    keytool -genkeypair -keystore release.jks -alias todo -keyalg RSA -keysize 2048 -validity 10000
    base64 -w0 release.jks        # macOS: base64 -i release.jks

In the repo's Settings > Secrets and variables > Actions, add:

- `ANDROID_KEYSTORE_BASE64`: the base64 output
- `ANDROID_KEYSTORE_PASSWORD`: the password

Keep `release.jks` and the password somewhere safe. Never commit them.

## Install

Download `tools.apk` from the latest release (or add this repo to Obtainium to be told about new ones),
open the app, sign in, then add the widget to the home screen.
Without the secrets, the workflow run has a debug APK under Artifacts. Uninstall it before installing a release.

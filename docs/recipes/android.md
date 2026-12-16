# Optional recipe: Android / Google Play

This template is a web/Worker starter. **Do not** enable Android GitHub Actions by default. Add a separate path-scoped workflow only when the new repository has a native Kotlin, Godot, or Expo/React Native Android target.

## Recommended release approach

1. Choose a unique `applicationId` / package ID for the new app; do not reuse another app's package name.
2. Produce and verify a signed **Android App Bundle (`.aab`)** for Google Play. Use a debug APK only for local testing.
3. Keep the keystore, passwords, and Google Play Publisher service-account JSON in secure CI credentials (for example `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` as a repository secret), never in Git.
4. Use a **separate** manual/release workflow to publish to Google Play **Internal Testing**. Do not ship to production automatically when code lands on main.
5. Verify versionCode monotonicity, package name, signing identity, track eligibility, and Android permissions before upload.
6. Record the exact Google Play console setup steps and test the installation with the intended tester account.

For multi-target repos, only run the affected Android build/test jobs when Android source or release configuration changes. Keep routine PR checks small to conserve GitHub Actions minutes.

## Godot / web export caveat

Godot browser exports and installed Android apps may load different assets/settings. Explicitly verify graphics, resolution scaling, input handling, resource imports, and generated sprites in both targets. Track original artwork and source sprite sheets in the repository, not just built exports. For a game-only repo, remove the React/Hono starter app and retain this repo's security, documentation, and CI conventions.

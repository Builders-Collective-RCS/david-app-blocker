---
name: ios-builds
description: Cut Chip's iOS development build (everything included) or production build (unused libraries stripped, version bumped and tagged, uploaded to TestFlight internal testing), and work with the app's App Store Connect record through the API. Use whenever asked to build, rebuild, install, archive, upload, release, or check the app in App Store Connect.
---

# Chip iOS builds

Read `mobile/AGENTS.md` first for why the two builds differ: development builds are rare and expensive and must
include everything; production builds carry only what the app uses.

Everything runs from `mobile/` on Mihai's Mac with Node 24 (`nvm use`). Apple team `ZL88YNBZC6`, bundle ID
`com.davidlee.chip`, App Store Connect app id `6826028640`, app group `group.com.davidlee.chip`. Signing is
Automatic in Xcode, for the app and the three extension targets.

## Development build (David's phone)

Follow `mobile/README.md`, section "For the Mac owner: native builds". Rules:

- Remove nothing. Every dependency and plugin stays, used or not.
- Before `prebuild`, confirm `package.json` and `app.json` are clean in `git status` (no leftover pruning from a
  production build).
- After a new build, update "Libraries already included" in `README.md` if the dependency list changed.

## Production build

Do the steps in this order. Stop and report if any step fails; do not improvise around it.

### 1. Bump the version, commit, tag

- In `app.json`: set `expo.version` to the new semver (`1.2.3`) and increment `expo.ios.buildNumber` (add it if
  missing; it must be higher than any build already uploaded for that version). Keep `package.json` `version` in
  sync.
- Commit with a message like `release 1.2.3`, then `git tag v1.2.3`. Do not push (owner's rule).

### 2. Audit the dependencies and strip the unused ones (temporary)

- For every package in `package.json` `dependencies`, grep `src/` and `targets/` for its name. A package is
  **used** if it is imported anywhere, or if a used package needs it (Expo Router needs `expo-linking`,
  `expo-constants`, `expo-status-bar`, `react-native-screens`, `react-native-safe-area-context`; `@expo/vector-icons`
  needs `expo-font`; `react-native-reanimated` needs `react-native-worklets`). Always keep `expo`, `react`,
  `react-native`, `expo-router`, `expo-splash-screen`, `expo-system-ui`, `expo-build-properties`,
  `expo-dev-client`, `react-native-device-activity`.
- Edit `package.json` and `app.json` by hand: delete the unused packages from `dependencies` and their entries from
  `plugins`. Priority is anything that adds a permission string or entitlement (as of 0.0.3:
  `react-native-nfc-manager`, `expo-camera`, `expo-sensors`, `expo-audio`). Pure JS or UI libraries can stay if
  removing them is not clearly safe.
- `expo-notifications` is used (local goal-deadline reminders, `src/lib/notifications.ts`): keep the package, but
  remove its entry from `app.json` `plugins`. The plugin only adds the push entitlement (`aps-environment`), which
  local notifications do not need. If the app ever adds remote push, keep the plugin and expect `aps-environment`.
- Then:

```bash
npm install
npx expo prebuild --platform ios --clean
```

- Verify: `ios/Chip/Chip.entitlements` contains only `com.apple.developer.family-controls` and the app group (no
  `aps-environment`); `ios/Chip/Info.plist` has no usage strings for features the app does not use (today only
  Face ID remains; local notifications need no usage string).

These edits are never committed.

### 3. Archive and upload

```bash
xcodebuild -workspace ios/Chip.xcworkspace -scheme Chip -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/Chip.xcarchive \
  -allowProvisioningUpdates archive
xcodebuild -exportArchive -archivePath build/Chip.xcarchive -exportPath build/export \
  -exportOptionsPlist ExportOptions.plist -allowProvisioningUpdates
set -a; source .config/appstoreconnect.env; set +a
xcrun altool --upload-app -f build/export/Chip.ipa -t ios --apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID"
```

`altool` looks for the `.p8` in `./private_keys`, `~/private_keys`, `~/.private_keys` or
`~/.appstoreconnect/private_keys`; symlink `mobile/.config/AuthKey_<KEY_ID>.p8` into `./private_keys/` (gitignored
by `*.p8`) on first use. `ExportOptions.plist` (method `app-store-connect`, `teamID` `ZL88YNBZC6`,
`signingStyle` `automatic`) is committed.

### 4. Restore the development configuration

Immediately after the upload succeeds (or fails), before anything else:

```bash
git checkout -- package.json package-lock.json app.json
npm ci
npx expo prebuild --platform ios --clean
```

`git status` must be clean except for untracked build output.

### 5. Put the build on TestFlight internal testing

Internal testers (App Store Connect team members) get builds without Beta App Review. Use the API helper:

```bash
# wait until the uploaded build is processed (PROCESSING -> VALID), poll every ~60s
.agents/skills/ios-builds/scripts/asc.py GET "/v1/builds?filter[app]=6826028640&sort=-uploadedDate&limit=1&fields[builds]=version,processingState,expired"
# find the internal group
.agents/skills/ios-builds/scripts/asc.py GET "/v1/betaGroups?filter[app]=6826028640&fields[betaGroups]=name,isInternalGroup"
# add the build to it
.agents/skills/ios-builds/scripts/asc.py POST "/v1/betaGroups/<GROUP_ID>/relationships/builds" '{"data":[{"type":"builds","id":"<BUILD_ID>"}]}'
```

If the internal group has "automatic distribution" on, the build appears there by itself after processing; still
confirm with the first call. External groups and App Store submission need Beta App Review / App Review and are
done only on Mihai's explicit, named instruction, never as part of this skill.


## App Store Connect API

Key lives in `mobile/.config/` (gitignored, owner-only): `AuthKey_<KEY_ID>.p8`, `appstoreconnect.env`
(`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_PATH`), `appstoreconnect-key.json` (fastlane format). Team key `cli-agent-admin`,
role Admin, shared with Mihai's other apps (the same files as `~/dev/paced-breathing-3.0/expo-react-native/.config/`;
the older `cli-agent` key now gets 401). If the folder is missing, ask Mihai; do not search for the key.

`scripts/asc.py` (run from the repo root or `mobile/`, uses `/usr/bin/python3` because that interpreter has
`cryptography`) signs a JWT and calls the API:

```bash
.agents/skills/ios-builds/scripts/asc.py GET  "/v1/apps/6826028640/appStoreVersions?limit=3"
.agents/skills/ios-builds/scripts/asc.py POST "/v1/..." '<json>'
.agents/skills/ios-builds/scripts/asc.py token     # JWT for a raw curl
```

Reads are always fine. Writes that users can see (submitting for review, releasing, external TestFlight groups,
metadata) only on Mihai's explicit instruction.

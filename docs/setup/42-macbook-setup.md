# 42 — Continuing on a MacBook

Written on December 28, 2026, after the user asked how to continue the project on a MacBook. **These steps are planned, not yet tried on a Mac.** Record what actually happens there, including any fixes, below the steps. Everything here is free (D35). Run the commands in the Mac’s **Terminal** app.

## 1. Tools

1. Install **Xcode** from the App Store. Open it once, accept the license and let it install its components. Then run `xcode-select --install`.
2. Install **Homebrew** from brew.sh, and run the two “Next steps” commands it prints.
3. Install Node 24, Git, CocoaPods, Watchman and the GitHub CLI, and put Node 24 on the path:

```bash
brew install node@24 git cocoapods watchman gh
echo 'export PATH="$(brew --prefix)/opt/node@24/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
node -v
```

`node -v` should start with `v24`. The project was set up with Node 24.18.0 and needs at least 22.13.0. Homebrew keeps `node@24` off the path unless told otherwise.

4. Sign in to GitHub with `gh auth login` (GitHub.com, HTTPS, browser).

## 2. The code

```bash
cd ~/Desktop
gh repo clone Heatnervana/SAKAY-LAKAD
cd SAKAY-LAKAD
npm ci
```

If pull request 1 is not merged yet, run `git switch local-work-2026-12-28` before `npm ci`.

## 3. The app on the iPhone simulator

```bash
npx expo run:ios
```

The first run generates `ios/`, installs its pods and builds the development client `com.sakaylakad.local`; expect 10–20 minutes. Afterwards, `npx expo start --dev-client` and pressing `i` are enough. Rebuild with `npx expo run:ios` after any native package change ([dependencies](../architecture/dependencies.md)).

For a real iPhone, add an Apple ID in Xcode under **Settings → Accounts**, connect the phone and run `npx expo run:ios --device`. A free Apple ID’s install lasts 7 days.

## 4. Optional

- **Checks:** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`.
- **Local backend:** start Docker Desktop, then `npm run db:start`, `npm run db:test` and `npm run test:api`.
- **Android:** Android Studio, then `npx expo run:android`.

## 5. Moving between machines

- Before stopping: `git add -A`, `git commit -m "…"` and `git push`. Before starting on the other machine: `git pull`.
- Use one branch at a time on both machines.
- `ios/` and `android/` are generated on each machine and ignored by Git, so each machine builds its own.
- The README’s `npm.cmd` commands are plain `npm` on a Mac.
- The project rules travel with the repository in `AGENTS.md`. Note that D42 still says the agent never commits or pushes; the user asked for each commit so far.

## 6. iOS evidence still open

The Mac is the first chance to record the iOS checks that I00 lists: native launch, tabs and fonts, and the probe screen at `sakaylakad-dev://readiness` (SQLCipher, session size, interrupted writes). Record the Xcode, iOS and simulator versions with each result, failing or passing. None of these steps needs a store listing or a paid Apple Developer account.

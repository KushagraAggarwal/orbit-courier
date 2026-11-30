# Orbit Courier

Orbit Courier is a short flight-programming puzzle game for ages 10–18. Plot a route, collect cargo, and dock. Rework the route to match the fewest possible commands and earn a star.

The campaign has 12 hand-built missions. Daily mode generates a board from the current UTC date, so players on the same date get the same puzzle. It alternates between three board types and offers a rolling 366-day archive. Players can access all 366 archive dates immediately. The generator tests cover 365 dates before launch and the first 730 dates from launch. Daily boards are created on the device and do not require a scheduler, server, or future content uploads. Keep the generator for existing dates stable so saved scores continue to match their boards.

## Project layout

| Path | Contents |
| --- | --- |
| web/ | HTML, CSS, gameplay, campaign, daily challenges, and score storage |
| tests/ | Node.js game logic and Playwright browser tests |
| scripts/ | Web build and local preview server |
| android/ | Android wrapper and scripts to build an APK or AAB |
| .github/ | Automated checks, Pages deployment, and dependency updates |

## Local development

Install Node.js from the version in .nvmrc, then run:

    npm ci
    npm run dev

Open http://127.0.0.1:8080. To test the production build:

    npm test
    npm run build
    npx playwright install chromium
    npm run test:browser

The build emits dist/index.html, which also opens directly in a browser. Local scores are tied to the browser's storage origin or the Android installation. The game has no accounts, ads, analytics, purchases, or application server.

## GitHub Pages

Use a GitHub repository with Pages enabled. In Settings → Pages, choose **GitHub Actions** as the source. Push to main or run **Test and deploy** from the Actions tab. The workflow deploys only after the game logic and desktop and mobile Chromium tests pass. Share the Pages URL from the completed deployment.

[GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Android

Use PowerShell 7, JDK 17 on PATH, and the Android SDK with build tools and a platform installed. Set JAVA_HOME to your JDK and ANDROID_HOME to the SDK, or pass the SDK path using -Sdk. Start from the repository root after npm ci:

    ./android/Build.ps1

The script builds the same game as GitHub Pages and wraps it in an offline, debug-signed APK. Pass -Bundletool with the local path to Google's bundletool JAR to also build an unsigned Android App Bundle. The manifest declares target Android 16 (API 36). The preview was compiled with the available API 35 platform and uses no API 36 calls.

Before Play Store release, confirm the permanent application ID, test on real Android devices, sign the release bundle with your upload key, and complete the Play Console store, privacy, and content declarations.

[Google bundletool](https://github.com/google/bundletool/releases) · [Android app signing](https://developer.android.com/studio/publish/app-signing) · [Google Play Families requirements](https://support.google.com/googleplay/android-developer/answer/9893335)

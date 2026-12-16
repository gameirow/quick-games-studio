# Where we can publish, how often, and as apps (research notes, 2026-12-10)

**Evidence quality:** facts marked **[official]** come from the platform's own pages. Facts marked **[3rd-party]** come from guides that quote the platform; check them before relying on them.

## 1. Web portals

### CrazyGames (primary)
- **No published limit** on how many games one developer can submit, or how often. **[official, by absence]** None of the FAQ, requirements or quality pages mention one.
- **Every game is reviewed by hand:** "Thousands of games are submitted every week, and we review every one by hand." **[official]** No turnaround time is published for the first review. Updates are "usually processed within the same working day". **[official]**
- **Rejection reasons that matter for shipping many games:** "Unoriginal content (e.g. clones or asset flips)". To earn money, a game must "Be original and clearly distinguishable from existing games". **[official]**
  - Resubmitting with small tweaks: "the outcome will most likely be the same." **[official]**
  - Name and icon must not be easily confused with another game. **[official]**
- **Launch stages:** QA review → **Basic Launch** (small audience, SDK optional, no money) → **Full Launch** (SDK required, ads on, second QA). **[official]** Basic Launch lasts **7–21 days**, ending after ≥ 7 days and 500 plays. **[3rd-party]**
- **AI-made games:** no AI-specific rule. Judged on the same originality and asset-rights rules. **[3rd-party, consistent with official pages]**
- **Exclusivity is optional.** A game can be live elsewhere. **[official]** Opting into 2 months of browser-only exclusivity after Full Launch reportedly raises pay **50%**. App stores and Steam don't count as browser sites. **[3rd-party citing Terms 3.1 and 5.5; read the Terms PDF before opting in]**
- **Apps elsewhere don't hurt:** being on Google Play, the App Store or Steam "doesn't affect your eligibility for revenue share". **[official]** No app-store links inside the CrazyGames build. **[3rd-party]**
- **Payout:** monthly, €100 minimum. No revenue percentage is published. **[official]**

### Poki
- Hand-curated. They "focus on games that are proven" and don't feature "direct copies or clones". Games inspired by others are fine if they add something new. **[official]**
- Initial download around 8 MB. **[3rd-party, check sdk.poki.com/requirements]**
- No submission-count limit found. In practice you pitch, and they choose.

### Others (no exclusivity needed)
- **Y8:** upload is free and reviewed. Revenue share only after approval and once a studio is created. Reportedly rejects duplicate or templated games. **[official + 3rd-party]**
- **GameDistribution, GameMonetize, itch.io:** no official duplicate rules found. Each has its own SDK and account. A portal build must carry only that portal's SDK and no other portal's branding.

## 2. Turning web games into apps

| Store | Cost | Gatekeeping | Wrapper |
|---|---|---|---|
| **Microsoft Store** | **Free** for individuals (ID + selfie check) **[official]** | Review typically 24–48 h **[official]** | PWABuilder packages the web game **[official]** |
| **Google Play** | $25 one-time **[3rd-party]** | New personal accounts: **12 testers opted in for 14 continuous days** before production access **[3rd-party, widely repeated]**. Company accounts exempt. | Capacitor or TWA (Trusted Web Activity) |
| **Apple App Store** | **$99/year**; apps are removed if you stop paying **[official]** | Guideline 4.2: must be more than a repackaged website. Reviewers test offline (Airplane Mode). Bundle the game inside the app, never load it from a URL. **[3rd-party]** | Capacitor. Building needs Xcode, so a Mac or a cloud Mac. |

**Policies that limit "one game a day":**
- **Google Play bans "multiple apps with highly similar functionality, content, and user experience"** (Repetitive Content spam policy). **[official]** Two tower defense games with clearly different mechanics are fine. Reskins risk the account.
- **Apple 4.2** plus its spam rule (4.3, not fetched here) apply the same idea.

**Engineering gap:** portal SDK ads don't work in apps. An app build needs a different ad network (e.g. AdMob) or a paid "no ads" version, plus a privacy policy URL. `shared/portalSdk.ts` would need an "app" backend.

## 3. Sources
- CrazyGames FAQ: https://docs.crazygames.com/faq/
- CrazyGames requirements: https://docs.crazygames.com/requirements/intro/ , https://docs.crazygames.com/requirements/quality/
- Portal Ready on CrazyGames (3rd-party): https://portalready.world/portals/crazygames/
- Playgama on AI games (3rd-party): https://playgama.com/blog/business-faqs/what-is-the-crazygames-policy-on-publishing-ai-generated-gam/
- Poki quality guidelines: https://sdk.poki.com/poki-quality-guidelines , requirements: https://sdk.poki.com/requirements
- Y8 upload: https://www.y8.com/upload
- Microsoft Store free individual registration: https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/
- Publish a PWA to the Microsoft Store: https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/microsoft-store
- Google Play 12 testers (3rd-party): https://www.choicely.com/blog/google-play-12-tester-rule
- Google Play spam / repetitive content: https://support.google.com/googleplay/android-developer/answer/9899034
- Apple fee: https://developer.apple.com/support/fee-waiver
- Apple 4.2 web wrappers (3rd-party): https://appflight.dev/learn/rejections/app-store-guideline-4-2-minimum-functionality/

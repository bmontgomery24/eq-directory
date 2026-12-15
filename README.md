# Elders Quorum · Skills & Networking (live version)

The real, sign-in protected version of the EQ directory demo
(https://bmontgomery24.github.io/eq-directory-demo/). Same look and features, plus:

- Passwordless **email-link sign-in** (plus optional **Sign in with Google**). Nothing is visible until you sign in.
- Data stored in **Cloud Firestore**. Each person can only edit their own listing. Admins (Blake and Tyler) can edit or remove anyone.
- **Preloaded list**: an admin pastes or uploads the quorum list (name, email, optional phone). When a preloaded brother signs in with that email, his name and phone are already filled in and he's asked to **Finish your profile**.
- **Backup path**: anyone with the link can sign in and **Add Yourself**, even if they weren't preloaded.
- First sign-in **walkthrough** that explains how it works and prompts Add Yourself / Finish your profile.
- Admin-only **Share** panel with the app link and a QR code, plus an **All Members** list.
- Web app manifest and icons so **Add to Home Screen** looks like an app.

No build step. It's plain HTML/CSS/JS, and the Firebase SDK loads from Google's CDN.

## Files

| File | What it is |
|---|---|
| \`index.html\` | Page structure (sign-in screen, directory, form, How to Use, Admin) |
| \`styles.css\` | Demo styles, unchanged, plus a few additions for sign-in/admin screens |
| \`app.js\` | All app logic (auth, Firestore, UI) |
| \`firebase-config.js\` | **Paste the Firebase config here** (placeholders until then) |
| \`firestore.rules\` | Database security rules to publish in the Firebase console |
| \`manifest.webmanifest\`, \`icons/\` | Home-screen app name and icons |
| \`.nojekyll\` | Tells GitHub Pages to serve the files as-is |
| \`firebase.json\`, \`tests/rules.test.mjs\` | Optional: run the security-rules tests locally with the Firebase emulator |

---

## Step-by-step setup

### 1. Create the Firebase project
1. Go to https://console.firebase.google.com and sign in with the Google account that should own it (Blake's).
2. Click **Create a project** (or **Add project**). Name it something like \`eq-directory\`.
3. Google Analytics is optional. You can turn it off. Click **Create project**.
4. Stay on the free **Spark** plan. Don't upgrade. Everything here fits in the free tier.

### 2. Register a web app and copy the config
1. On the project overview page, click the **Web** icon (\`</>\`).
2. Nickname: \`EQ Directory\`. Leave **Firebase Hosting** unchecked (we're using GitHub Pages). Click **Register app**.
3. You'll see a \`firebaseConfig = { apiKey: ..., authDomain: ..., ... }\` block. Keep this page open or copy the values.
4. Open \`firebase-config.js\` and replace each \`PASTE_...\` placeholder with the matching value. Keep the quotes:
   - \`PASTE_API_KEY_HERE\` → \`apiKey\`
   - \`PASTE_PROJECT_ID_HERE\` → \`projectId\` (appears in \`authDomain\` and \`storageBucket\` too)
   - \`PASTE_MESSAGING_SENDER_ID_HERE\` → \`messagingSenderId\`
   - \`PASTE_APP_ID_HERE\` → \`appId\`
5. Optional: set \`APP_SHARE_URL\` to the final link, e.g. \`"https://bmontgomery24.github.io/eq-directory/"\`. If you leave it empty, the Share panel uses whatever address the page is open at.

You can always find these values again under **Project settings** (gear) → **General** → **Your apps**.

### 3. Turn on email-link and Google sign-in
1. In the left menu go to **Build → Authentication** → **Get started**.
2. **Sign-in method** tab → **Add new provider** → **Email/Password**.
3. Turn on **Email/Password**, then turn on **Email link (passwordless sign-in)**. Click **Save**.
4. **Add new provider** → **Google**. Turn on **Enable**, pick a support email, and click **Save**.

### 4. Authorize the GitHub Pages domain
1. **Authentication → Settings → Authorized domains**.
2. Click **Add domain** and enter \`bmontgomery24.github.io\` (no \`https://\`, no path).
3. \`localhost\` is already there, which is useful for local testing.

### 5. Create the Firestore database
1. **Build → Firestore Database → Create database**.
2. Choose **Standard edition**. Pick a location close to Utah, e.g. \`nam5 (United States)\` or \`us-west2\`. **The location can't be changed later.**
3. If asked about rules, choose **production mode** (locked). You'll replace the rules next.

### 6. Publish the security rules
1. **Firestore Database → Rules** tab.
2. Delete what's there, paste the full contents of \`firestore.rules\`, and click **Publish**.

### 7. Create the admins document
1. **Firestore Database → Data** tab → **Start collection**.
2. Collection ID: \`config\` → Next.
3. Document ID: \`admins\`.
4. Add a field: Field \`emails\`, Type **array**. Add two **string** values, both lowercase:
   - \`0\`: Blake's email (the one he'll sign in with)
   - \`1\`: Tyler Newbold's email
5. Click **Save**.

The admin emails live only in this document, not in the app code. To add or remove an admin later, edit this document in the console.

### 8. Put it online with GitHub Pages
1. On GitHub (signed in as \`bmontgomery24\`), create a **new public repository** named \`eq-directory\`. Don't add a README.
2. Upload every file and folder from this directory to the repo root (\`index.html\`, \`app.js\`, \`firebase-config.js\` with the real values, \`styles.css\`, \`firestore.rules\`, \`manifest.webmanifest\`, \`icons/\`, \`.nojekyll\`, \`README.md\`). You can use **Add file → Upload files**.
3. Repo **Settings → Pages**. Under **Build and deployment**, set Source to **Deploy from a branch**, Branch **main**, folder **/ (root)**. Click **Save**.
4. After a minute or two the site is at **https://bmontgomery24.github.io/eq-directory/**.

The demo repo \`eq-directory-demo\` stays as it is.

---

## Test checklist (after setup)

- [ ] Open the link while signed out. You see the **Sign in** screen and no member data.
- [ ] Enter Blake's email → **Email me a sign-in link** → open the email **on the same device/browser** → you're signed in and the welcome walkthrough appears.
- [ ] Request a link on a computer, then open it on your phone. It asks you to **re-enter your email**, then signs you in.
- [ ] **Sign in with Google** works.
- [ ] The **Admin** tab appears for Blake and for Tyler, but not for a regular member.
- [ ] Admin → **Preload Members**: paste a small test list → **Check List** → **Add to Preloaded List**. The people show as **Pending** under All Members and don't appear in the directory.
- [ ] Sign in as one of the preloaded test emails. The walkthrough says **Finish your profile**, the name and phone are prefilled, and saving adds them to the directory.
- [ ] Sign in with an email that wasn't preloaded. You can still **Add Yourself**.
- [ ] A regular member can edit only their own profile. **My Profile → Remove my listing** works.
- [ ] Admin can **Edit** or **Remove** any member from Admin → All Members.
- [ ] Admin → **Share**: the link is correct and the QR code scans to open it.
- [ ] Search, industry filter, help chips, and the 4 stat cards all work.
- [ ] iPhone (Safari): Share → **Add to Home Screen** shows the EQ icon. Android (Chrome): ⋮ → **Add to Home screen**.
- [ ] Delete any test members from Admin → All Members before launch.

## Launch
1. Tyler sends the quorum list. Blake or Tyler preloads it in **Admin → Preload Members**.
2. Tyler emails the link, or shows the **QR code** from Admin → Share in class.
3. Everyone signs in, finishes or adds their profile, and can add it to their home screen.

## Notes and limits
- Email-link sign-in sends the email from Firebase's default template ("Sign in to project-…"). You can edit the sender name and text under **Authentication → Templates**.
- On iPhone, a link opened from the Mail app opens in Safari. If the person asked for the link inside a different browser or an in-app browser, the app asks them to re-enter their email. That's expected.
- Sign-in isn't limited to preloaded emails, by design. The admin list can remove anyone who shouldn't be there.
- The Firebase web config isn't secret. Access is controlled by sign-in plus \`firestore.rules\`.
- Preloaded people stay hidden from the directory until they finish their profile.

## Optional: test the rules locally
Needs Node.js and Java.
\`\`\`bash
npm i firebase-tools @firebase/rules-unit-testing firebase
npx firebase emulators:exec --only firestore --project demo-eq "node tests/rules.test.mjs"
\`\`\`

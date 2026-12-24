# Putting Dayline online

Everything runs on free plans: MongoDB Atlas for the database, Vercel for the app, and cron-job.org to call the reminder job every minute. It takes about 20 minutes.

Run `npm install` and `npm run setup:local` first, as described in the README.

## 1. Create the MongoDB Atlas database

This gives you a **connection string** that lets the app use your database. It looks like `mongodb+srv://todo-app:YOUR_PASSWORD@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`.

1. Open https://www.mongodb.com/cloud/atlas/register.
2. Sign up with Google, or with your email (then click the link in the confirmation email).
3. Atlas asks a few questions about you. Pick any answers and click **Finish**.
4. On the **Deploy your cluster** page, choose **M0 (Free)**.
   - **Provider**: AWS.
   - **Region**: the one closest to you.
   - **Name**: keep `Cluster0`.
   - Click **Create Deployment**.
5. A **Connect to Cluster0** window asks you to make a database user.
   - **Username**: `todo-app`
   - **Password**: click **Autogenerate Secure Password**, then **Copy**, and keep it in a note for a moment. It has only letters and numbers, so it needs no escaping in the connection string.
   - Click **Create Database User**.
6. Click **Choose a connection method**, then **Drivers**.
   - **Driver**: Node.js. **Version**: 6.7 or later.
   - Copy the connection string shown under step 3.
7. In your note, paste the string and replace `<db_password>` (including the `<` and `>`) with the password from step 5. Click **Done**.
8. Let the app reach the database from anywhere, because the online app has no fixed address:
   - In the left menu, under **Security**, click **Database & Network Access** (on older screens: **Network Access**).
   - Click **IP Access List**, then **Add IP Address**.
   - Click **Allow Access from Anywhere** (it fills in `0.0.0.0/0`), then **Confirm**.
   - Wait until the entry shows **Active**, about a minute.
9. Open `.env.local` in the project folder, replace everything after `MONGODB_URI=` with your connection string (no spaces, no quotes), and save.

The connection string contains your database password, so keep it private. Restart the app (`npm run dev`). On its first start with the new database, the app creates its collections and indexes, and the test account (ID `demo`, password `demo1234`).

## 2. Create a Vercel account

1. Open https://vercel.com/signup.
2. Choose **Hobby** (free), type your name, and click **Continue**.
3. Sign up with GitHub or with your email, and confirm.

You don't need to create a project in the browser. Step 4 creates it from the terminal.

## 3. Create the Telegram bot (optional)

Skip this if you only want phone notifications. You can add it later.

1. In Telegram, search for **@BotFather**. Pick the one with the blue check mark and tap **Start**.
2. Send `/newbot`.
3. When it asks for a name, send `Dayline`.
4. When it asks for a username, send something that ends in `bot` and isn't taken, like `yourname_todo_bot`.
5. BotFather replies with a token that looks like `123456789:AAH...`. Keep it private: anyone with it can control the bot.
6. After the first deploy in step 4, open `.env.deploy`, paste the token after `TELEGRAM_BOT_TOKEN=`, and save.

## 4. Deploy to Vercel

### First deploy

`vercel login` opens your browser. Click **Continue**, then come back to the terminal.

```bash
npx vercel login
npx vercel link --yes                       # creates the Vercel project
npx vercel deploy --prod                    # first deploy; prints the app's address
node scripts/prod-env.mjs init --app-url https://<app>.vercel.app
```

`prod-env.mjs init` writes `.env.deploy` with your Atlas connection string (from `.env.local`) and new secrets: the reminder job's secret, the signing key for notification buttons, the push notification (VAPID) keys, and the Telegram webhook secret. Git ignores that file.

### Settings and Telegram

```bash
node scripts/prod-env.mjs push              # copies the values into Vercel
npx vercel deploy --prod                    # redeploys with them
node scripts/setup-telegram.mjs             # only with a bot token
node scripts/setup-cron.mjs                 # prints the settings for step 5
```

## 5. Turn on the reminder job

Vercel's free plan can't run a job every minute, so a free service calls the app instead.

1. Open https://cron-job.org and click **Sign up**. Confirm your email.
2. Click **Create cronjob**.
3. **Title**: `Dayline reminders`. **URL**: the URL that `setup-cron.mjs` printed, ending in `/api/cron/reminders`.
4. **Execution schedule**: **Every 1 minute(s)**.
5. Open the **Advanced** tab:
   - **Request method**: **POST**.
   - Under **Headers**, click **Add**: key `Authorization`, value `Bearer ` followed by the secret that `setup-cron.mjs` printed (one space after `Bearer`).
6. Click **Create**. After a minute, the job's history shows **Successful** (HTTP 200).

## 6. Install it on your phone

**Android (Chrome)**

1. Open the app's address in Chrome.
2. Tap the menu (three dots), then **Add to Home screen** or **Install app**.
3. Open Dayline from the Home screen. Tap **Create an account** and pick an ID and a password, or sign in with `demo` / `demo1234` to look around.
4. Tap your initials (top right), then **Turn on** next to Phone notifications, then **Allow**.
5. Tap **Send a test reminder**. A notification should arrive within a few seconds.

**iPhone (Safari, iOS 16.4 or later)**

1. Open the app's address in Safari.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open Dayline from the Home Screen, not from Safari. iPhone only sends notifications to the installed app.
4. Create an account with an ID and a password.
5. Tap your initials, then **Turn on** next to Phone notifications, then **Allow**.
6. Tap **Send a test reminder**.

**Telegram (any phone)**

1. In the app, tap your initials, then **Connect** next to Telegram.
2. Telegram opens the bot. Tap **Start**. The bot replies "Connected."
3. Back in the app, Settings shows "Connected as @yourname".

## 7. Show up in Google search (optional)

The app already serves `robots.txt`, `sitemap.xml`, page titles, descriptions, and structured data. Google still has to find the site, and Search Console speeds that up.

1. Open https://search.google.com/search-console and sign in with your Google account.
2. Click **Add property**, choose **URL prefix**, type your app's address (for example `https://dayline-tasks.vercel.app`), and click **Continue**.
3. Under **HTML file**, download the file (it looks like `google1234abcd.html`). Put it in the project's `public` folder and deploy again.
4. Back in Search Console, click **Verify**.
5. In the left menu, click **Sitemaps**, type `sitemap.xml`, and click **Submit**.
6. Click **URL inspection**, paste your app's address, and click **Request indexing**.

It can take a few days before the site appears in results. For Bing, open https://www.bing.com/webmasters and choose **Import from Google Search Console**.

## Good to know

- **Seeing your data.** In Atlas, click **Browse Collections** on Cluster0. The app's data is in the `super_todo` database: `users`, `tasks`, `sessions`, and a few smaller collections. Passwords are stored only as scrypt hashes.
- **The test account** (`demo` / `demo1234`) is made when the app starts with `DEMO_ID` and `DEMO_PASSWORD` set in `.env.local`. The online app uses the same database, so it has the account too. To remove it, delete both lines from `.env.local`, then sign in as `demo` and delete the account in Settings.
- **Forgotten passwords.** IDs have no email attached, so there is no reset link.
- **iPhone notifications** show the reminder but not the Done and Snooze 1h buttons; tap it to open the task. The Telegram buttons work on every phone.
- **Free plan limits.** Atlas M0 gives 512 MB of storage. The reminder job runs 1,440 times a day, and each call is short.
- **Locally** the app sends reminders by itself every minute while it runs (`LOCAL_CRON=1` in `.env.local`), so cron-job.org is only for the online version.
- **Updating later.** After code changes, run `npx vercel deploy --prod` again, or connect the Vercel project to your Git repository to deploy on every push. The database needs no migrations: the app creates its indexes when it starts.

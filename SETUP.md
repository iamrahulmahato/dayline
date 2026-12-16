# Putting Super To-Do online

Everything runs on free plans: MongoDB Atlas (the database), Vercel (the app), and cron-job.org (the one-minute timer that sends reminders). You only do the parts that need your own accounts. Kiro runs every command.

Time needed from you: about 20 minutes.

## 1. Create the MongoDB Atlas database (you, 10 minutes)

This gives you the **connection string**: the "key" that lets the app use your database. It looks like `mongodb+srv://todo-app:PASSWORD@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`.

1. Open https://www.mongodb.com/cloud/atlas/register.
2. Sign up with Google, or with your email (then click the link in the confirmation email).
3. Atlas asks a few questions about you. Pick any answers and click **Finish**.
4. On the **Deploy your cluster** page, choose **M0 (Free)**.
   - **Provider**: AWS.
   - **Region**: the one closest to you (in India: **Mumbai (ap-south-1)**).
   - **Name**: keep `Cluster0`.
   - Click **Create Deployment**.
5. A **Connect to Cluster0** window opens and asks you to make a database user.
   - **Username**: `todo-app`
   - **Password**: click **Autogenerate Secure Password**, then **Copy**. Paste it into a note for a moment. (It has only letters and numbers, which keeps the next steps simple.)
   - Click **Create Database User**.
6. Click **Choose a connection method**, then **Drivers**.
   - **Driver**: Node.js. **Version**: 6.7 or later.
   - Under step 3 you see the connection string. Click the copy button next to it.
7. In your note, paste the string and replace `<db_password>` (including the `<` and `>`) with the password from step 5. Click **Done**.
8. Let the app reach the database from anywhere (the online app has no fixed address):
   - In the left menu, under **Security**, click **Database & Network Access** (on older screens: **Network Access**).
   - Click **IP Access List**, then **Add IP Address**.
   - Click **Allow Access from Anywhere** (it fills in `0.0.0.0/0`), then **Confirm**.
   - Wait until the entry shows **Active** (about a minute).

### Where to paste the connection string

1. In Kiro, open the file **`.env.local`** in the project's main folder (`to-do`).
2. Find the line that starts with `MONGODB_URI=`.
3. Replace everything after the `=` with your connection string. No spaces and no quotes. It should look like:
   `MONGODB_URI=mongodb+srv://todo-app:Ab12Cd34Ef56@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`
4. Save the file (**Ctrl+S**).
5. Tell Kiro "done". Don't paste the connection string into the chat: it contains your database password.

Kiro then restarts the app. On its first start with the new database, the app creates its collections and indexes, and the test account (ID `demo`, password `demo1234`).

## 2. Create the Vercel account (you, 2 minutes)

1. Open https://vercel.com/signup.
2. Choose **Hobby** (free), type your name, and click **Continue**.
3. Sign up with GitHub or with your email, and confirm.

You don't need to create a project. Kiro creates it from the terminal.

## 3. Create the Telegram bot (you, 3 minutes, optional)

Skip this if you only want phone notifications. You can add it later.

1. In Telegram, search for **@BotFather**. Pick the one with the blue check mark and tap **Start**.
2. Send `/newbot`.
3. When it asks for a name, send `Super To-Do`.
4. When it asks for a username, send something that ends in `bot` and isn't taken, like `yourname_todo_bot`.
5. BotFather replies with a token that looks like `123456789:AAH...`. Keep it private: anyone with it can control the bot.
6. After Kiro has run step 4a below, open `.env.deploy` in the project folder, find `TELEGRAM_BOT_TOKEN=`, paste the token after the `=`, and save. Don't paste the token into the chat.

## 4. What Kiro runs

### 4a. First deploy

`vercel login` opens your browser. Click **Continue**, then come back.

```powershell
npx vercel login
npx vercel link --yes                       # creates the Vercel project
npx vercel deploy --prod                    # first deploy; prints the app's address
node scripts/prod-env.mjs init --app-url https://<app>.vercel.app
```

`prod-env.mjs init` writes `.env.deploy` with your Atlas connection string (from `.env.local`) and freshly generated secrets: the reminder timer's secret, the signing key for notification buttons, the push notification (VAPID) keys, and the Telegram webhook secret. That file stays on this computer and is never committed.

### 4b. Settings and Telegram

```powershell
node scripts/prod-env.mjs push              # copies the values into Vercel
npx vercel deploy --prod                    # redeploys with them
node scripts/setup-telegram.mjs             # only with a bot token
node scripts/setup-cron.mjs                 # prints the values for step 5
```

## 5. Turn on the reminder timer (you, 4 minutes)

Vercel's free plan can't run a job every minute, so a free service calls the app instead.

1. Open https://cron-job.org and click **Sign up**. Confirm your email.
2. Click **Create cronjob**.
3. **Title**: `Super To-Do reminders`. **URL**: the address Kiro gives you, ending in `/api/cron/reminders`.
4. **Execution schedule**: **Every 1 minute(s)**.
5. Open the **Advanced** tab:
   - **Request method**: **POST**.
   - Under **Headers**, click **Add**: key `Authorization`, value `Bearer ` followed by the secret Kiro gives you (one space after `Bearer`).
6. Click **Create**. After a minute, the job's history shows **Successful** (HTTP 200).

## 6. Install it on your phone (you, 2 minutes)

**Android (Chrome)**

1. Open the app's address in Chrome.
2. Tap the menu (three dots), then **Add to Home screen** or **Install app**.
3. Open Super To-Do from the Home screen. Tap **Create an account**, pick an ID and a password (or sign in with `demo` / `demo1234` to look around).
4. Tap your initials (top right), then **Turn on** next to Phone notifications, then **Allow**.
5. Tap **Send a test reminder**. A notification should arrive within a few seconds.

**iPhone (Safari, iOS 16.4 or later)**

1. Open the app's address in Safari.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open Super To-Do from the Home Screen (not from Safari). iPhone only sends notifications to the installed app.
4. Create an account with an ID and a password.
5. Tap your initials, then **Turn on** next to Phone notifications, then **Allow**.
6. Tap **Send a test reminder**.

**Telegram (any phone)**

1. In the app, tap your initials, then **Connect** next to Telegram.
2. Telegram opens the bot. Tap **Start**. The bot replies "Connected."
3. Back in the app, Settings shows "Connected as @yourname".

## Good to know

- **Seeing your data.** In Atlas, click **Browse Collections** on Cluster0. The app's data is in the `super_todo` database: `users`, `tasks`, `sessions`, and a few smaller collections. Passwords are stored only as scrypt hashes.
- **The test account** (`demo` / `demo1234`) is made when the app starts with `DEMO_ID` and `DEMO_PASSWORD` set in `.env.local`. The online app uses the same database, so it has the account too. Before you share the app, remove both lines from `.env.local`, then sign in as `demo` and delete the account in Settings.
- **Forgotten passwords.** IDs have no email attached, so there is no reset link. Keep your password somewhere safe.
- **iPhone notifications** show the reminder but not the Done and Snooze 1h buttons; tap it to open the task. The Telegram buttons work on every phone.
- **Free plan limits.** Atlas M0 gives 512 MB, enough for hundreds of thousands of tasks. The timer calls the app 1,440 times a day; each call is short and stays well inside Vercel's free allowance.
- **On this computer** the app sends reminders by itself every minute while it runs (`LOCAL_CRON=1` in `.env.local`), so cron-job.org is only for the online version.
- **Updating later.** After code changes, Kiro runs `npx vercel deploy --prod`. The database needs no migrations: indexes are created when the app starts.

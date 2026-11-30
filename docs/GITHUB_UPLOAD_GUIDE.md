# Upload RideMate to GitHub

## What to upload

Use the `RideMate-github-ready.zip` file in the project folder, or upload the complete project folder itself. It contains source code, documentation, configuration, mobile app foundation, and the GitHub Actions quality-check workflow.

It deliberately does **not** include `node_modules`, build output, local databases, or `.env` secrets.

## Before uploading

1. Copy `.env.example` to `.env` only on your computer and fill in real production values later.
2. Never commit `.env`, API keys, database passwords, email credentials, signing certificates, or Play/App Store credentials.
3. Keep the generated ZIP as a source backup. It is not an Android or iPhone app build.

## Create the GitHub repository

1. Sign in to [GitHub](https://github.com) and choose **New repository**.
2. Name it `ridemate` and choose Private while the product is still in development.
3. Do not ask GitHub to add a README, `.gitignore`, or license; this project already includes them.
4. Create the repository.

## Upload with Git (recommended)

Open PowerShell in the RideMate project folder and run the following. Replace `<your-github-name>` with your GitHub username.

```powershell
git init
git add .
git commit -m "Prepare RideMate for pre-launch testing"
git branch -M main
git remote add origin https://github.com/<your-github-name>/ridemate.git
git push -u origin main
```

If Git asks who you are before the first commit, set your public author name and email:

```powershell
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## Upload with the website (no Git)

1. Extract `RideMate-github-ready.zip` to a new folder.
2. Open the new GitHub repository and choose **Add file** → **Upload files**.
3. Drag in the extracted files and folders, then choose **Commit changes**.
4. Confirm that `.env` is not present in the upload.

## Check the upload

After pushing, open the **Actions** tab. The `Quality` workflow should install dependencies, test the API, and lint/build the web app. A green check means the version on GitHub passed its automated checks.

## What comes next

Follow [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md) for the production database, HTTPS API, email provider, error monitoring, and store release work. Uploading to GitHub is a safe source-code backup and collaboration step; it does not make RideMate live.

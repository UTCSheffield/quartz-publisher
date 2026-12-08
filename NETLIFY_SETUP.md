# Netlify Setup Guide for Quartz Publisher

This guide walks through setting up Netlify to work with the quartz-publisher reusable workflow.

## Key Difference from Standard Netlify Setup

**Standard Netlify GitHub Integration:**
```
Your GitHub repo → Netlify clones → Netlify runs build → Netlify deploys
```

**Quartz Publisher Workflow:**
```
Your GitHub repo → GitHub Actions builds → GitHub Actions deploys to Netlify
(Netlify only receives the finished `public/` directory)
```

This means **Netlify acts as a hosting destination only**, not a build platform. This is better for Obsidian publishing because:
- ✅ Build tools (Node, npm, Quartz) don't need to live on Netlify
- ✅ Faster deployments (pre-built artifacts)
- ✅ Cleaner separation: content repo handles building, Netlify handles hosting
- ✅ Better cost efficiency

## Setup Steps

### Step 1: Create a Netlify Site

Since Netlify's UI has changed significantly, here's how to create a site for manual deployment:

**Option A: Upload an existing deployment (simplest)**
1. Go to [app.netlify.com](https://app.netlify.com)
2. Click **"Let's create your new project"**
3. Scroll to **"Bringing your own code?"** section
4. Click **"Upload your project files"**
5. Drag and drop the `public/` folder from your first local build (or just click to browse)
6. This creates a site immediately with your content

**Option B: Use Git import (if you want UI-only deployment later)**
1. Go to [app.netlify.com](https://app.netlify.com)
2. Click **"Let's create your new project"** → **"Import a Git repository"**
3. Connect your content repository
4. ⚠️ **Skip the build configuration** — tell Netlify not to build (since GitHub Actions builds it)
5. Configure deploy settings to use a `public/` directory

**Recommended: Use Option A first**
- Upload your first build manually to test
- Once verified, the GitHub Actions workflow will handle all future deployments

The site will be assigned a temporary Netlify domain (like `random-name-12345.netlify.app`). You can change this in Site settings later.

### Step 2: Get Your Netlify Auth Token

This allows GitHub Actions to deploy to your Netlify account.

1. Click your **profile icon** (top or bottom right) → **User settings**
2. Go to **Applications** → **Personal access tokens**
3. Click **"New access token"**
4. Give it a descriptive name: `github-quartz-publisher`
5. Click **"Generate token"**
6. **Copy the token immediately** (you won't be able to see it again)

⚠️ **Keep this token safe** — treat it like a password. Store it somewhere secure temporarily while we add it to GitHub.

### Step 3: Get Your Netlify Site ID

This tells GitHub Actions which Netlify site to deploy to.

1. Go to your Netlify site's dashboard
2. Click **Site settings** (top-left area)
3. Click **General** in the left sidebar
4. Scroll to **Site information**
5. Copy the **Site ID** (looks like `a1b2c3d4-e5f6-7g8h`)

You can also find this by looking at your Netlify site URL: some sites use this ID in their domain.

### Step 4: Add Secrets to Your Content Repository

Now add your credentials to GitHub so the workflow can access them. This is done per-repository, so different sites can have different tokens.

**In your content repository (the one with your Obsidian notes):**

1. Go to **Settings** tab
2. Click **Secrets and variables** → **Actions** (left sidebar)
3. Click **New repository secret**
4. Add the first secret:
   - **Name:** `NETLIFY_AUTH_TOKEN`
   - **Value:** (paste your auth token from Step 2)
   - Click **Add secret**
5. Click **New repository secret** again
6. Add the second secret:
   - **Name:** `NETLIFY_SITE_ID`
   - **Value:** (paste your site ID from Step 3)
   - Click **Add secret**

✅ You should now see both secrets listed (marked as "Updated recently")

### Step 5: Add the Workflow to Your Content Repository

In your content repository, create this file:

`.github/workflows/publish.yml`

```yaml
name: Publish site

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  publish:
    uses: UTCSheffield/quartz-publisher/.github/workflows/publish-quartz.yml@main
    with:
      quartz_ref: v4
    secrets:
      NETLIFY_AUTH_TOKEN: ${{ secrets.NETLIFY_AUTH_TOKEN }}
      NETLIFY_SITE_ID: ${{ secrets.NETLIFY_SITE_ID }}
```

Commit and push this file to `main`.

### Step 6: Test the Workflow

1. Go to the **Actions** tab in your repository
2. You should see a workflow run starting automatically (triggered by the push)
3. Wait for it to complete (typically 2-3 minutes)
4. Check the logs to verify it succeeded
5. Visit your Netlify site URL to see your published site!

## Troubleshooting

**❌ Workflow fails with "Unauthorized"**
- Double-check your `NETLIFY_AUTH_TOKEN` is correct
- Make sure the secret names match exactly (case-sensitive)
- Regenerate the token if needed

**❌ Site is empty or shows 404s**
- Verify `NETLIFY_SITE_ID` is correct
- Check that the Quartz build succeeded (look at earlier workflow steps)
- Make sure you have `.md` files in your repository's root or subdirectories

**❌ Pages work but styling looks broken**
- This is usually a baseUrl mismatch in `quartz.config.ts`
- If your site is at a custom domain, update the `baseUrl` in your Quartz config
- Rebuild and redeploy

**❌ URLs are broken (e.g., `/Research/Article` returns 404)**
- This should work automatically on Netlify
- Try visiting `/Research/Article.html` directly
- If that works, check your Netlify redirect settings (should be automatic)

## Multiple Sites

You can use the same reusable workflow for multiple content repositories:

1. Create a new Netlify site for each repository
2. Get the auth token (once per GitHub account) and site ID (once per site)
3. Add secrets to each content repository's Settings
4. Add the workflow file to each content repository

Each repository will deploy to its own Netlify site independently.

## Next Steps

- Customize your site: Edit `quartz.config.ts` in your content repository
- Add a custom domain: Netlify lets you configure custom domains in Site settings
- Set up automatic deployments: The workflow runs on every push to `main`
- Monitor deployments: Check the GitHub Actions tab to see build history

---

For more details on the workflow itself, see the [main README](README.md).

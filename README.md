# Quartz Publisher

Reusable GitHub Actions for publishing independent Obsidian content repositories as Quartz websites on Netlify. Content and site-specific configuration stay in each content repository; this repository contains publishing infrastructure only and checks out Quartz as an external dependency.

## How it works

```
Obsidian repository (your notes)
         ↓
GitHub Actions builds Quartz site
         ↓
Deploy pre-built site to Netlify
```

## Publish a content repository

### Quick start

In your Obsidian/content repository, create `.github/workflows/publish.yml`:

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
      quartz_ref: v5
    secrets:
      NETLIFY_AUTH_TOKEN: ${{ secrets.NETLIFY_AUTH_TOKEN }}
      NETLIFY_SITE_ID: ${{ secrets.NETLIFY_SITE_ID }}
```

Then follow the **Netlify Setup** section below.

## Netlify Setup

### Why this approach?

This workflow deploys **pre-built static output to Netlify** — Netlify doesn't perform the build itself. This is different from Netlify's standard GitHub integration:

| Approach | Build location | Benefits |
|----------|-----------------|----------|
| **Standard Netlify** | Netlify builds from GitHub | Simple, but slow for Quartz |
| **Quartz Publisher** | GitHub Actions builds | Faster, cheaper, cleaner separation of concerns |

### Step 1: Create a Netlify Site

1. Go to [app.netlify.com](https://app.netlify.com)
2. Click **"Let's create your new project"**
3. Scroll to **"Bringing your own code?"**
4. Click **"Upload your project files"**
5. Upload the `public/` folder from a local test build (or skip for now)

The site gets a temporary domain like `random-name-12345.netlify.app` — you can change this later.

### Step 2: Get Your Netlify Credentials

**Auth Token:**
1. Click your **profile icon** (top right) → **User settings**
2. Go to **Applications** → **Personal access tokens**
3. Click **"New access token"**
4. Name it `github-quartz-publisher`
5. **Copy the token** (you won't see it again)
6. For expiration: recommend **no expiration** for CI tokens, or **90 days** if you prefer regular rotation

**Site ID:**
1. Go to your Netlify site's dashboard
2. Click **Site settings** → **General**
3. Find **Site information** → **Site ID**
4. Copy it (looks like `a1b2c3d4-e5f6-7g8h`)

### Step 3: Add GitHub Secrets

In your content repository:

1. Go to **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**
3. Add `NETLIFY_AUTH_TOKEN` with your token
4. Add `NETLIFY_SITE_ID` with your site ID

### Step 4: Test the Workflow

1. Push the workflow file to `main`
2. Go to **Actions** tab → **Publish site**
3. Click **Run workflow** (or wait for automatic trigger on next push)
4. Check the logs and visit your Netlify site

## Site configuration and Quartz upgrades

Keep Obsidian Markdown, attachments, and site-specific files in your content repository. The workflow copies these optional configuration files before building:

- `quartz.config.ts` — Quartz configuration
- `quartz.layout.ts` — Custom layout
- `styles/custom.scss` — Custom styles

Quartz configuration APIs can change between releases. Test an upgrade by setting `quartz_ref` to a new Quartz tag in a test repository before changing production. Pinning a specific tag makes builds reproducible; `v5` is a convenient major-version reference.

## Reusable workflow inputs

`.github/workflows/publish-quartz.yml` accepts these inputs:

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `quartz_ref` | No | `v5` | Quartz tag, branch, or commit to build |
| `node_version` | No | `22` | Node.js version for the build |

Requires secrets: `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`

## Optional content generation

The workflow publishes generated files committed to the content repository. For now, commit generated Quarto or Reveal.js output before publishing. If generation during CI is needed later, add an optional shared build stage here rather than duplicating jobs across content repositories.

## Troubleshooting

**❌ "workflow was not found" error**
- Make sure you're using the exact path: `UTCSheffield/quartz-publisher/.github/workflows/publish-quartz.yml@main`
- Wait a few minutes after pushing for GitHub to cache the workflow
- Try running manually: **Actions** → **Publish site** → **Run workflow**

**❌ "Unauthorized" or deployment fails**
- Verify both secrets are set: `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`
- Secret names are case-sensitive
- Check the token hasn't expired
- Regenerate the token if needed

**❌ Site is empty or shows 404s**
- Verify `NETLIFY_SITE_ID` is correct
- Check workflow logs — did the Quartz build succeed?
- Ensure you have `.md` files in your repository

**❌ Pages work but styling looks broken**
- Check your `quartz.config.ts` — update `baseUrl` if using a custom domain

**❌ URLs are broken (e.g., `/Research/Article` returns 404)**
- This should work automatically on Netlify (clean URL rewriting)
- Try visiting `/Research/Article.html` directly to test

## Multiple Sites

Use the same workflow for multiple content repositories:

1. Create a new Netlify site for each repository
2. Get one auth token (reuse per GitHub account) and one site ID per site
3. Add secrets to each content repository
4. Add the workflow file to each repository

Each repository deploys to its own Netlify site independently.

## Next Steps

- Customize your site: Edit `quartz.config.ts`
- Add a custom domain in Netlify Site settings
- Monitor deployments in GitHub Actions
- Check [Quartz documentation](https://quartz.jzhao.xyz) for more configuration options


# Quartz Publisher

Reusable GitHub Actions for publishing independent Obsidian content repositories as Quartz websites on Netlify. Content and site-specific configuration stay in each content repository; this repository contains publishing infrastructure only and checks out Quartz as an external dependency.

## Publish a content repository

In the content repository, add the following workflow at `.github/workflows/publish.yml`:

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

## Setting up Netlify deployment

This workflow deploys pre-built static site output to Netlify, so **Netlify does not perform the build**. This is different from Netlify's standard GitHub integration where Netlify clones your repo and runs the build itself.

### 1. Create a Netlify site (if you don't have one)

1. Go to [netlify.com](https://app.netlify.com) and sign in
2. Click **"Add new site"** → **"Deploy manually"** (not GitHub/Git integration)
3. Leave it empty for now; you'll deploy via the workflow

### 2. Get your Netlify credentials

**Auth Token:**
1. Click your profile icon (top right) → **User settings**
2. Go to **Applications** → **Personal access tokens**
3. Click **New access token**, give it a name (e.g., "quartz-publisher")
4. Copy the token (you'll only see it once)

**Site ID:**
1. In your Netlify site dashboard, go to **Site settings**
2. Click **General** → scroll to **Site information**
3. Copy the **Site ID** (a hex string like `a1b2c3d4-e5f6-7g8h`)

### 3. Add secrets to your content repository

In your Obsidian/content repository on GitHub:

1. Go to **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**
3. Add:
   - **Name:** `NETLIFY_AUTH_TOKEN`, **Value:** (paste your auth token)
   - **Name:** `NETLIFY_SITE_ID`, **Value:** (paste your site ID)

### 4. Test the workflow

1. Push the workflow file to your content repository
2. Go to **Actions** tab and check the run
3. The workflow will build Quartz and deploy to Netlify
4. Visit your Netlify site to verify the deployment

**Note:** If you already created a Netlify site with GitHub integration, you can use that same site ID. The workflow uses the Netlify CLI to deploy the pre-built `public/` directory directly, bypassing Netlify's build process.

The workflow checks out the calling content repository and the requested Quartz release, installs Quartz's locked dependencies, copies the repository contents into Quartz's `content/` directory, builds the site, and deploys the `public/` directory to Netlify production. `.git` is excluded from the copied content. The Netlify CLI is pinned in the reusable workflow.

## Site configuration and Quartz upgrades

Keep Obsidian Markdown, attachments, and site-specific files in the content repository. The workflow also copies these optional configuration files from its root into the Quartz project before building:

- `quartz.config.ts`
- `quartz.layout.ts`
- `styles/custom.scss`

Quartz configuration APIs can change between releases. Test an upgrade by setting `quartz_ref` to the new Quartz tag in a test content repository before changing production callers. Pinning a specific Quartz tag in callers makes builds reproducible; `v4` is a convenient major-version reference when automatic minor and patch updates are preferred.

## Optional content generation

The workflow publishes generated files that are present in the content repository. For now, commit generated Quarto or Reveal.js output before publishing. If generation during CI is needed later, add an optional shared build stage and artifact handoff here rather than duplicating Quartz and Netlify deployment jobs in each content repository.

## Reusable workflow inputs

`.github/workflows/publish-quartz.yml` is called with `workflow_call`:

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `quartz_ref` | No | `v4` | Quartz tag, branch, or commit to build. |
| `node_version` | No | `22` | Node.js version used for the Quartz build. |

It requires the `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` secrets. The workflow only grants `contents: read`; the Netlify credentials are used only for deployment.


### quartz-publisher
Repo for publishing Obisidian Notebooks to a quartz based netlify hosted site.


Purpose:
```
    Obsidian repository
            ↓
    Quartz build
            ↓
    Netlify deployment
```

The publisher contains no teaching content.

The publisher does not contain a fork of Quartz.

The publisher provides reusable workflows and build tooling that can be consumed by multiple content repositories.

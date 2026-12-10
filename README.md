# Quartz Publisher

Reusable GitHub Actions for publishing independent Obsidian content repositories as Quartz websites on Netlify (or [other](DEPLOYMENT_PROVIDERS.md)). Content and site-specific configuration stay in each content repository; this repository contains publishing infrastructure only and checks out Quartz as an external dependency.

## How it works

```
Obsidian repository (your notes)
         ↓
GitHub Actions builds Quartz site
         ↓
Deploy pre-built site to Netlify
```

## Publish a content repository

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
5. Upload the `public/` folder from a local test build (or any single file for now)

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

### Step 4: The Workflow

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

1. Commit / push the workflow file to `main`

### Step 4: Test the Workflow

1. Go to **Actions** tab → **Publish site**
2. Click **Run workflow** (or wait for automatic trigger on next push)
3. Check the logs and visit your Netlify site (be aware that if you don't have an index.md in your root directory it might look broken

## Site configuration and Quartz upgrades

Quartz is highly customizable. Keep your Obsidian Markdown and attachments in your content repository. The workflow optionally copies these configuration files from your repository root into Quartz before building:

- `quartz.config.yaml` — General site settings (title, theme, analytics, plugins)
- `quartz.layout.yaml` — Page layout and UI components (sidebar, footer, search, etc.)
- `styles/custom.scss` — Custom CSS styles

### How it works

1. The workflow checks if these files exist in your content repository
2. If they do, it copies them into the Quartz project before building
3. If they don't, Quartz uses its own defaults
4. This lets you customize Quartz without forking it

### Minimal recommended config

Create `quartz.config.yaml` in your content repository with just the settings you want to change:

```yaml
extends: default  # Inherit all Quartz defaults, only override below

configuration:
  pageTitle: "My Obsidian Site"  # Change this to your site title

plugins:
  - source: github:jace/quartz5-plugin-readme-as-index # Makes your README the index if you don't have an index.md
    enabled: true
    order: 1
```

**Why this works:** 
- Quartz has a large default config (`quartz.config.default.yaml`) with all features enabled
- `extends: default` tells Quartz to use all those defaults
- Your file only needs to list what you're **changing**
- This way you won't accidentally break anything by omitting a required plugin
- When Quartz updates and adds new plugins, you get them automatically

### Common customizations



**Add a custom domain:**
```yaml
configuration:
  baseUrl: "my-domain.com"  # No https:// or trailing slash
```

**Disable analytics:**
```yaml
configuration:
  analytics: null
```

**Change theme colors:**
```yaml
configuration:
  theme:
    colors:
      lightMode:
        secondary: "#FF0000"  # Change link color to red
```

**Ignore more folders from Obsidian:**
```yaml
configuration:
  ignorePatterns:
    - "private"
    - "templates"
    - ".obsidian"
    - ".trash"
```

**Disable a default plugin:**
```yaml
plugins:
  - source: "@quartz-community/plugins/analytics"
    enabled: false
```

For full configuration options, see [Quartz Configuration Docs](https://quartz.jzhao.xyz/configuration).

### Advanced: Custom layout and styles

If you need to modify the page layout or add custom CSS:

1. Copy the default `quartz.layout.yaml` from [Quartz repo](https://github.com/jackyzha0/quartz/raw/v5/quartz.layout.yaml)
2. Add it to your content repository root
3. Modify the components as needed
4. The workflow will use your version automatically

Similarly for custom styles, create `styles/custom.scss` with your CSS.

### Quartz upgrades

Quartz configuration APIs can change between releases. Test an upgrade by setting `quartz_ref` to a new Quartz tag in a test repository before changing production. Pinning a specific tag makes builds reproducible; `v5` is a convenient major-version reference.

Your local `quartz.config.yaml` only needs to specify your changes — Quartz always merges with its defaults, so you automatically get new features and fixes from upgrades.

## Reusable workflow inputs

`.github/workflows/publish-quartz.yml` accepts these inputs:

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `quartz_ref` | No | `v5` | Quartz tag, branch, or commit to build |
| `node_version` | No | `22` | Node.js version for the build |

Requires secrets: `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`

For GitHub Pages, use the separate `publish-github-pages.yml` workflow and grant the caller `pages: write` and `id-token: write`; see [GitHub Pages setup](DEPLOYMENT_PROVIDERS.md#github-pages).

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


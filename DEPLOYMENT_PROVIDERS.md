# Additional Deployment Providers

The reusable workflow supports multiple hosting providers. This guide covers Vercel, Cloudflare Pages, GitHub Pages, and SSH/SFTP deployments. For Netlify setup, see [README.md](README.md).

## Vercel

### Step 1: Create a Vercel Project

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click **"Add New"** → **"Project"**
3. Select **"Other"** (since we're deploying pre-built static files)
4. Name your project
5. Click **"Deploy"** (the actual deployment happens via GitHub Actions)

### Step 2: Get Your Vercel Credentials

1. Go to **Settings** → **Tokens**
2. Click **"Create"**
3. Name it `github-quartz-publisher`
4. Copy the token

**Find your IDs:**
1. In your project settings, the URL shows your org ID: `vercel.com/<org-id>/project-name`
2. Find Project ID in **Settings** → **General** → **Project ID**

### Step 3: Add GitHub Secrets

In your content repository:

1. Go to **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**
3. Add `VERCEL_TOKEN` with your token
4. Add `VERCEL_ORG_ID` with your org ID
5. Add `VERCEL_PROJECT_ID` with your project ID

### Step 4: The Workflow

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
      VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
      VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
      VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}
```

---

## Cloudflare Pages

### Step 1: Create a Cloudflare Pages Project

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com)
2. Select your account → **Workers & Pages** → **Pages**
3. Click **"Create a project"**
4. Select **"Direct upload"** (since we're deploying pre-built static files)
5. Name your project (this is your `CLOUDFLARE_PROJECT_NAME`)
6. Upload any file to initialize (or leave blank)

### Step 2: Get Your Cloudflare Credentials

**API Token:**
1. Go to **My Profile** → **API Tokens**
2. Click **"Create Token"**
3. Use template **"Edit Cloudflare Workers"** (or create custom with `Account.Workers Routes` and `Pages:Edit`)
4. Copy the token

**Account ID:**
1. On the [Cloudflare dashboard](https://dash.cloudflare.com), look for **"Account ID"** (bottom left sidebar)
2. Copy it

### Step 3: Add GitHub Secrets

In your content repository:

1. Go to **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**
3. Add `CLOUDFLARE_API_TOKEN` with your API token
4. Add `CLOUDFLARE_ACCOUNT_ID` with your account ID
5. Add `CLOUDFLARE_PROJECT_NAME` with your project name

### Step 4: The Workflow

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
      CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
      CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
      CLOUDFLARE_PROJECT_NAME: ${{ secrets.CLOUDFLARE_PROJECT_NAME }}
```

---

## GitHub Pages

Deploy your site directly to GitHub Pages using GitHub's native infrastructure.

### Prerequisites

- Your content repository must be **public** (GitHub Pages requirement)
- Or private with GitHub Pro/Enterprise

### Step 1: Enable GitHub Pages

1. Go to your content repository **Settings**
2. Navigate to **Pages** (left sidebar)
3. Under **Build and deployment**:
   - Source: Select **"GitHub Actions"**

### Step 2: The Workflow

The GitHub Pages workflow uses GitHub's built-in `GITHUB_TOKEN`; no placeholder secret is needed.

```yaml
name: Publish site

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  publish:
    uses: UTCSheffield/quartz-publisher/.github/workflows/publish-github-pages.yml@main
    with:
      quartz_ref: v5
```

**Important:** The calling workflow must grant `pages: write` and `id-token: write`. The reusable workflow deploys to the `github-pages` environment, so any protection rules for that environment apply.

If you previously passed `GITHUB_PAGES_ENABLED` to `publish-quartz.yml`, remove it and switch to the workflow above. The old workflow reports an error if that secret is still passed.

### Step 3: Configure Your Domain (Optional)

After the first successful deployment:

1. Go to **Settings** → **Pages**
2. Under **Custom domain**, enter your domain
3. Add the DNS records GitHub shows
4. Wait for DNS verification (can take a few minutes)

Your site is accessible at:
- Default: `https://username.github.io/repo-name/`
- Custom domain: Your configured domain

---

## SSH / SFTP Deployment

Deploy to any server via SSH using `rsync`. This works with traditional hosting, VPS, or any server with SSH access.

### Prerequisites

- SSH access to your hosting server
- An SSH key pair (public key on server, private key in GitHub secrets)

### Step 1: Create or Add an SSH Key

**If you don't have a key pair:**

```bash
ssh-keygen -t ed25519 -f ~/.ssh/deploy_key -N ""
```

This creates:
- `~/.ssh/deploy_key` (private key — keep secret)
- `~/.ssh/deploy_key.pub` (public key — goes on the server)

**Add the public key to your server:**

```bash
# On your server:
mkdir -p ~/.ssh
# Then paste the contents of deploy_key.pub into ~/.ssh/authorized_keys
cat >> ~/.ssh/authorized_keys < deploy_key.pub
chmod 600 ~/.ssh/authorized_keys
```

Or use `ssh-copy-id`:
```bash
ssh-copy-id -i ~/.ssh/deploy_key.pub user@your-server.com
```

### Step 2: Add GitHub Secrets

In your content repository:

1. Go to **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**
3. Add `SSH_PRIVATE_KEY` with the contents of your private key (use `cat ~/.ssh/deploy_key` and copy everything including `-----BEGIN` and `-----END` lines)
4. Add `SSH_DEPLOY_HOST` with your server hostname/IP
5. Add `SSH_DEPLOY_USER` with the SSH username
6. Add `SSH_DEPLOY_PATH` with the destination path (e.g., `/var/www/mysite/`)

### Step 3: The Workflow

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
      SSH_PRIVATE_KEY: ${{ secrets.SSH_PRIVATE_KEY }}
      SSH_DEPLOY_HOST: ${{ secrets.SSH_DEPLOY_HOST }}
      SSH_DEPLOY_USER: ${{ secrets.SSH_DEPLOY_USER }}
      SSH_DEPLOY_PATH: ${{ secrets.SSH_DEPLOY_PATH }}
```

### Step 4: Test the Connection (Optional)

Before committing, test SSH access:

```bash
ssh -i ~/.ssh/deploy_key user@your-server.com "ls /var/www/mysite/"
```

If this works, the GitHub Actions deployment should work too.

---

## Using Multiple Providers

You can deploy to multiple non-GitHub providers simultaneously. Add the secrets for each provider you want to use:

```yaml
secrets:
  NETLIFY_AUTH_TOKEN: ${{ secrets.NETLIFY_AUTH_TOKEN }}
  NETLIFY_SITE_ID: ${{ secrets.NETLIFY_SITE_ID }}
  VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
  VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
  VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}
```

The workflow will deploy to all non-GitHub providers with secrets configured and skip those without. To deploy to GitHub Pages as well, add a separate job calling `publish-github-pages.yml` with the permissions shown above. The two jobs build independently.

---

## Troubleshooting

**Provider-specific issues:**

| Provider | Issue | Solution |
|----------|-------|----------|
| **Vercel** | "Invalid token" | Regenerate token in Vercel settings; ensure it has the right scopes |
| **Cloudflare** | "401 Unauthorized" | Check API token is correct; ensure it has `Pages:Edit` permission |
| **GitHub Pages** | "Permission denied" | Ensure your workflow has `pages: write` and `id-token: write` permissions |
| **SSH** | "Permission denied (publickey)" | Verify public key is in `~/.ssh/authorized_keys`; check file permissions (600) |
| **SSH** | "rsync: command not found" | Rsync should be pre-installed on GitHub's runner; contact support if missing |

**General debugging:**
- Check the GitHub Actions logs for the deployment step
- Verify all secrets are set correctly (names are case-sensitive)
- Test credentials locally before committing (if possible)

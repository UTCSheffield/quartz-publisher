import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs"
import path from "node:path"

const [command, contentArgument, outputArgument] = process.argv.slice(2)

function directorySetting(value, name, contentRoot) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Slides Extended setting ${name} must be a non-empty vault-relative directory`)
  }
  // Slides Extended resolves a leading slash relative to the vault too.
  const raw = value.trim().replaceAll("\\", "/").replace(/^\/+/, "")
  const segments = raw.split("/")
  if (segments.includes("..") || /[\r\n*?[\]]/.test(raw) || /^[a-zA-Z]:/.test(raw)) {
    throw new Error(`Invalid Slides Extended ${name}: ${value}`)
  }
  const relative = path.posix.normalize(raw).replace(/\/$/, "")
  if (relative === "." || relative === "") {
    throw new Error(`Slides Extended ${name} must not be the vault root`)
  }
  const absolute = path.join(contentRoot, relative)
  if (!existsSync(absolute) || !lstatSync(absolute).isDirectory()) {
    throw new Error(`Slides Extended ${name} directory does not exist: ${relative}`)
  }
  const resolved = realpathSync(absolute)
  if (!resolved.startsWith(`${contentRoot}${path.sep}`)) {
    throw new Error(`Slides Extended ${name} must be inside the content repository`)
  }
  return { relative, absolute }
}

function loadSettings(contentArgument) {
  if (!contentArgument) throw new Error("Missing content repository path")
  const root = realpathSync(contentArgument)
  const settingsPath = path.join(root, ".obsidian/plugins/slides-extended/data.json")
  if (!existsSync(settingsPath)) return null
  const settings = JSON.parse(readFileSync(settingsPath, "utf8"))
  if (typeof settings.exportDirectory !== "string" || !settings.exportDirectory.trim()) return null
  const exportPath = settings.exportDirectory.trim().replaceAll("\\", "/").replace(/^\/+/, "")
  if (exportPath.split("/").includes("..") || /^[a-zA-Z]:/.test(exportPath)) {
    console.error("Presentations: export directory is outside the content repository; skipping")
    return null
  }
  if (!existsSync(path.join(root, exportPath))) return null
  const exports = directorySetting(settings.exportDirectory, "exportDirectory", root)
  const assets = directorySetting(settings.assetsDirectory, "assetsDirectory", root)
  if (
    exports.relative === assets.relative ||
    exports.relative.startsWith(`${assets.relative}/`) ||
    assets.relative.startsWith(`${exports.relative}/`)
  ) {
    throw new Error("Slides Extended export and assets directories must not overlap")
  }
  return { exports, assets }
}

function checkTree(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name)
    if (entry.isSymbolicLink()) throw new Error(`Symbolic links are not supported in presentation files: ${entryPath}`)
    if (entry.isDirectory()) checkTree(entryPath)
    else if (!entry.isFile()) throw new Error(`Unsupported presentation file: ${entryPath}`)
  }
}

function escapeHtml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")
}

function rewriteAssetReferences(file, from, to) {
  if (from === to) return
  const content = readFileSync(file, "utf8")
  writeFileSync(file, content.replaceAll(from, to))
}

function rewriteAssetTree(directory, from, to) {
  if (from === to) return
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name)
    if (entry.isDirectory()) rewriteAssetTree(entryPath, from, to)
    else if (/\.(css|js|html)$/i.test(entry.name)) rewriteAssetReferences(entryPath, from, to)
  }
}

function publish(settings, outputArgument) {
  if (!outputArgument) throw new Error("Missing Quartz output directory")
  const output = realpathSync(outputArgument)
  const destination = path.join(output, "presentations")
  if (existsSync(destination) || existsSync(path.join(output, "presentations.html"))) {
    throw new Error("Quartz output already contains a presentations page or directory")
  }
  checkTree(settings.exports.absolute)
  checkTree(settings.assets.absolute)
  const decks = readdirSync(settings.exports.absolute, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(settings.exports.absolute, entry.name, "index.html")))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, "en"))
  if (decks.length === 0) throw new Error(`No exported presentations found in ${settings.exports.relative}`)

  // Netlify CLI skips dot-prefixed directories, including custom asset folders.
  const assetOutput = settings.assets.relative.split("/").map((part) => part.startsWith(".") ? `_${part.slice(1)}` : part).join("/")
  mkdirSync(destination)
  for (const deck of decks) {
    const deckOutput = path.join(destination, deck)
    cpSync(path.join(settings.exports.absolute, deck), deckOutput, { recursive: true })
    const assetDestination = path.join(deckOutput, assetOutput)
    if (assetOutput !== settings.assets.relative && existsSync(assetDestination)) {
      throw new Error(`Presentation asset destination already exists: ${assetDestination}`)
    }
    cpSync(settings.assets.absolute, assetDestination, { recursive: true })
    rewriteAssetReferences(path.join(deckOutput, "index.html"), settings.assets.relative, assetOutput)
    rewriteAssetTree(assetDestination, settings.assets.relative, assetOutput)
  }

  const items = decks.map((deck) => {
    const title = deck.replaceAll(/[-_]+/g, " ")
    return `    <li><a href="./${encodeURIComponent(deck)}/">${escapeHtml(title)}</a></li>`
  }).join("\n")
  writeFileSync(path.join(destination, "index.html"), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Presentations</title>
</head>
<body>
  <h1>Presentations</h1>
  <ul>
${items}
  </ul>
</body>
</html>
`)
  console.log(`Published ${decks.length} presentations to /presentations/`)
}

// Quartz's SPA router would swap an exported deck into a Quartz page without running its scripts.
function patchRouter(quartzArgument) {
  if (!quartzArgument) throw new Error("Missing Quartz directory")
  const file = path.join(quartzArgument, "quartz/components/scripts/spa.inline.ts")
  const original = readFileSync(file, "utf8")
  const needle = "if (window.location.origin === url.origin) {"
  if (!original.includes(needle)) throw new Error("Could not find the Quartz router link check to patch")
  writeFileSync(file, original.replace(needle, `if (window.location.origin === url.origin && !url.pathname.startsWith("/presentations/")) {`))
}

try {
  if (command === "patch-router") {
    patchRouter(contentArgument)
    process.exit()
  }
  const settings = loadSettings(contentArgument)
  if (command === "prepare") {
    if (!outputArgument) throw new Error("Missing rsync exclude file path")
    writeFileSync(outputArgument, settings ? `/${settings.exports.relative}/\n/${settings.assets.relative}/\n` : "")
    console.log(settings ? "true" : "false")
  } else if (command === "publish") {
    if (!settings) throw new Error("Slides Extended export directory is not available")
    publish(settings, outputArgument)
  } else {
    throw new Error(`Unknown command: ${command}`)
  }
} catch (error) {
  console.error(`Presentations: ${error.message}`)
  process.exitCode = 1
}

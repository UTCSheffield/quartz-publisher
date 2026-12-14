import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { afterEach, test } from "node:test"

const script = fileURLToPath(new URL("./presentations.mjs", import.meta.url))
const temporaryDirectories = []

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) rmSync(directory, { recursive: true, force: true })
})

function fixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), "quartz-presentations-"))
  temporaryDirectories.push(root)
  const content = path.join(root, "content")
  const output = path.join(root, "public")
  mkdirSync(path.join(content, ".obsidian/plugins/slides-extended"), { recursive: true })
  mkdirSync(path.join(content, ".slides-export", "First & second"), { recursive: true })
  mkdirSync(path.join(content, ".slides-assets/css"), { recursive: true })
  mkdirSync(path.join(content, ".slides-assets/fonts"), { recursive: true })
  mkdirSync(output)
  writeFileSync(path.join(content, ".obsidian/plugins/slides-extended/data.json"), JSON.stringify({
    exportDirectory: ".slides-export",
    assetsDirectory: ".slides-assets",
  }))
  writeFileSync(path.join(content, ".slides-export", "First & second", "index.html"), '<link rel="stylesheet" href=".slides-assets/css/theme.css">')
  writeFileSync(path.join(content, ".slides-assets/css/theme.css"), '@font-face { src: url("../fonts/example.woff2"); }')
  writeFileSync(path.join(content, ".slides-assets/fonts/example.woff2"), "font")
  writeFileSync(path.join(content, "note.md"), "# Note")
  return { root, content, output }
}

function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" })
}

test("publishes exported decks and restores nested assets at their referenced paths", () => {
  const { root, content, output } = fixture()
  const excludes = path.join(root, "excludes")
  const result = run("prepare", content, excludes)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trim(), "true")
  const copied = path.join(root, "quartz-content")
  mkdirSync(copied)
  execFileSync("rsync", ["-a", `--exclude-from=${excludes}`, `${content}/`, `${copied}/`])
  assert.ok(existsSync(path.join(copied, "note.md")))
  assert.ok(!existsSync(path.join(copied, ".slides-export")))
  assert.ok(!existsSync(path.join(copied, ".slides-assets")))

  const published = run("publish", content, output)
  assert.equal(published.status, 0, published.stderr)
  const deck = path.join(output, "presentations", "First & second")
  assert.match(readFileSync(path.join(deck, "index.html"), "utf8"), /href="_slides-assets\/css\/theme\.css"/)
  assert.equal(readFileSync(path.join(deck, "_slides-assets/fonts/example.woff2"), "utf8"), "font")
  assert.match(readFileSync(path.join(deck, "_slides-assets/css/theme.css"), "utf8"), /\.\.\/fonts\/example\.woff2/)
  assert.match(readFileSync(path.join(output, "presentations/index.html"), "utf8"), /href="\.\/First%20%26%20second\/">First &amp; second<\/a>/)
})

test("fails rather than overwrite a Quartz presentations page", () => {
  const { content, output } = fixture()
  writeFileSync(path.join(output, "presentations.html"), "existing")
  const result = run("publish", content, output)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /already contains/)
  assert.equal(readFileSync(path.join(output, "presentations.html"), "utf8"), "existing")
})

test("leaves ordinary repositories unchanged when plugin settings are absent", () => {
  const { root } = fixture()
  const content = path.join(root, "ordinary-content")
  const excludes = path.join(root, "excludes")
  mkdirSync(content)
  const result = run("prepare", content, excludes)
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trim(), "false")
  assert.equal(readFileSync(excludes, "utf8"), "")
})

test("skips absent or out-of-repository exports and rejects invalid assets", () => {
  const { root, content } = fixture()
  const config = path.join(content, ".obsidian/plugins/slides-extended/data.json")
  writeFileSync(config, JSON.stringify({ exportDirectory: "../outside", assetsDirectory: ".slides-assets" }))
  let result = run("prepare", content, path.join(root, "excludes"))
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trim(), "false")
  assert.match(result.stderr, /outside the content repository/)

  writeFileSync(config, JSON.stringify({ exportDirectory: ".missing", assetsDirectory: ".slides-assets" }))
  result = run("prepare", content, path.join(root, "excludes"))
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.stdout.trim(), "false")
  assert.equal(readFileSync(path.join(root, "excludes"), "utf8"), "")

  writeFileSync(config, JSON.stringify({ exportDirectory: ".slides-export", assetsDirectory: ".slides-export" }))
  result = run("prepare", content, path.join(root, "excludes"))
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /must not overlap/)

  writeFileSync(config, JSON.stringify({ exportDirectory: ".slides-export", assetsDirectory: ".missing" }))
  result = run("prepare", content, path.join(root, "excludes"))
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /directory does not exist/)
})

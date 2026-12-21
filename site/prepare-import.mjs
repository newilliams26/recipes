// From recipes root: ./sandbox node prepare-import.mjs < export.json
// Stages a private batch only. Source IDs are external keys, never account IDs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const input = JSON.parse(readFileSync(0, 'utf8'))
assert(Array.isArray(input) && input.length, 'Expected a nonempty recipe array')
const ids = new Set()
const urls = new Set()
const collections = new Set()
const batch = { recipes: [], ingredients: [], instructions: [], collections: [], recipe_collections: [] }
const present = value => typeof value === 'string' && value.trim().length > 0

function flatten(recipe, groups, key, target) {
  assert(Array.isArray(groups) && groups.length, 'Missing groups for ' + recipe)
  groups.forEach((group, section_position) => {
    const lines = group[key]
    assert(Array.isArray(lines) && lines.length && lines.every(present), 'Invalid ' + key + ' for ' + recipe)
    lines.forEach((text, position) => target.push({
      source_id: recipe, section_position, section: group.name ?? null, position, text
    }))
  })
}

for (const { id, name, url, byline, folders = [], ingredient_groups, instruction_groups, ...metadata } of input) {
  assert(Number.isSafeInteger(id) && present(name) && present(url), 'Invalid recipe identity')
  assert(!ids.has(id) && !urls.has(url), 'Duplicate recipe at ID ' + id)
  ids.add(id)
  urls.add(url)
  batch.recipes.push({ ...metadata, source_id: id, title: name, source_url: url, credit: byline })
  flatten(id, ingredient_groups, 'ingredients', batch.ingredients)
  flatten(id, instruction_groups, 'steps', batch.instructions)
  assert(Array.isArray(folders) && folders.every(present), 'Invalid folders for ' + id)
  for (const collection of new Set(folders)) {
    collections.add(collection)
    batch.recipe_collections.push({ source_id: id, collection })
  }
}
batch.collections = Array.from(collections, name => ({ name }))
const data = JSON.stringify(batch, null, 2) + '\n'
const digest = createHash('sha256').update(data).digest('hex').slice(0, 16)
const directory = join(homedir(), 'recipe-imports')
mkdirSync(directory, { recursive: true, mode: 0o700 })
const file = join(directory, digest + '.json')
try {
  writeFileSync(file, data, { flag: 'wx', mode: 0o600 })
} catch (error) {
  if (error.code !== 'EEXIST') throw error
}
if (readFileSync(file, 'utf8') !== data) throw Error('Staged file mismatch')
console.log(file)
for (const [key, rows] of Object.entries(batch)) console.log(key, rows.length)

const api = 'https://dvmhccvynrykkwyvvlup.supabase.co'
const key = 'sb_publishable_r4WDtxe2oMaBLDERLGbrhA_HDbsEaUQ'
const storageKey = 'recipe-box.refresh'
function savedToken() {
  try { return localStorage.getItem(storageKey) } catch { return null }
}

async function request(path, body, token, expectJson = true) {
  const headers = {apikey:key, 'Content-Type':'application/json'}
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch(api + path, {
    method:body ? 'POST' : 'GET', headers, body:JSON.stringify(body),
    cache:'no-store', credentials:'omit', signal:AbortSignal.timeout(30000)
  })
  if (!response.ok) throw Object.assign(new Error('Request failed'), {status:response.status})
  if (expectJson && response.status !== 204) return response.json()
}

export { storageKey, savedToken }

export function login(credentials) {
  const grant = credentials.refresh_token ? 'refresh_token' : 'password'
  return request('/auth/v1/token?grant_type=' + grant, credentials)
}

export function logout(token) {
  return request('/auth/v1/logout?scope=local', {}, token)
}
const fields = [
  'id,title,description,original_yield,cooking_time,minutes,created_at,source_url,credit,notes',
  'photos:metadata->photos',
  'ingredients(section_position,section,position,original_line)',
  'instructions(section_position,section,position,step_text)',
  'recipe_collections(collections(name))'
].join(',')

export function photoSources(photos, detail = false) {
  const urls = detail ? [photos?.detail, photos?.card] : [photos?.card, photos?.detail]
  return [...new Set(urls.filter(url => typeof url === 'string' &&
    url.startsWith('https://static01.nyt.com/images/')))]
}

async function pages(table, select, token, cancelled) {
  const rows = []
  while (!cancelled()) {
    const page = await request('/rest/v1/' + table + '?select=' + select +
      '&order=id.asc&limit=100&offset=' + rows.length, undefined, token)
    rows.push(...page)
    if (page.length < 100) break
  }
  if (cancelled()) return []
  return rows
}

export function loadCollections(token, cancelled) {
  return pages('collections','id,name',token,cancelled)
}

export async function load(token, cancelled) {
  const rows = await pages('recipes',fields,token,cancelled)
  return rows.map(r => ({
    ...r, groups:r.recipe_collections.map(link => link.collections.name),
    search:[r.title,...r.ingredients.map(i => i.original_line)].join(' ').toLowerCase()
  }))
}
export function matching(rows, query, group, sort) {
  const terms = query.trim().toLowerCase().split(/\s+/)
  return rows.filter(r => (!group || r.groups.includes(group)) && terms.every(t => r.search.includes(t)))
    .sort((a,b) => {
      if (sort === 'time') return (a.minutes ?? Infinity) - (b.minutes ?? Infinity)
      if (sort === 'date') return b.created_at.localeCompare(a.created_at)
      return a.title.localeCompare(b.title)
    })
}

export function saveChange(token, change) {
  return request('/rest/v1/rpc/change_cookbook', {change}, token, false)
}

export function applyChange(book, change) {
  const {rows, collections} = book
  if (change.kind === 'recipe') {
    const {recipe, ids} = change
    const groups = collections.filter(c=>ids.includes(c.id)).map(c=>c.name)
    const search = [recipe.title,...recipe.ingredients.map(i=>i.original_line)].join(' ').toLowerCase()
    return {collections, rows:[{...recipe,groups,search}, ...rows]}
  }
  const {id,name,ids,kind} = change
  const previous = collections.find(c=>c.id===id)
  const next = collections.filter(c=>c.id!==id)
  if (kind !== 'delete') next.push({id,name})
  const members = new Set(ids)
  return {
    collections:next,
    rows:rows.map(r=>{
      const groups = r.groups.filter(g=>g!==previous?.name)
      if (kind !== 'delete' && members.has(r.id)) groups.push(name)
      return {...r,groups}
    })
  }
}

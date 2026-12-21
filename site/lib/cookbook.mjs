const api = 'https://dvmhccvynrykkwyvvlup.supabase.co'
const key = 'sb_publishable_r4WDtxe2oMaBLDERLGbrhA_HDbsEaUQ'
const storageKey = 'recipe-box.refresh'
function savedToken() {
  try { return localStorage.getItem(storageKey) } catch { return null }
}

async function request(path, body, token) {
  const headers = {apikey:key, 'Content-Type':'application/json'}
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch(api + path, {
    method:body ? 'POST' : 'GET', headers, body:JSON.stringify(body),
    cache:'no-store', credentials:'omit', signal:AbortSignal.timeout(30000)
  })
  if (!response.ok) throw Object.assign(new Error('Request failed'), {status:response.status})
  if (response.status !== 204) return response.json()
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

export async function load(token, cancelled) {
  const rows = []
  while (!cancelled()) {
    const page = await request('/rest/v1/recipes?select=' + fields +
      '&order=id.asc&limit=100&offset=' + rows.length, undefined, token)
    rows.push(...page)
    if (page.length < 100) break
  }
  if (cancelled()) return []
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

'use strict'
const api = 'https://dvmhccvynrykkwyvvlup.supabase.co'
const key = 'sb_publishable_r4WDtxe2oMaBLDERLGbrhA_HDbsEaUQ'
const storageKey = 'recipe-box.refresh'
const $ = selector => document.querySelector(selector)
const form = $('form')
let recipes = [], session, previousCard, generation = 0

function node(tag, text, className) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (className) el.className = className
  return el
}

function show(id) {
  for (const section of document.querySelectorAll('main > section')) section.hidden = section.id !== id
  $('#logout').hidden = id === 'login'
}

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

async function authenticate(refreshToken) {
  const current = ++generation
  const remember = !!refreshToken || $('#remember').checked
  const body = refreshToken ? {refresh_token:refreshToken} :
    {email:$('#email').value.trim(), password:$('#password').value}
  $('#password').value = ''
  $('#message').textContent = 'Signing in…'
  form.querySelector('button').disabled = true
  try {
    const grant = refreshToken ? 'refresh_token' : 'password'
    const result = await request('/auth/v1/token?grant_type=' + grant, body)
    if (current !== generation) return
    session = result
    try {
      if (remember) localStorage.setItem(storageKey, result.refresh_token)
      else localStorage.removeItem(storageKey)
    } catch { /* Storage may be unavailable on file URLs. */ }
    form.reset()
    await loadRecipes()
  } catch (error) {
    if (current !== generation) return
    if ([400,401,403].includes(error.status)) {
      if (refreshToken) signOut('Your session expired. Sign in again.')
      else $('#message').textContent = 'Check your email and password and try again.'
    } else {
      $('#message').textContent = error.status === 429 ? 'Too many attempts. Wait before trying again.' :
        'Could not sign in. Check your connection and try again.'
    }
  } finally {
    form.querySelector('button').disabled = false
  }
}

function signOut(message = '') {
  ++generation
  const token = session?.access_token
  session = previousCard = undefined
  recipes = []
  try { localStorage.removeItem(storageKey) } catch {}
  $('#grid').replaceChildren()
  $('#detail').replaceChildren()
  $('#collection').length = 1
  $('#query').value = $('#count').textContent = ''
  $('#sort').value = 'title'
  form.reset()
  if (location.hash) location.replace('#')
  show('login')
  $('#message').textContent = message
  if (token) request('/auth/v1/logout?scope=local', {}, token).catch(() => {})
}

const fields = [
  'id,title,description,original_yield,cooking_time,minutes,created_at,source_url,credit,notes',
  'ingredients(section_position,section,position,original_line)',
  'instructions(section_position,section,position,step_text)',
  'recipe_collections(collections(name))'
].join(',')

async function loadRecipes() {
  const current = ++generation
  show('progress')
  $('#retry').hidden = true
  $('#progress p').textContent = 'Opening your cookbook…'
  const rows = []
  try {
    while (true) {
      const page = await request('/rest/v1/recipes?select=' + fields +
        '&order=id.asc&limit=100&offset=' + rows.length, undefined, session.access_token)
      if (current !== generation) return
      rows.push(...page)
      $('#progress p').textContent = 'Loaded ' + rows.length + ' recipes…'
      if (page.length < 100) break
    }
    recipes = rows.map(r => ({
      ...r, groups:r.recipe_collections.map(link => link.collections.name),
      search:[r.title, ...r.ingredients.map(i => i.original_line)].join(' ').toLowerCase()
    }))
    const collections = new Set(recipes.flatMap(r => r.groups))
    $('#collection').length = 1
    for (const name of [...collections].sort()) $('#collection').add(new Option(name,name))
    renderGrid()
    route()
  } catch (error) {
    if (current !== generation) return
    if (error.status === 401) return signOut('Please sign in again.')
    $('#progress p').textContent = 'Could not load your recipes. Check your connection.'
    $('#retry').hidden = false
  }
}

function matching(rows, query, group, sort) {
  const terms = query.trim().toLowerCase().split(/\s+/)
  return rows.filter(r => (!group || r.groups.includes(group)) && terms.every(t => r.search.includes(t)))
    .sort((a,b) => {
      if (sort === 'time') return (a.minutes ?? Infinity) - (b.minutes ?? Infinity)
      if (sort === 'date') return b.created_at.localeCompare(a.created_at)
      return a.title.localeCompare(b.title)
    })
}

function renderGrid() {
  const results = matching(recipes, $('#query').value, $('#collection').value, $('#sort').value)
  $('#count').textContent = results.length + (results.length === 1 ? ' recipe' : ' recipes')
  const grid = $('#grid')
  grid.replaceChildren()
  if (!results.length) grid.append(node('p',recipes.length ? 'No matches. Try another search or collection.' : 'Your cookbook is empty.'))
  for (const r of results) {
    const card = node('a',null,'card')
    card.href = '#' + r.id
    card.id = 'card-' + r.id
    const footer = node('footer')
    for (const text of [r.cooking_time,r.original_yield]) if (text) footer.append(node('span',text))
    card.append(node('strong',r.title),footer)
    grid.append(card)
  }
}

function lines(title, rows, field) {
  const column = node('div')
  column.append(node('h2',title))
  let section, list, number = 1
  for (const row of [...rows].sort((a,b) => a.section_position-b.section_position || a.position-b.position)) {
    if (!list || section !== row.section_position) {
      section = row.section_position
      if (row.section) column.append(node('h3',row.section))
      list = node(field === 'step_text' ? 'ol' : 'ul')
      if (field === 'step_text') list.start = number
      column.append(list)
    }
    list.append(node('li',row[field]))
    number++
  }
  return column
}

function route() {
  if (!session) return
  const r = recipes.find(item => item.id === location.hash.slice(1))
  if (!r) {
    show('library')
    const card = previousCard && document.getElementById('card-' + previousCard)
    if (card) card.focus()
    else window.scrollTo(0,0)
    previousCard = undefined
    return
  }
  previousCard = r.id
  const detail = $('#detail')
  const back = node('a','← All recipes')
  back.href = '#'
  const title = node('h1',r.title)
  title.tabIndex = -1
  detail.replaceChildren(back,title)
  if (r.description) detail.append(node('p',r.description))
  detail.append(node('div',[r.cooking_time,r.original_yield,...r.groups].filter(Boolean).join(' · '),'meta'))
  const columns = node('div',null,'columns')
  columns.append(lines('Ingredients',r.ingredients,'original_line'),lines('Preparation',r.instructions,'step_text'))
  detail.append(columns)
  if (r.notes?.length) {
    const notes = node('div',null,'notes')
    notes.append(node('h3','My notes'),...r.notes.map(n => node('p',n)))
    detail.append(notes)
  }
  if (r.credit) detail.append(node('p',r.credit))
  if (/^https?:\/\//i.test(r.source_url)) {
    const link = node('a','Original recipe ↗')
    link.href = r.source_url
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    detail.append(link)
  }
  show('detail')
  title.focus({preventScroll:true})
  window.scrollTo(0,0)
}

form.onsubmit = event => {event.preventDefault(); authenticate()}
$('#logout').onclick = () => signOut()
$('#retry').onclick = loadRecipes
$('#query').oninput = $('#collection').onchange = $('#sort').onchange = renderGrid
window.onhashchange = () => { if ($('#progress').hidden) route() }
window.onpageshow = event => {
  if (event.persisted && session && !savedToken()) signOut()
}
window.onstorage = event => {
  if (event.key === storageKey && !event.newValue && session) signOut()
}
const saved = savedToken()
if (saved) authenticate(saved)

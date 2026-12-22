import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {login,logout,load,loadCollections,applyChange,saveChange,matching,photoSources} from './lib/cookbook.mjs'
import {samples} from './lib/samples.js'

test('photo sizes fall back to each other and missing links stay text-only',()=>{
  const card='https://static01.nyt.com/images/example-small.jpg'
  const detail='https://static01.nyt.com/images/example-large.jpg'
  assert.deepEqual(photoSources({card,detail}),[card,detail])
  assert.deepEqual(photoSources({card,detail},true),[detail,card])
  assert.deepEqual(photoSources({card},true),[card])
  assert.deepEqual(photoSources(),[])
  assert.deepEqual(photoSources({card:'https://example.invalid/image.jpg'}),[])
})

test('password, refresh and logout requests bypass caches',async t=>{
  const requests = []
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    requests.push({url,...opts})
    return new Response('{}')
  })
  await login({email:'test@example.invalid',password:'fictional'})
  await login({refresh_token:'test'})
  await logout('test')
  assert.match(requests[0].url,/grant_type=password$/)
  assert.match(requests[1].url,/grant_type=refresh_token$/)
  assert.match(requests[2].url,/logout/)
  assert.equal(requests[2].headers.Authorization,'Bearer test')
  assert.ok(requests.every(r=>r.cache==='no-store' && r.method==='POST'))
})

test('invalid login reports the HTTP status',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response('{}',{status:400}))
  await assert.rejects(login({}),{status:400})
})

test('loads every page and matches across title, ingredients and collection',async t=>{
  const recipe = {title:'Soup',ingredients:[{original_line:'Leek'}],recipe_collections:[{collections:{name:'Lunch'}}]}
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer test')
    assert.ok(url.includes('photos:metadata->photos'))
    return Response.json(url.endsWith('offset=100')?[recipe]:Array(100).fill({...recipe,title:'Bread'}))
  })
  const rows = await load('test',()=>false)
  assert.equal(rows.length,101)
  assert.equal(matching(rows,'SOUP leek','Lunch','title').length,1)
  assert.equal(matching(rows,'SOUP leek','Dinner','title').length,0)
})

test('pending responses are discarded on logout',async t=>{
  let cancelled=false
  t.mock.method(globalThis,'fetch',async()=>{
    cancelled=true
    return Response.json([{}])
  })
  assert.deepEqual(await load('test',()=>cancelled),[])
})

test('sample recipes sort without changing the source',()=>{
  const original = samples.map(r=>r.id)
  const sorted = matching(samples,'','','time')
  assert.equal(sorted[0].minutes,10)
  assert.deepEqual(samples.map(r=>r.id),original)
})

test('worker ignores external requests, private data and form submissions',()=>{
  const listeners={}
  const origin='https://example.invalid'
  vm.runInNewContext(readFileSync('scripts/worker.js','utf8'),{
    URL,assets:['/'],cacheName:'test',self:{location:{origin},addEventListener:(key,fn)=>listeners[key]=fn},
    caches:{open:async()=>({match:async()=>true})}
  })
  let count=0
  const check=(url,method='GET',mode='navigate')=>listeners.fetch({request:{url,method,mode},respondWith(){count++}})
  check('https://example.supabase.co/')
  check(origin+'/rest/v1/recipes')
  check(origin+'/','POST')
  check(origin+'/','GET','cors')
  assert.equal(count,0)
  check(origin+'/')
  assert.equal(count,1)
})

test('empty collections load independently and writes use authenticated RPC',async t=>{
  const empty = {id:'a',name:'Lunch'}
  const change = {kind:'delete',id:'a'}
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer test')
    if (url.includes('/collections?')) return Response.json([empty])
    assert.ok(url.endsWith('/rpc/change_cookbook'))
    assert.deepEqual(JSON.parse(options.body),{change})
    return new Response(null,{status:200})
  })
  assert.deepEqual(await loadCollections('test',()=>false),[empty])
  await saveChange('test',change)
})

test('rename, replace membership and delete keep all recipes and other groups',()=>{
  const start = {rows:samples,collections:[]}
  const added = applyChange(start,{kind:'new',id:'a',name:'Lunch',ids:[]})
  const recipe = {id:'b',title:'Soup',ingredients:[{original_line:'leek'}]}
  const saved = applyChange(added,{kind:'recipe',recipe,ids:['a']})
  assert.equal(matching(saved.rows,'leek','Lunch','title')[0].id,'b')
  const edited = applyChange(saved,{kind:'edit',id:'a',name:'Dinner',ids:[samples[0].id]})
  assert.deepEqual(edited.rows[0].groups,[])
  assert.deepEqual(edited.rows[1].groups,['Weeknight','Dinner'])
  const deleted = applyChange(edited,{kind:'delete',id:'a'})
  assert.deepEqual(deleted.collections,[])
  assert.deepEqual(deleted.rows.slice(1),samples)
  assert.equal(deleted.rows.length,samples.length+1)
})

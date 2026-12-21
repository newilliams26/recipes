// Run from the repository root with ./sandbox node --test box.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')

function setup(fetch, saved) {
  class Element {
    children = []
    value = ''
    append(...items) { this.children.push(...items) }
    replaceChildren(...items) { this.children = items }
    querySelector() { return button }
    add(option) { this.append(option) }
    reset() {}
    focus() {}
  }
  const button = new Element()
  const nodes = {}
  const select = s => nodes[s] ??= Object.assign(new Element(),{id:s.slice(1)})
  const sections = ['#login','#progress','#library','#detail'].map(select)
  const context = vm.createContext({
    document:{querySelector:select, querySelectorAll:() => sections,
      createElement:() => new Element(), getElementById:id => select('#'+id)},
    Option:Element, window:{scrollTo(){}}, location:{hash:'',replace(){this.hash=''}},
    localStorage:{getItem:()=>saved,setItem:(_,v)=>{saved=v},removeItem:()=>{saved=null}},
    fetch, AbortSignal
  })
  vm.runInContext(fs.readFileSync('box.js','utf8'),context)
  return {select,context,saved:()=>saved}
}
const ok = data => ({ok:true,json:async()=>data})
const tokens = {access_token:'access',refresh_token:'refresh'}
const recipe = {id:'abc',title:'<b>Soup</b>', ingredients:[{original_line:'leek'}],
  instructions:[{step_text:'Serve',position:1,section_position:0},{step_text:'Cook',position:0,section_position:0}],
  recipe_collections:[{collections:{name:'Lunch'}}],source_url:'javascript:alert(1)',notes:['Test']}

test('loads all pages, searches, opens ordered steps and signs out',async()=>{
  const {select,context,saved} = setup(async(url,options)=>{
    if(url.includes('/token')) return ok(tokens)
    assert.equal(options.headers.Authorization,'Bearer access')
    if(url.includes('/logout')) return {ok:true,status:204}
    if(url.endsWith('offset=0')) return ok(Array.from({length:100},(_,i)=>({...recipe,id:String(i),title:'Bread'})))
    assert.ok(url.endsWith('offset=100'))
    return ok([recipe])
  })
  select('#remember').checked=true
  await context.authenticate()
  assert.equal(saved(),'refresh')
  assert.equal(select('#grid').children.length,101)
  select('#query').value='soup LEEK'
  select('#collection').value='Lunch'
  context.renderGrid()
  assert.equal(select('#grid').children.length,1)
  assert.equal(select('#grid').children[0].children[0].textContent,recipe.title)
  context.location.hash='#abc'
  context.route()
  const detail=select('#detail').children
  assert.equal(detail[3].children[1].children[1].children[0].textContent,'Cook')
  assert.ok(!detail.some(el=>el.href===recipe.source_url))
  context.signOut()
  assert.equal(saved(),null)
  assert.equal(select('#detail').children.length,0)
  assert.equal(select('#grid').children.length,0)
})
test('rejects an invalid password',async()=>{
  const {select,context}=setup(async()=>({ok:false,status:400}))
  await context.authenticate()
  assert.match(select('#message').textContent,/password/)
})
test('sign-out discards a pending response',async()=>{
  const pending=Promise.withResolvers()
  const {select,context}=setup(async url=>url.includes('/token')?ok(tokens):pending.promise)
  const login=context.authenticate()
  await new Promise(setImmediate)
  context.signOut()
  pending.resolve(ok([recipe]))
  await login
  assert.equal(select('#grid').children.length,0)
  assert.equal(select('#login').hidden,false)
})
test('restores a remembered session and rotates its token',async()=>{
  const {select,saved}=setup(async(url,options)=>{
    if(url.includes('/token')){
      assert.equal(JSON.parse(options.body).refresh_token,'old')
      return ok(tokens)
    }
    return ok([recipe])
  },'old')
  await new Promise(setImmediate)
  assert.equal(saved(),'refresh')
  assert.equal(select('#grid').children.length,1)
})

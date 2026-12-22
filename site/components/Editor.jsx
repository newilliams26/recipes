import { useEffect, useRef, useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'

function recipeFrom(data) {
  const value = key=>data.get(key).trim()
  const lines = (key,field)=>value(key).split(/\n/).map(s=>s.trim()).filter(Boolean)
    .map((line,position)=>({section_position:0,position,[field]:line}))
  const minutes = value('minutes') ? Number(value('minutes')) : null
  return {
    id:crypto.randomUUID(), created_at:new Date().toISOString(),
    title:value('title'), description:value('description'), original_yield:value('yield'),
    minutes, cooking_time:minutes===null?'':minutes+' min',
    ingredients:lines('ingredients','original_line'), instructions:lines('steps','step_text'),
    notes:value('notes')?[value('notes')]:[], source_url:value('source')
  }
}

function RecipeFields() {
  return <>
    <label>Title<Input name="title" required/></label>
    <label>Description<Input name="description"/></label>
    <div className="grid grid-cols-2 gap-3">
      <label>Yield<Input name="yield" placeholder="Serves 4"/></label>
      <label>Time in minutes<Input name="minutes" type="number" min="0"/></label>
    </div>
    <label>Ingredients (one per line)<textarea name="ingredients" rows="5" required/></label>
    <label>Preparation (one step per line)<textarea name="steps" rows="5" required/></label>
    <label>Notes<textarea name="notes" rows="2"/></label>
    <label>Source URL<Input name="source" type="url" pattern="https?://.+" placeholder="https://…"/></label>
  </>
}

export default function Editor({mode,book,group,save,close,commit}) {
  const {rows,collections} = book
  const recipe = mode==='recipe'
  const editing = mode==='edit'
  const sorted = [...collections].sort((a,b)=>a.name.localeCompare(b.name))
  const [id,setId] = useState(sorted.find(c=>c.name===group)?.id || sorted[0]?.id)
  const current = editing ? sorted.find(c=>c.id===id) : null
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const dialog = useRef(null)
  useEffect(()=>{
    const node = dialog.current
    node.showModal()
    return ()=>node.close()
  },[])

  async function submit(e) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const ids = data.getAll('member')
    let change
    if (e.nativeEvent.submitter?.value==='delete') {
      if (!window.confirm('Delete “'+current.name+'”? All recipes will be kept.')) return
      change = {kind:'delete',id}
    } else if (recipe) {
      const item = recipeFrom(data)
      if (!item.title || !item.ingredients.length || !item.instructions.length)
        return setError('Enter a title, ingredients and preparation steps.')
      change = {kind:'recipe',recipe:item,ids}
    } else {
      const name = data.get('name').trim()
      if (!name) return setError('Enter a collection name.')
      if (collections.some(c=>c.id!==current?.id && c.name===name))
        return setError('That collection name is already in use.')
      change = {kind:mode,id:current?.id ?? crypto.randomUUID(),name,ids}
    }
    setBusy(true)
    setError('')
    try {
      if (save) await save(change)
      commit(change)
    } catch (err) {
      setBusy(false)
      setError(err.status===401?'Session expired. Sign in again to save.':'Could not confirm the save. Check your connection and try again.')
    }
  }

  return <dialog ref={dialog} aria-labelledby="editor-title" onCancel={e=>busy?e.preventDefault():close()}
    className="m-auto max-h-[90dvh] w-[min(36rem,92vw)] rounded-xl bg-card p-6 text-card-foreground shadow-xl backdrop:bg-black/50">
    <h2 id="editor-title" className="mb-5 text-2xl">{recipe?'Add recipe':editing?'Edit collection':'New collection'}</h2>
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="editor grid min-w-0 gap-4 text-sm">
        {editing && <label>Collection to edit
          <select value={id} onChange={e=>{setId(e.target.value);setError('')}}>
            {sorted.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>}
        {recipe ? <RecipeFields/> : <label key={id}>Collection name<Input name="name" defaultValue={current?.name} required/></label>}
        {!!(recipe?sorted:rows).length && <fieldset key={'members-'+id} className="min-w-0">
          <legend className="mb-2">{recipe?'Collections':'Included recipes'}</legend>
          <div className="max-h-60 overflow-auto rounded-md border p-2">
            {(recipe?sorted:[...rows].sort((a,b)=>a.title.localeCompare(b.title))).map(item=>
              <label key={item.id} className="flex items-center gap-3 p-2">
                <input type="checkbox" name="member" value={item.id}
                  defaultChecked={recipe?item.name===group:item.groups.includes(current?.name)}/>
                {recipe?item.name:item.title}
              </label>)}
          </div>
        </fieldset>}
        {error && <p role="alert" className="text-primary">{error}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button>{busy?'Saving…':recipe?'Save recipe':'Save collection'}</Button>
          <Button type="button" variant="outline" onClick={close}>Cancel</Button>
          {editing && <Button variant="ghost" value="delete" formNoValidate className="text-primary">Delete collection</Button>}
        </div>
      </fieldset>
    </form>
  </dialog>
}

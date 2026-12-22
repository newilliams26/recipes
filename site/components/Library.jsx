import { useEffect, useState } from 'react'
import Editor from "./Editor"
import { Search, Clock, Users, ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Card, CardTitle, CardContent, CardFooter } from './ui/card'
import { Input } from './ui/input'
import { Button } from './ui/button'
import { applyChange, matching, photoSources } from '../lib/cookbook.mjs'

function Photo({recipe,detail=false}) {
  const [attempt,setAttempt] = useState(0)
  const src = photoSources(recipe.photos,detail)[attempt]
  if (!src) return null
  return <img className="dish-photo" src={src} alt="" referrerPolicy="no-referrer"
    loading={detail?'eager':'lazy'} decoding="async" onError={()=>setAttempt(attempt+1)}/>
}

function Metadata({recipe}) {
  return <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
    {recipe.cooking_time && <span><Clock className="mr-1 inline size-4"/> {recipe.cooking_time}</span>}
    {recipe.original_yield && <span><Users className="mr-1 inline size-4"/> {recipe.original_yield}</span>}
  </div>
}

const selectStyle = 'h-10 max-w-full rounded-md border bg-card px-3 text-sm shadow-xs'

export default function Library({initial,demo,save}) {
  const [book,setBook] = useState(initial)
  const {rows,collections} = book
  const [editor,setEditor] = useState(null)
  const [query,setQuery] = useState('')
  const [group,setGroup] = useState('')
  const [sort,setSort] = useState('title')
  const [id,setId] = useState('')
  useEffect(()=>{
    function navigate(event) {
      setId(location.hash.slice(1))
      const old = event?.oldURL.split('#')[1]
      requestAnimationFrame(()=>{
        const link = old && document.getElementById('recipe-'+old)
        if(link) link.focus()
        else window.scrollTo(0,0)
      })
    }
    navigate()
    window.addEventListener('hashchange',navigate)
    return ()=>window.removeEventListener('hashchange',navigate)
  },[])
  const selected = rows.find(r=>r.id===id)
  if(selected) return <Detail key={selected.id} recipe={selected}/>
  const groups = collections.map(c=>c.name).sort()
  function commit(change) {
    setBook(applyChange(book,change))
    setEditor(null)
    setQuery('')
    setGroup(change.name || '')
    if (change.recipe) location.hash = change.recipe.id
  }
  const results = matching(rows,query,group,sort)
  return <>
    {demo && <h1 className="mb-6">Sample recipes</h1>}
    {demo && <p className="mb-4 text-sm text-muted-foreground">Sample changes last until you exit or reload.</p>}
    <div className="mb-5 flex flex-wrap gap-2">
      <Button onClick={()=>setEditor('recipe')}>Add recipe</Button>
      <Button variant="outline" onClick={()=>setEditor('new')}>New collection</Button>
      {!!groups.length && <Button variant="outline" onClick={()=>setEditor('edit')}>Edit collections</Button>}
    </div>
    {editor && <Editor mode={editor} book={book} group={group} save={save}
      close={()=>setEditor(null)} commit={commit}/>}
    <div className="modules filters">
      <label className="relative min-w-0">
        <Search className="absolute top-3 left-3 size-4 text-muted-foreground"/>
        <Input className="h-10 bg-card pl-10" type="search" aria-label="Search titles and ingredients"
          placeholder="Search titles and ingredients" value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      <select aria-label="Collection" className={selectStyle} value={group} onChange={e=>setGroup(e.target.value)}>
        <option value="">All collections</option>{groups.map(g=><option key={g}>{g}</option>)}
      </select>
      <select aria-label="Sort" className={selectStyle} value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="title">Title A–Z</option><option value="time">Quickest first</option><option value="date">Newest first</option>
      </select>
    </div>
    {!results.length && (rows.length ? <Button variant="outline" onClick={()=>{setQuery('');setGroup('')}}>Clear filters</Button> : 'Your cookbook is empty.')}
    <div className="modules catalog">
      {results.map(r=><a key={r.id} id={'recipe-'+r.id} href={'#'+r.id} className="group">
        <Card className="h-full rounded-none border-0 bg-transparent gap-4 pt-0 pb-4 shadow-none">
          <Photo recipe={r}/>
          <CardContent className="px-0"><CardTitle className="dish-title group-hover:text-primary">{r.title}</CardTitle></CardContent>
          <CardFooter className="mt-auto px-0"><Metadata recipe={r}/></CardFooter>
        </Card>
      </a>)}
    </div>
  </>
}

function Lines({rows,steps=false}) {
  const sorted = [...rows].sort((a,b)=>a.section_position-b.section_position||a.position-b.position)
  return <section>
    <h2 className="mb-5 text-3xl">{steps?'Preparation':'Ingredients'}</h2>
    {sorted.map((row,i)=><div key={i}>
      {row.section && sorted[i-1]?.section_position!==row.section_position &&
        <h3 className="mt-5 text-sm font-semibold text-primary">{row.section}</h3>}
      <div className="flex gap-4 border-b py-4 leading-6">
        {steps && <strong className="text-primary">{i+1}</strong>}
        <p className="whitespace-pre-line">{steps?row.step_text:row.original_line}</p>
      </div>
    </div>)}
  </section>
}

function Detail({recipe:r}) {
  return <article className="mt-8">
    <a href="#" className="inline-flex items-center gap-2 text-sm text-primary"><ArrowLeft size={16}/> All recipes</a>
    <div className="modules lead">
      <div>
        <h1>{r.title}</h1>
        {r.description && <p className="mt-6 max-w-prose leading-6">{r.description}</p>}
      </div>
      <Photo recipe={r} detail/>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-y py-4">
      <Metadata recipe={r}/><span className="text-sm text-primary">{r.groups.join(' · ')}</span>
    </div>
    <div className="modules directions my-8">
      <Lines rows={r.ingredients}/><Lines rows={r.instructions} steps/>
    </div>
    {!!r.notes?.length && <Card className="mb-6 bg-muted"><CardContent className="space-y-3">
      <h2 className="text-2xl">My notes</h2>{r.notes.map((n,i)=><p key={i} className="whitespace-pre-line">{n}</p>)}
    </CardContent></Card>}
    <p>{r.credit}</p>
    {/^https?:\/\//i.test(r.source_url) && <a className="text-primary" href={r.source_url} target="_blank" rel="noopener noreferrer">Original recipe <ArrowUpRight className="inline size-4"/></a>}
  </article>
}

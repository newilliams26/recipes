'use client'

import { useEffect, useRef, useState } from 'react'
import { BookOpen, ArrowRight, LogOut, WifiOff } from 'lucide-react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card'
import { login, logout, savedToken, storageKey, load, loadCollections, saveChange } from '../lib/cookbook.mjs'
import { samples } from '../lib/samples'
import Library from './Library'

const sampleBook = {
  rows:samples,
  collections:[...new Set(samples.flatMap(r=>r.groups))].map(name=>({id:name,name}))
}

export default function Cookbook() {
  const [screen, setScreen] = useState('login')
  const [book,setBook] = useState(null)
  const [message,setMessage] = useState('')
  const [ready,setReady] = useState(false)
  const token = useRef(null)
  const version = useRef(0)
  const started = useRef(false)

  function exit(reason='') {
    version.current++
    if (token.current) {
      logout(token.current).catch(()=>{})
      token.current = null
      try { localStorage.removeItem(storageKey) } catch {}
    }
    setBook(null)
    setScreen('login')
    setMessage(reason)
    if(location.hash) location.replace('#')
  }

  async function open(credentials, remember) {
    const id = ++version.current
    const stale = () => id !== version.current
    setScreen('loading')
    setMessage('')
    try {
      if(credentials) {
        const session = await login(credentials)
        if(stale()) return
        token.current = session.access_token
        try {
          if(remember) localStorage.setItem(storageKey,session.refresh_token)
          else localStorage.removeItem(storageKey)
        } catch { /* Sign-in still works without device storage. */ }
      }
      const [rows,collections] = await Promise.all([
        load(token.current,stale), loadCollections(token.current,stale)
      ])
      if(stale()) return
      setBook({rows,collections})
      setScreen('library')
    } catch(error) {
      if(stale()) return
      if(token.current && error.status === 401) return exit('Sign in again to continue.')
      if(credentials?.refresh_token && [400,401,403].includes(error.status)) {
        try { localStorage.removeItem(storageKey) } catch {}
      }
      setMessage(error.status === 429 ? 'Too many attempts. Try again later.' :
        error.status === 400 && credentials?.email ? 'Check your email and password.' :
        'Could not open your cookbook. Check your connection and try again.')
      setScreen(token.current ? 'error' : 'login')
    }
  }

  useEffect(()=>{
    setReady(true)
    if(!started.current) {
      started.current = true
      if(process.env.NODE_ENV==='production' && 'serviceWorker' in navigator)
        navigator.serviceWorker.register('/sw.js').catch(()=>{})
      const refresh_token = savedToken()
      if(refresh_token && navigator.onLine) open({refresh_token},true)
    }
    function sync(e) {
      if(e.key===storageKey && !e.newValue && token.current) exit()
    }
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[])

  const demo = screen==='sample'
  return <div className="page">
    <header className="flex min-h-20 items-center justify-between">
      <a href="#" aria-label="Recipe Box home" className="flex items-center min-h-11 min-w-11 text-primary">
        <BookOpen size={26} aria-hidden="true"/>
      </a>
      {screen!=='login' && <Button variant="ghost" onClick={()=>exit()}><LogOut/>{demo?'Exit sample':token.current?'Sign out':'Cancel'}</Button>}
    </header>
    <main className="pb-16">
      {screen==='login' && <Card className="mx-auto mt-[10vh] max-w-md gap-6 py-8 shadow-sm">
        <CardHeader className="px-7">
          <CardTitle><h1 className="text-4xl">Sign in</h1></CardTitle>
          <CardDescription>Open your private recipe collection.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-7">
          <form className="space-y-5" method="post" onSubmit={event=>{
            event.preventDefault()
            const data=new FormData(event.currentTarget)
            open({email:data.get('email').trim(),password:data.get('password')},data.has('remember'))
          }}>
            <label className="grid gap-2 text-sm font-medium">Email<Input className="h-11" type="email" name="email" autoComplete="username" required/></label>
            <label className="grid gap-2 text-sm font-medium">Password<Input className="h-11" type="password" name="password" autoComplete="current-password" required/></label>
            <label className="flex items-center gap-2 text-sm"><input className="size-4" type="checkbox" name="remember"/> Remember me on this device</label>
            {message && <p role="alert" className="text-sm text-primary">{message}</p>}
            <Button disabled={!ready} size="lg" className="w-full">Sign in <ArrowRight/></Button>
          </form>
          <div className="border-t pt-4 text-center"><Button variant="ghost" onClick={()=>setScreen('sample')}><WifiOff/> Browse sample recipes</Button></div>
        </CardContent>
      </Card>}
      {screen==='loading' && <p role="status" className="py-12">Opening your cookbook…</p>}
      {screen==='error' && <div className="space-y-4 py-12"><p role="alert">{message}</p><Button onClick={()=>open()}>Try again</Button></div>}
      {(screen==='library'||demo) && <Library initial={demo?sampleBook:book} demo={demo}
        save={demo?null:change=>saveChange(token.current,change)}/>}
    </main>
  </div>
}

'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, LogOut, Plus, RefreshCw, Search } from 'lucide-react'
import { labels, pageSize, statuses, type Lead, type Stock } from '@/lib/server/contracts'
import { api, message } from './client'
import VehicleEditor from './VehicleEditor'
import s from './desk.module.css'

const tabs = ['Enquiries', 'Test drives', 'Inventory'] as const
const formatDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kathmandu' })
const price = new Intl.NumberFormat('en-IN')

export default function Dashboard({ enabled, initial }: { enabled: boolean; initial: boolean }) {
  const [active, setActive] = useState(initial)
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<typeof tabs[number]>('Enquiries')
  const [editor, setEditor] = useState<Lead | Stock | 'new' | null>(null)
  const [changes, setChanges] = useState(0)
  const [notice, setNotice] = useState('')

  async function session(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault()
    const data = e ? Object.fromEntries(new FormData(e.currentTarget)) : undefined
    setError('')
    setPending(true)
    try {
      const next = await api<{ authenticated: boolean }>('session', e ? 'POST' : 'DELETE', data)
      setActive(next.authenticated)
      setEditor(null)
      setNotice('')
    } catch (err) { setError(message(err)) }
    finally { setPending(false) }
  }

  function close(saved = false) {
    setEditor(null)
    if (saved) {
      setChanges(c => c + 1)
      setNotice('Changes saved')
    }
    window.scrollTo(0, 0)
  }

  return <main className={s.desk}>
    <div className={s.bar}>
      <a href="/" className={s.brand}>{process.env.NEXT_PUBLIC_DEALER_NAME || 'Summit Motors'} <ArrowUpRight size={15}/></a>
      {active && <button onClick={() => session()} disabled={pending}>Sign out <LogOut size={15}/></button>}
    </div>
    {error && active && <p role="alert">{error}</p>}
    {!active ? <div className={s.login}>
      <form method="post" action="/api/admin/session" onSubmit={session}>
        <small>Dealership desk</small><h1>Sign in</h1>
        {enabled ? <>
          <label>Username<input name="user" autoComplete="username" disabled={!ready} required /></label>
          <label>Password<input type="password" name="password" autoComplete="current-password" disabled={!ready} required /></label>
          {error && <p role="alert">{error}</p>}
          <button className={s.primary} disabled={!ready || pending}>{pending ? 'Signing in…' : 'Sign in'} <ArrowRight size={17}/></button>
        </> : <p role="alert">Sign-in is disabled. Configure ADMIN_PASSWORD on the server to enable this desk.</p>}
      </form>
    </div> : <div className={s.content}>
      {editor ? <>
        <button onClick={() => close()}><ArrowLeft size={16}/> {tab}</button>
        {editor !== 'new' && 'id' in editor
          ? <LeadEditor item={editor} close={close}/>
          : <VehicleEditor item={editor === 'new' ? null : editor} close={close}/>}
      </> : <>
        <div className={s.tabs}>{tabs.map(t => <button key={t} aria-pressed={t === tab} onClick={() => { setTab(t); setNotice('') }}>{t}</button>)}</div>
        <div className={s.row}><h1>{tab}</h1>
          {notice && <span role="status">{notice}</span>}
          {tab === 'Inventory' && <button className={s.primary} onClick={() => { setNotice(''); setEditor('new') }}><Plus size={16}/> Add vehicle</button>}
        </div>
        <Records key={tab} tab={tab} changes={changes} edit={item => { setNotice(''); setEditor(item); window.scrollTo(0, 0) }}/>
      </>}
    </div>}
  </main>
}

function Records({ tab, changes, edit }: { tab: typeof tabs[number]; changes: number; edit: (item: Lead | Stock) => void }) {
  const stock = tab === 'Inventory'
  const [vehicles, setVehicles] = useState<Stock[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [offset, setOffset] = useState(0)
  const [more, setMore] = useState(false)
  const [refresh, setRefresh] = useState(changes)
  const [pending, setPending] = useState(true)
  const [error, setError] = useState('')
  const filters = new URLSearchParams({ drives: tab === 'Test drives' ? '1' : '0', status, q: search }).toString()

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setPending(true)
    setError('')
    const timer = window.setTimeout(async () => {
      try {
        if (stock) {
          setVehicles(await api<Stock[]>('vehicles', 'GET', undefined, signal))
        } else {
          const data = await api<{ rows: Lead[]; more: boolean }>('leads?' + filters + '&offset=' + offset, 'GET', undefined, signal)
          setLeads(data.rows)
          setMore(data.more)
        }
      } catch (err) { if (!signal.aborted) setError(message(err)) }
      finally { if (!signal.aborted) setPending(false) }
    }, search ? 250 : 0)
    return () => { clearTimeout(timer); controller.abort() }
  }, [filters, stock, refresh, offset, search])

  return <>
    <div className={s.tools}>
      {!stock && <>
        <div className={s.search}><Search size={17}/><input aria-label="Search enquiries" placeholder="Name, phone, email or vehicle" value={search}
          onChange={e => { setSearch(e.target.value); setOffset(0) }}/></div>
        <select aria-label="Filter by status" value={status} onChange={e => { setStatus(e.target.value); setOffset(0) }}>
          <option value="">All statuses</option>{statuses.map(v => <option key={v}>{v}</option>)}
        </select>
        <a className={s.export} href={'/api/admin/leads?format=csv&' + filters} download><Download size={15}/> Export CSV</a>
      </>}
      {stock && <p>Hidden vehicles remain linked to previous enquiries. All prices are illustrative.</p>}
      <button aria-label="Refresh records" onClick={() => setRefresh(i => i + 1)}><RefreshCw size={15}/></button>
    </div>
    {error ? <p role="alert">{error}</p> : pending ? <p role="status">Loading…</p>
      : stock ? <>
        {vehicles.length === 0 && <p>No vehicles yet. Add your first model above.</p>}
        {vehicles.map(item => {
          const v = item.detail
          return <button className={s.record} key={v.slug} onClick={() => edit(item)}>
            <img src={v.images[0]} alt=""/><strong>{v.name}</strong>
            <span>{v.variants.length} variant{v.variants.length === 1 ? '' : 's'}</span>
            <span>NPR {price.format(Math.min(...v.variants.map(t => t.price)))}</span>
            <span className={s.status} data-live={v.published}>{v.published ? 'Published' : 'Hidden'}</span><ArrowUpRight size={18}/>
          </button>
        })}
      </> : <>
        {!leads.length && <p>{search || status ? 'No matching records. Try another filter.' : 'No requests yet. New submissions will appear here.'}</p>}
        {leads.map(item => <button key={item.id} className={s.record} onClick={() => edit(item)}>
          <strong>{item.name}<span>{item.phone}</span></strong>
          <span>{labels[item.type]}<span>{item.vehicle || 'General'}</span></span>
          <span>{item.date ? 'Appointment' : 'Received'}<span>{item.date ? item.date + ' · ' + item.time : formatDate.format(new Date(item.created_at))}</span></span>
          <span>{item.showroom}</span><span className={s.status} data-live={item.status === 'New'}>{item.status}</span><ArrowUpRight size={18}/>
        </button>)}
        {(more || offset > 0) && <div className={s.row}>
          <button disabled={!offset} onClick={() => setOffset(offset - pageSize)}>Previous</button>
          <span>Page {offset / pageSize + 1}</span>
          <button disabled={!more} onClick={() => setOffset(offset + pageSize)}>Next</button>
        </div>}
      </>}
  </>
}

function LeadEditor({ item, close }: { item: Lead; close: (saved?: boolean) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    try {
      await api('leads', 'PATCH', { id: item.id, revision: item.revision, ...Object.fromEntries(new FormData(e.currentTarget)) })
      close(true)
    } catch (err) { setError(message(err)); setPending(false) }
  }

  return <form method="post" className={s.editor} onSubmit={save}>
    <small>{labels[item.type]} · {item.vehicle || 'General'} · {formatDate.format(new Date(item.created_at))} NPT</small>
    <h1>{item.name}</h1>
    <div className={s.tools}><a href={'tel:' + item.phone}>{item.phone}</a>{item.email && <a href={'mailto:' + item.email}>{item.email}</a>}</div>
    {item.message && <p className={s.note}>{item.message}</p>}
    <label>Status<select name="status" defaultValue={item.status}>{statuses.map(v => <option key={v}>{v}</option>)}</select></label>
    {item.type === 'test-drive' && <>
      <label>Showroom<input name="showroom" defaultValue={item.showroom} required/></label>
      <div className={s.pair}>
        <label>Appointment date<input type="date" name="date" defaultValue={item.date || ''} required/></label>
        <label>Time in Nepal<input type="time" name="time" defaultValue={item.time || ''} required/></label>
      </div>
      <p>Contact the customer directly to confirm schedule changes.</p>
    </>}
    <label>Private notes<textarea rows={4} name="notes" defaultValue={item.notes} maxLength={3000}/></label>
    {error && <p role="alert">{error}</p>}
    <div className={s.row}><button type="button" onClick={() => close()}>Cancel</button><button className={s.primary} disabled={pending}>Save changes</button></div>
  </form>
}

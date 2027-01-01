'use client'

import { useState, type FormEvent } from 'react'
import { ArrowLeft, Plus, Upload, X } from 'lucide-react'
import type { Vehicle } from '@/lib/catalog'
import type { Stock } from '@/lib/server/contracts'
import { api, message } from './client'
import s from './desk.module.css'

const empty: Vehicle = {
  slug: '', name: '', description: '', images: [], interior: [], specs: {}, colors: [],
  variants: [{ name: '', price: 0 }], safety: [], seats: 5, fuels: [], transmissions: [], published: false,
}
const choices = { fuels: ['Petrol', 'Diesel', 'Electric'], transmissions: ['Manual', 'Automatic'] }
type Pair = [string, string]

export default function VehicleEditor({ item, close }: { item: Stock | null; close: (saved?: boolean) => void }) {
  const v = item?.detail || empty
  const [images, setImages] = useState(v.images)
  const [interior, setInterior] = useState(v.interior)
  const [variants, setVariants] = useState<Pair[]>(v.variants.map(row => [row.name, String(row.price || '')]))
  const [specs, setSpecs] = useState(Object.entries(v.specs))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const value = (field: string) => String(form.get(field) || '').trim()
    const lines = (field: string) => value(field).split('\n').map(x => x.trim()).filter(Boolean)
    if (!images.length) return setError('Upload at least one exterior image.')
    if (!form.has('fuels') || !form.has('transmissions')) return setError('Choose fuel and transmission options.')
    for (const pairs of [variants, specs]) {
      const names = new Set(pairs.map(pair => pair[0].trim().toLowerCase()))
      if (names.size !== pairs.length) return setError('Variant and specification names must be unique within each list.')
    }
    const detail: Vehicle = {
      slug: v.slug || value('slug'), name: value('name'), description: value('description'),
      images, interior, specs: Object.fromEntries(specs), colors: lines('colors'), safety: lines('safety'),
      variants: variants.map(([name, price]) => ({ name, price: Number(price) })),
      seats: Number(value('seats')), published: form.has('published'),
      fuels: form.getAll('fuels').map(String), transmissions: form.getAll('transmissions').map(String),
    }
    setPending(true)
    try {
      await api('vehicles', 'POST', { detail, revision: item?.revision || 0 })
      close(true)
    } catch (err) { setError(message(err)); setPending(false) }
  }

  return <form method="post" className={s.editor} onSubmit={save}>
    <h1>{item ? v.name : 'New vehicle'}</h1>
    <div className={s.pair}>
      <label>Model name<input required name="name" maxLength={100} defaultValue={v.name}/></label>
      <label>URL slug<input pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Use lowercase letters, numbers and hyphens" required name="slug" readOnly={!!item} defaultValue={v.slug}/></label>
    </div>
    <label>Description<textarea required rows={3} name="description" defaultValue={v.description} maxLength={3000}/></label>
    <label>Seating capacity<input name="seats" type="number" required min="1" max="100" defaultValue={v.seats}/></label>
    {(['fuels','transmissions'] as const).map(k => <fieldset key={k}>
      <legend>{k === 'fuels' ? 'Fuel' : 'Transmission'}</legend>
      {choices[k].map(value => <label className={s.check} key={value}>
        <input type="checkbox" name={k} value={value} defaultChecked={v[k].includes(value)}/>{value}
      </label>)}
    </fieldset>)}
    <Pairs pricing rows={variants} update={setVariants}/>
    <Pairs rows={specs} update={setSpecs}/>
    <div className={s.pair}>
      <label>Colours · one per line<textarea rows={5} required name="colors" defaultValue={v.colors.join('\n')}/></label>
      <label>Safety · one per line<textarea rows={5} name="safety" defaultValue={v.safety.join('\n')}/></label>
    </div>
    <h2>Photography</h2>
    <p>The first exterior photo becomes the cover. Upload only images approved for public use. JPEG, PNG or WebP up to 8 MB each.</p>
    <Images label="Exterior" paths={images} update={setImages} pending={pending} busy={setPending}/>
    <Images label="Interior" paths={interior} update={setInterior} pending={pending} busy={setPending}/>
    <label className={s.check}><input type="checkbox" name="published" defaultChecked={v.published}/>Publish in showroom</label>
    {error && <p role="alert">{error}</p>}
    <div className={s.row}>
      <button type="button" onClick={() => close()}>Cancel</button>
      <button className={s.primary} disabled={pending}>{pending ? 'Working…' : 'Save vehicle'}</button>
    </div>
  </form>
}

function Pairs({ pricing, rows, update }: { pricing?: boolean; rows: Pair[]; update: (v: Pair[]) => void }) {
  const name = pricing ? 'Variant' : 'Specification'
  function change(i: number, j: number, value: string) {
    const next = rows.slice()
    next[i] = [...rows[i]]
    next[i][j] = value
    update(next)
  }
  return <section>
    <h2>{pricing ? 'Variants and demo pricing' : 'Specifications'}</h2>
    {rows.map(([key, value], i) => <div key={i} className={s.fields}>
      <input required aria-label={name + ' name'} placeholder={name + ' name'} value={key} onChange={e => change(i, 0, e.target.value)}/>
      <input required aria-label={pricing ? 'Price in NPR' : 'Value'} placeholder={pricing ? 'Price in NPR' : 'Value'} type={pricing ? 'number' : 'text'}
        min={pricing ? 1 : undefined} value={value} onChange={e => change(i, 1, e.target.value)}/>
      <button type="button" disabled={pricing && rows.length === 1} aria-label={'Remove ' + name} onClick={() => update(rows.filter((_, j) => j !== i))}><X size={14}/></button>
    </div>)}
    <button type="button" onClick={() => update([...rows, ['', '']])}><Plus size={14}/> Add {name.toLowerCase()}</button>
  </section>
}

function Images({ label, paths, update, pending, busy }: {
  label: string; paths: string[]; update: (v: string[]) => void; pending: boolean; busy: (v: boolean) => void
}) {
  const [error, setError] = useState('')
  async function upload(file?: File) {
    if (!file) return
    setError('')
    busy(true)
    try {
      const result = await api<{ path: string }>('images', 'POST', file)
      update([...paths, result.path])
    } catch (err) { setError(message(err)) }
    finally { busy(false) }
  }
  return <section>
    <h3>{label}</h3>
    <div className={s.gallery}>
      {paths.map((src, i) => <div key={src + i}>
        <img src={src} alt={label + ' ' + (i + 1)}/>
        <div className={s.row}>
          <button type="button" disabled={pending || i === 0} aria-label="Move to first" onClick={() => update([src, ...paths.filter((_, j) => j !== i)])}><ArrowLeft size={14}/></button>
          <button type="button" disabled={pending} aria-label="Remove photo" onClick={() => update(paths.filter((_, j) => j !== i))}><X size={14}/></button>
        </div>
      </div>)}
    </div>
    <label className={s.upload}><Upload size={15}/>Upload {label.toLowerCase()}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={pending} onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }}/>
    </label>
    {error && <p role="alert">{error}</p>}
  </section>
}

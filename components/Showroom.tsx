'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useState, type CSSProperties } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, Download, Plus, Scale, SlidersHorizontal, X } from 'lucide-react'
import { fromPrice, money, palette, type Vehicle } from '@/lib/catalog'
import './showroom.css'

type Props = {
  vehicles: Vehicle[]
  slug?: string
  lead: (type: 'quote' | 'test-drive', slug: string, summary?: string) => void
}

const note = 'Demo prices in NPR. AI illustrations and example colours may differ from the vehicle. Ask about local availability.'
const formatPrice = (v: Vehicle) => 'From ' + money(fromPrice(v))
const link = (cars: Vehicle[]) => '/compare?models=' + cars.map(v => v.slug).join(',')
const getYears = (v: Vehicle) => ({
  'thar-roxx': '2024 AX7L diesel automatic',
  'scorpio-n': 'Z8L diesel automatic',
  'xuv700': 'AX7L petrol automatic',
} as Record<string, string>)[v.slug]

function Select({ label, value, set, options }: { label: string; value: string; set: (s: string) => void; options: string[] }) {
  return <label className="cat-select">
    <select aria-label={label} value={value} onChange={e => set(e.target.value)}>
      <option value="">{label}</option>
      {options.map(s => <option key={s}>{s}</option>)}
    </select><ChevronDown size={14}/>
  </label>
}

export function Showroom({ vehicles }: Props) {
  const [category, setCategory] = useState('All models')
  const [fuel, changeFuel] = useState('')
  const [gear, setGear] = useState('')
  const [seats, setSeats] = useState('')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [expanded, toggle] = useState(false)
  const [compare, setCompare] = useState<Vehicle[]>([])

  function reset() {
    setCategory('All models')
    changeFuel('')
    setGear('')
    setSeats('')
    setMin('')
    setMax('')
  }
  const filters = [fuel, gear, seats, min, max].filter(Boolean).length
  const models = vehicles.filter(v =>
    (category !== 'Electric' || v.fuels.includes('Electric')) &&
    (category !== 'SUV' || v.fuels.some(f => f !== 'Electric')) &&
    (!fuel || v.fuels.includes(fuel)) && (!gear || v.transmissions.includes(gear)) &&
    (!seats || v.seats === parseInt(seats)) &&
    v.variants.some(t => (!min || t.price >= Number(min)) && (!max || t.price <= Number(max))))
  function choose(car: Vehicle) {
    setCompare(current => current.includes(car) ? current.filter(v => v !== car) : [...current, car].slice(0, 3))
  }

  return <section className="catalog">
    <div className="cat-header">
      <h1>Showroom</h1>
      <div className="cat-categories">
        {['All models','SUV','Electric'].map(t => <button key={t} onClick={() => { setCategory(t); changeFuel('') }} aria-pressed={category === t}>{t}</button>)}
      </div>
      <button className="cat-filters-button" onClick={() => toggle(!expanded)} aria-expanded={expanded}>
        <SlidersHorizontal size={16}/>Filters {filters > 0 && '(' + filters + ')'}
      </button>
    </div>
    {expanded && <div className="cat-filters">
      <Select label="Fuel type" value={fuel} set={text => { changeFuel(text); setCategory('All models') }} options={['Petrol','Diesel','Electric']}/>
      <Select label="Transmission" value={gear} set={setGear} options={['Automatic','Manual']}/>
      <Select label="Seats" value={seats} set={setSeats} options={[...new Set(vehicles.map(v => v.seats + ' seats'))]}/>
      <input type="number" aria-label="Minimum price in NPR" min={0} placeholder="Min NPR" value={min} onChange={e => setMin(e.target.value)}/>
      <input type="number" aria-label="Maximum price in NPR" min={0} placeholder="Max NPR" value={max} onChange={e => setMax(e.target.value)}/>
      <button onClick={reset}>Reset</button>
    </div>}
    <div className="cat-caption"><span aria-live="polite">{models.length} {models.length === 1 ? 'model' : 'models'}</span><span>{note}</span></div>
    <div className="cat-grid">
      {models.map((v, i) => {
        const chosen = compare.includes(v)
        return <article key={v.slug}>
          <Link href={'/models/' + v.slug} className="cat-link">
            <div className="cat-image">
              <img src={v.images[0]} alt={v.name} loading={i < 3 ? 'eager' : 'lazy'}/>
              {v.images[1] && <img src={v.images[1]} loading="lazy" alt=""/>}
            </div>
            <div className="cat-meta">{v.fuels.join(' / ')}<i/>{v.transmissions.join(' / ')}<i/>{v.seats} seats</div>
            <h2>{v.name}<ArrowUpRight/></h2>
          </Link>
          <div className="cat-line">
            <span>{formatPrice(v)}</span>
            <button disabled={!chosen && compare.length === 3} aria-pressed={chosen} aria-label={'Compare ' + v.name} onClick={() => choose(v)}>
              {chosen ? <Check size={15}/> : <Plus size={15}/>}Compare
            </button>
          </div>
        </article>
      })}
    </div>
    {models.length === 0 && <div className="cat-empty"><h2>No matching SUVs</h2><button className="btn outline" onClick={reset}>Clear filters</button></div>}
    {compare.length > 0 && <div className="cat-tray">
      <div>{compare.map(v => <button key={v.slug} onClick={() => choose(v)} aria-label={'Remove ' + v.name}>{v.name}<X size={15}/></button>)}</div>
      <Link className="btn" href={link(compare)}><Scale size={16}/> Compare ({compare.length}/3)</Link>
    </div>}
  </section>
}

function Gallery({ car }: { car: Vehicle }) {
  const [inside, setInside] = useState(false)
  const [index, setIndex] = useState(0)
  const images = inside ? car.interior : car.images
  return <div className="cat-gallery">
    <div className="cat-stage">
      <img key={images[index]} src={images[index]} alt={car.name + (inside ? ' interior ' : ' exterior ') + (index + 1)}/>
      {images.length > 1 && <div>
        <button aria-label="Previous image" onClick={() => setIndex((index + images.length - 1) % images.length)}><ArrowLeft size={18}/></button>
        <button aria-label="Next image" onClick={() => setIndex((index + 1) % images.length)}><ArrowRight size={18}/></button>
      </div>}
    </div>
    <div className="cat-gallery-controls">
      <div className="cat-categories">
        <button aria-pressed={!inside} onClick={() => { setInside(false); setIndex(0) }}>Exterior</button>
        {car.interior.length > 0 && <button aria-pressed={inside} onClick={() => { setInside(true); setIndex(0) }}>Interior</button>}
      </div>
      <span aria-live="polite">{String(index + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}</span>
    </div>
    {car.slug === 'thar-roxx' && <Link href="/configure" className="btn outline">Explore in 3D <ArrowUpRight size={17}/></Link>}
  </div>
}

export function Detail(props: Props) {
  const car = props.vehicles.find(v => v.slug === props.slug)
  if (!car) return <section className="catalog cat-empty"><h1>Model unavailable</h1><Link href="/models" className="btn">Showroom</Link></section>
  return <Model key={car.slug} car={car} lead={props.lead}/>
}

function Model({ car, lead }: { car: Vehicle; lead: Props['lead'] }) {
  const [index, setIndex] = useState(0)
  const [colour, setColour] = useState(car.colors[0])
  const trim = car.variants[index]
  const selected = [car.name, trim.name, colour, 'Demo price ' + money(trim.price)].join(' · ')
  return <section className="catalog cat-detail">
    <Link href="/models" className="cat-back"><ArrowLeft size={16}/>Showroom</Link>
    <div className="cat-spread">
      <Gallery car={car}/>
      <div className="cat-info">
        <div className="cat-meta">{car.fuels.join(' / ')}<i/>{car.transmissions.join(' / ')}<i/>{car.seats} seats</div>
        <h1>{car.name}</h1>
        <p>{car.description}</p>
        <div className="cat-variants">
          {car.variants.map((variant, i) => <button key={i} aria-pressed={index === i} onClick={() => setIndex(i)}>
            <span>{variant.name}</span><strong>{money(variant.price)}</strong>
          </button>)}
        </div>
        <div className="cat-colour">Colour preference <strong>{colour}</strong></div>
        <div className="cat-chips">
          {car.colors.map(c => <button aria-label={c} key={c} title={c} aria-pressed={c === colour} onClick={() => setColour(c)}
            style={{ '--paint': palette[c] || '#6d6d6d' } as CSSProperties}>{!palette[c] && c[0]}</button>)}
        </div>
        <div className="cat-actions">
          <button className="btn" onClick={() => lead('quote', car.slug, selected)}>Request a quote <ArrowUpRight size={17}/></button>
          <button className="btn outline" onClick={() => lead('test-drive', car.slug)}>Book a test drive</button>
        </div>
        <p className="cat-fine">{note}</p>
        <div className="cat-resources">
          <a href={'/models/' + car.slug + '/brochure'} download><Download size={16}/>Download brochure</a>
          <Link href={link([car])}><Scale size={16}/>Compare</Link>
        </div>
      </div>
    </div>
    <div className="cat-data">
      <div>
        <h2>Specifications</h2>
        <p>{getYears(car) ? 'Reference model · ' + getYears(car) + '. ' : ''}Specifications and safety features vary by variant.</p>
        {Object.entries(car.specs).map(([key, value]) => <div className="cat-line" key={key}><span>{key}</span><strong>{value}</strong></div>)}
      </div>
      {!!car.safety.length && <div>
        <h2>Safety</h2>
        {car.safety.map(feature => <div className="cat-line" key={feature}><span>{feature}</span><Check size={17}/></div>)}
      </div>}
    </div>
  </section>
}

export function Compare(props: Props) {
  return <Suspense fallback={<section className="catalog"><h1>Compare</h1></section>}><CompareModels {...props}/></Suspense>
}

function CompareModels({ vehicles, lead }: Props) {
  const query = useSearchParams()
  const requested = (query.get('models') || '').split(',').map(s => vehicles.find(v => v.slug === s)).filter((v): v is Vehicle => !!v)
  const selection = requested.length ? [...new Set(requested)].slice(0,3) : vehicles.slice(0,2)
  const [different, setDifferent] = useState(false)
  function replace(index: number, slug: string) {
    const next = selection.slice()
    const vehicle = vehicles.find(v => v.slug === slug)
    if (vehicle) next[index] = vehicle
    else next.splice(index, 1)
    window.history.replaceState(null, '', link(next))
  }
  const specs = [...new Set(selection.flatMap(v => Object.keys(v.specs)))]
  const rows: [string,(v: Vehicle) => string][] = [
    ['Starting price', v => money(fromPrice(v))], ['Seats', v => String(v.seats)], ['Fuel', v => v.fuels.join(' / ')],
    ['Transmission', v => v.transmissions.join(' / ')],
    ...specs.map((s): [string,(v: Vehicle) => string] => [s, v => v.specs[s] || '—']),
    ['Safety highlights', v => v.safety.join(' · ') || '—'], ['Variants', v => v.variants.map(t => t.name).join(' · ')],
  ]
  const available = vehicles.filter(v => !selection.includes(v))
  return <section className="catalog">
    <div className="cat-header">
      <h1>Compare</h1>
      {selection.length < 3 && available.length > 0 && <Select value="" label="Add model" options={available.map(v => v.name)} set={name => replace(selection.length, available.find(v => v.name === name)!.slug)}/>}
      {selection.length > 1 && <label className="cat-toggle"><input type="checkbox" checked={different} onChange={e => setDifferent(e.target.checked)}/>Differences only</label>}
    </div>
    <p className="cat-fine">{note} Figures vary by variant. A dash means no figure is listed.</p>
    <div className="cat-compare" style={{ '--count': selection.length } as CSSProperties}>
      <div className="cat-table">
        {selection.map((v,i) => <div key={v.slug} className="cat-choice">
          <Link href={'/models/' + v.slug}><img src={v.images[0]} alt={v.name}/></Link>
          <label className="cat-select">
            <select aria-label={'Model ' + (i+1)} value={v.slug} onChange={e => replace(i,e.target.value)}>
              {[v,...available].map(option => <option value={option.slug} key={option.slug}>{option.name}</option>)}
            </select><ChevronDown size={15}/>
          </label>
          {selection.length > 1 && <button aria-label={'Remove ' + v.name} onClick={() => replace(i, '')}><X size={17}/></button>}
        </div>)}
      </div>
      {rows.map(([name, read]) => {
        const differs = new Set(selection.map(read)).size > 1
        if (!differs && different && selection.length > 1) return null
        return <div key={name} className="cat-row" data-diff={differs}>
          <strong>{name}</strong>
          <div className="cat-table">{selection.map(v => <span key={v.slug}>{read(v)}</span>)}</div>
        </div>
      })}
      <div className="cat-table">{selection.map(v => <button key={v.slug} className="btn outline" onClick={() => lead('quote', v.slug)}>Get quote</button>)}</div>
    </div>
  </section>
}

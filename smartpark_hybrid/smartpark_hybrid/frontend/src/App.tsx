import { useEffect, useMemo, useState } from 'react'
import { Activity as ActivityIcon, ArrowRight, CalendarDays, CarFront, CheckCircle2, Clock3, Home, LayoutDashboard, MapPin, ParkingCircle, Search, ShieldCheck, SlidersHorizontal, UserRound, Zap } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || ''
type Bay = { bay_code: string; floor: string; status: 'available'|'occupied'|'reserved' }
type Dashboard = { total_slots:number; available:number; occupied:number; reserved:number; floors:{floor:string;total:number;available:number;occupied:number;reserved:number;utilization:number}[] }
type Booking = { reference:string; bay_code:string; customer_name:string; vehicle_number:string; status:string; created_at:string }
type Activity = { id:number; message:string; state:string; source:string; created_at:string }

async function request(path:string, init?:RequestInit) {
  const response = await fetch(`${API}${path}`, { ...init, headers:{'Content-Type':'application/json', ...(init?.headers||{})} })
  const body = await response.json().catch(()=>({detail:'Unexpected server response'}))
  if (!response.ok) throw new Error(body.detail || 'Request failed')
  return body
}
const money = '₹30 / hour'

export default function App() {
  const [page,setPage] = useState('Home')
  const [bays,setBays] = useState<Bay[]>([])
  const [dashboard,setDashboard] = useState<Dashboard|null>(null)
  const [bookings,setBookings] = useState<Booking[]>([])
  const [activity,setActivity] = useState<Activity[]>([])
  const [selected,setSelected] = useState('')
  const [name,setName] = useState('')
  const [vehicle,setVehicle] = useState('')
  const [notice,setNotice] = useState('')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [filter,setFilter] = useState('All')

  async function refresh() {
    try {
      const [d,b,k,a] = await Promise.all([request('/api/dashboard'),request('/api/bays'),request('/api/bookings'),request('/api/activity')])
      setDashboard(d); setBays(b); setBookings(k); setActivity(a)
    } catch(e) { setError(e instanceof Error ? e.message : 'Cannot reach backend') }
  }
  useEffect(()=>{ refresh(); const id=setInterval(refresh,3000); return ()=>clearInterval(id) },[])
  const visibleBays = useMemo(()=>bays.filter(b=>filter==='All'||b.floor===filter),[bays,filter])

  async function book() {
    setError(''); setNotice('')
    if (!selected || !name.trim() || !vehicle.trim()) { setError('Choose an available bay and enter your name and vehicle number.'); return }
    setBusy(true)
    try {
      const result=await request('/api/bookings',{method:'POST',body:JSON.stringify({bay_code:selected,customer_name:name,vehicle_number:vehicle})})
      setNotice(`Booking confirmed! Reference: ${result.reference}`)
      setSelected(''); setName(''); setVehicle(''); setPage('Bookings'); await refresh()
    } catch(e) { setError(e instanceof Error?e.message:'Booking failed'); await refresh() }
    finally { setBusy(false) }
  }
  async function simulate(kind:'arrival'|'departure') {
    setError(''); setNotice('')
    try { const r=await request(`/api/simulation/${kind}`,{method:'POST'}); setNotice(`${r.message}: ${r.bay_code}`); await refresh() }
    catch(e) { setError(e instanceof Error?e.message:'Simulation failed') }
  }

  const nav=[{name:'Home',icon:Home},{name:'Explore',icon:Search},{name:'Bookings',icon:CalendarDays},{name:'Activity',icon:ActivityIcon}]
  const active=dashboard||{total_slots:36,available:12,occupied:15,reserved:9,floors:[]}
  const isAdmin=page==='Admin'

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">P</span><span>SMARTPARK<small>SMART PARKING, SIMPLIFIED</small></span></div>
      <div className="nav-label">WORKSPACE</div>
      {nav.map(n=><button key={n.name} className={`nav-item ${page===n.name?'active':''}`} onClick={()=>setPage(n.name)}><n.icon size={18}/>{n.name}</button>)}
      <div className="sidebar-spacer"/>
      <button className={`nav-item ${isAdmin?'active':''}`} onClick={()=>setPage('Admin')}><ShieldCheck size={18}/>Admin Control Centre</button>
      <div className="sidebar-footer"><span className="status-dot"/> API connection · polling every 3 sec</div>
    </aside>

    <main className="main">
      <header className="topbar"><div><div className="eyebrow">SMARTPARK / {page.toUpperCase()}</div><h1>{page==='Home'?'Good evening, Alex 👋':page==='Admin'?'Admin Control Centre':page==='Explore'?'Explore parking':page==='Bookings'?'Your bookings':'Activity centre'}</h1><p>{page==='Home'?'Find your next parking spot.':page==='Admin'?'Shared parking simulation · 3 floors · 36 bays':'Live parking availability across the facility.'}</p></div><div className="top-actions"><span className="live-pill"><i/> LIVE DEMO</span><div className="avatar"><UserRound size={18}/></div></div></header>

      {notice&&<div className="notice"><CheckCircle2 size={17}/>{notice}<button onClick={()=>setNotice('')}>×</button></div>}
      {error&&<div className="error"><span>{error}</span><button onClick={()=>setError('')}>×</button></div>}

      {page==='Home'&&<div className="page-grid">
        <section className="hero-card"><div className="hero-kicker">YOUR PARKING, MADE EASY</div><h2>Park smarter.<br/>Move easier.</h2><p>Find an available bay and reserve your space in seconds.</p><button className="primary-btn" onClick={()=>setPage('Explore')}>Find a parking slot <ArrowRight size={16}/></button><div className="hero-orbit"><ParkingCircle size={100}/></div></section>
        <section className="stats-row">
          <Metric label="AVAILABLE" value={active.available} tone="green" hint="Ready to book"/>
          <Metric label="OCCUPIED" value={active.occupied} tone="red" hint="Currently in use"/>
          <Metric label="RESERVED" value={active.reserved} tone="amber" hint="Held for drivers"/>
        </section>
        <section className="section-card facility-card"><div className="section-head"><div><h3>Nearby parking</h3><p>Featured facility · Chennai, Tamil Nadu</p></div><span className="open-tag">OPEN 24 HOURS</span></div><div className="facility-content"><div className="facility-art"><ParkingCircle size={43}/><span>SMARTPARK</span></div><div className="facility-info"><h4>Phoenix Marketcity</h4><p><MapPin size={13}/> Velachery, Chennai</p><div className="facility-meta"><span><b>{active.available}</b> spots free</span><strong>{money}</strong></div></div></div><div className="feature-chips"><span><Zap size={13}/> EV charging</span><span>▣ Covered</span><span>◷ 24/7 access</span></div></section>
        <section className="section-card floors-card"><div className="section-head"><div><h3>Live floor overview</h3><p>{active.total_slots} bays across 3 floors</p></div><button className="text-btn" onClick={()=>setPage('Explore')}>View bays <ArrowRight size={14}/></button></div><FloorBars data={active.floors}/></section>
      </div>}

      {page==='Explore'&&<div className="content-stack">
        <section className="section-card"><div className="section-head"><div><h3>Choose your parking bay</h3><p>Tap a green bay to select it for booking.</p></div><SlidersHorizontal size={18}/></div>
          <div className="filter-row">{['All','P1','P2','P3'].map(f=><button key={f} className={filter===f?'filter active-filter':'filter'} onClick={()=>setFilter(f)}>{f==='All'?'All floors':f}</button>)}</div>
          <div className="legend"><span><i className="dot available"/>Available</span><span><i className="dot occupied"/>Occupied</span><span><i className="dot reserved"/>Reserved</span></div>
          {['P1','P2','P3'].filter(f=>filter==='All'||filter===f).map(floor=><div className="floor-section" key={floor}><div className="floor-title"><b>{floor}</b><span>{floor==='P1'?'Ground floor':floor==='P2'?'Level 2':'Level 3'}</span></div><div className="bay-grid">{visibleBays.filter(b=>b.floor===floor).map(b=><button key={b.bay_code} disabled={b.status!=='available'} onClick={()=>setSelected(b.bay_code)} className={`bay ${b.status} ${selected===b.bay_code?'selected':''}`}><CarFront size={17}/><b>{b.bay_code}</b><small>{b.status}</small></button>)}</div></div>)}
        </section>
        <section className="section-card booking-panel"><div className="section-head"><div><h3>Confirm your booking</h3><p>{selected?`Selected bay: ${selected}`:'Select an available bay first.'}</p></div><CalendarDays size={20}/></div><div className="form-grid"><label>Your name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your name"/></label><label>Vehicle number<input value={vehicle} onChange={e=>setVehicle(e.target.value.toUpperCase())} placeholder="TN 00 AB 1234"/></label></div><button className="primary-btn" disabled={busy||!selected} onClick={book}>{busy?'Confirming…':'Confirm booking'} <ArrowRight size={16}/></button></section>
      </div>}

      {page==='Bookings'&&<section className="section-card"><div className="section-head"><div><h3>Booking history</h3><p>Your recent parking reservations.</p></div><CalendarDays size={20}/></div>{bookings.length===0?<Empty text="No bookings yet. Explore parking to reserve your first bay."/>:<div className="table-wrap"><table><thead><tr><th>REFERENCE</th><th>BAY</th><th>DRIVER</th><th>VEHICLE</th><th>STATUS</th></tr></thead><tbody>{bookings.map(b=><tr key={b.reference}><td className="ref">{b.reference}</td><td>{b.bay_code}</td><td>{b.customer_name}</td><td>{b.vehicle_number}</td><td><span className="status-tag reserved-tag">{b.status}</span></td></tr>)}</tbody></table></div>}</section>}

      {page==='Activity'&&<section className="section-card"><div className="section-head"><div><h3>Recent activity</h3><p>Latest changes shared across the parking system.</p></div><ActivityIcon size={20}/></div>{activity.length===0?<Empty text="No activity recorded yet."/>:<div className="activity-list">{activity.map(a=><div className="activity-row" key={a.id}><span className="activity-time">{a.created_at?new Date(a.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'Now'}</span><span className="activity-message">{a.message}</span><span className="status-tag">{a.state}</span></div>)}</div>}</section>}

      {page==='Admin'&&<div className="admin-layout">
        <div className="admin-metrics"><Metric label="TOTAL BAYS" value={active.total_slots} tone="blue" hint="P1 · P2 · P3"/><Metric label="AVAILABLE" value={active.available} tone="green" hint="4 available per floor initially"/><Metric label="OCCUPIED" value={active.occupied} tone="red" hint="Simulated vehicle presence"/><Metric label="RESERVED" value={active.reserved} tone="amber" hint="Active / held bookings"/></div>
        <section className="section-card"><div className="section-head"><div><h3>Floor occupancy</h3><p>12 bays per floor · shared live status</p></div><span className="live-pill"><i/> SYNCED</span></div><FloorBars data={active.floors}/></section>
        <section className="section-card"><div className="section-head"><div><h3>Simulation control</h3><p>Generate software-based parking events for the shared demo environment.</p></div><SlidersHorizontal size={18}/></div><div className="simulation-actions"><button className="success-btn" onClick={()=>simulate('arrival')}>＋ Vehicle arrival</button><button className="primary-btn" onClick={()=>simulate('departure')}>− Vehicle departure</button><button className="light-btn" onClick={refresh}>↻ Refresh data</button></div></section>
        <section className="section-card"><div className="section-head"><div><h3>Recent system activity</h3><p>Events generated by bookings, simulation and vision integration.</p></div><button className="text-btn" onClick={()=>setPage('Activity')}>See all</button></div><div className="activity-list">{activity.slice(0,6).map(a=><div className="activity-row" key={a.id}><span className="activity-time">{a.created_at?new Date(a.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'Now'}</span><span className="activity-message">{a.message}</span><span className="status-tag">{a.state}</span></div>)}</div></section>
      </div>}
      <footer className="footer"><span>SMARTPARK · DEMO ENVIRONMENT</span><span>Live data refreshes every 3 seconds</span></footer>
    </main>
  </div>
}

function Metric({label,value,tone,hint}:{label:string;value:number;tone:string;hint:string}) { return <div className={`metric ${tone}`}><span>{label}</span><strong>{String(value).padStart(2,'0')}</strong><small>{hint}</small></div> }
function Empty({text}:{text:string}) { return <div className="empty"><ParkingCircle size={30}/><p>{text}</p></div> }
function FloorBars({data}:{data:Dashboard['floors']}) {
  if(!data?.length) return <div className="muted">Waiting for live floor data…</div>
  return <div className="floor-bars">{data.map(f=><div className="floor-bar" key={f.floor}><div className="floor-bar-head"><b>{f.floor}</b><span>{f.available} available · {f.occupied} occupied · {f.reserved} reserved</span><strong>{f.utilization}% used</strong></div><div className="stacked-bar"><i className="available" style={{width:`${f.available/f.total*100}%`}}/><i className="occupied" style={{width:`${f.occupied/f.total*100}%`}}/><i className="reserved" style={{width:`${f.reserved/f.total*100}%`}}/></div></div>)}</div>
}

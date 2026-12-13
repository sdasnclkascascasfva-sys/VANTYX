import { useEffect, useMemo, useState } from "react";
import { BarChart3, Search } from "lucide-react";
import { Empty, PageTitle, Stat, Tabs, useApp, Badge } from "../ui";
import { flagOf } from "../lib/merge";
import { bridge } from "../lib/bridge";
import { Award, Flame, Globe2, Trophy } from "lucide-react";

export function Players() {
  const { s, openPlayer } = useApp();
  const [q, setQ] = useState(""), [nation, setNation] = useState("All"), [shown, setShown] = useState(100);
  const nations = useMemo(() => [...new Map(s.snap!.players.filter((p) => p.nationality?.code).map((p) => [p.nationality!.code!, p.nationality!.name])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]))), [s.snap]);
  const list = useMemo(() => s.players.rows.filter((p) => (nation === "All" || p.nationality?.code === nation) && p.name.toLowerCase().includes(q.toLowerCase())), [s.players.rows, q, nation]);
  return <>
    <PageTitle eyebrow="RANKINGS / PLAYERS" title="Player leaderboard" desc="All ranked players imported from Pointercrate, with VANTYX-approved records counted separately." />
    <div className="toolbar"><div className="search"><Search size={16} /><input value={q} onChange={(e) => { setQ(e.target.value); setShown(100); }} placeholder="Search players…" /></div>
      <select value={nation} onChange={(e) => { setNation(e.target.value); setShown(100); }}><option value="All">Worldwide</option>{nations.map(([c, n]) => <option key={c} value={c!}>{n}</option>)}</select></div>
    <div className="panel table-panel"><div className="table-head cols6p"><span>RANK</span><span>PLAYER</span><span>COUNTRY</span><span>COMPLETIONS</span><span>VANTYX</span><span>SCORE</span></div>
      {list.slice(0, shown).map((p) => <button key={p.pcId} className="demon-row cols6p" onClick={() => openPlayer(p.name)}>
        <span className="rank-cell">{p.rank}</span><span className="player-name"><span className="avatar tiny">{p.name[0]}</span><b>{p.name}</b></span>
        <span className="country-cell">{flagOf(p.nationality?.code)} {p.nationality?.name ?? "—"}</span><span>{p.completions}</span><span>{p.vxApproved || "—"}</span><strong>{p.score.toFixed(2)}</strong></button>)}
      {list.length === 0 && <div className="empty-inline">No players found.</div>}
    </div>
    {list.length > shown && <div className="more-row"><button className="outline-btn" onClick={() => setShown(shown + 100)}>Show more ({list.length - shown} left)</button></div>}
    <p className="foot-note">Scores and ranks are Pointercrate's. “Completions” counts approved 100% records on listed demons in the imported data.</p>
  </>;
}

export function Nations() {
  const { s, openPlayer } = useApp();
  const [tab, setTab] = useState("International"), [country, setCountry] = useState(""), [region, setRegion] = useState("");
  const byCountry = useMemo(() => {
    const m = new Map<string, { code: string; name: string; players: number; sum: number }>();
    for (const p of s.snap!.players) { const c = p.nationality; if (!c?.code) continue; const e = m.get(c.code) ?? { code: c.code, name: c.name ?? c.code, players: 0, sum: 0 }; e.players++; e.sum += p.score; m.set(c.code, e); }
    return [...m.values()].sort((a, b) => b.sum - a.sum);
  }, [s.snap]);
  const official = s.snap!.nations;
  const inCountry = useMemo(() => s.players.rows.filter((p) => p.nationality?.code === country), [s.players.rows, country]);
  const regions = useMemo(() => {
    const m = new Map<string, { name: string; players: number; sum: number }>();
    for (const p of inCountry) { const r = p.nationality?.subdivision; if (!r?.name) continue; const e = m.get(r.name) ?? { name: r.name, players: 0, sum: 0 }; e.players++; e.sum += p.score; m.set(r.name, e); }
    return [...m.values()].sort((a, b) => b.sum - a.sum);
  }, [inCountry]);
  const regionPlayers = inCountry.filter((p) => p.nationality?.subdivision?.name === region);
  return <>
    <PageTitle eyebrow="RANKINGS / REGIONS" title="Nations" desc="International, country and state/region rankings built from Pointercrate player data." />
    <Tabs items={["International", "Countries", "Regions"]} value={tab} onChange={setTab} />
    {tab === "International" && <>
      <div className="nation-grid">{(official.length ? official.map((n) => ({ code: n.code, name: n.name, label: n.score.toFixed(2), sub: `Pointercrate nation rank #${n.rank}`, key: n.code })) : byCountry.map((n, i) => ({ code: n.code, name: n.name, label: n.sum.toFixed(0), sub: `${n.players} players · combined score`, key: n.code }))).slice(0, 60).map((n) =>
        <button className="nation-card" key={n.key} onClick={() => { setCountry(n.code ?? ""); setTab("Countries"); }}><span className="flag">{flagOf(n.code)}</span><div><b>{n.name}</b><span>{n.sub}</span></div><strong>{n.label}<small>PTS</small></strong></button>)}</div>
    </>}
    {tab !== "International" && <div className="toolbar"><select value={country} onChange={(e) => { setCountry(e.target.value); setRegion(""); }}><option value="">Select a country…</option>{byCountry.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
      {tab === "Regions" && <select value={region} onChange={(e) => setRegion(e.target.value)} disabled={!regions.length}><option value="">{regions.length ? "Select a state / region…" : "No regions available"}</option>{regions.map((r) => <option key={r.name}>{r.name}</option>)}</select>}</div>}
    {tab === "Countries" && (country ? <PlayerList players={inCountry} onPick={openPlayer} /> : <Empty icon={Globe2} title="Choose a country" text="See every ranked player from that country." />)}
    {tab === "Regions" && (!country ? <Empty icon={Globe2} title="Choose a country first" text="Regions come from the subdivision Pointercrate lists for each player." /> :
      region ? <PlayerList players={regionPlayers} onPick={openPlayer} /> :
        regions.length ? <div className="nation-grid">{regions.slice(0, 80).map((r) => <button className="nation-card" key={r.name} onClick={() => setRegion(r.name)}><div><b>{r.name}</b><span>{r.players} players</span></div><strong>{r.sum.toFixed(0)}<small>COMBINED</small></strong></button>)}</div>
          : <Empty icon={Globe2} title="No regional data" text="Pointercrate has no subdivision data for this country's players." />)}
  </>;
}
function PlayerList({ players, onPick }: { players: ReturnType<typeof useApp>["s"]["players"]["rows"]; onPick: (n: string) => void }) {
  return <div className="panel table-panel"><div className="table-head cols6p"><span>#</span><span>PLAYER</span><span>REGION</span><span>COMPLETIONS</span><span>WORLD</span><span>SCORE</span></div>
    {players.slice(0, 200).map((p, i) => <button key={p.pcId} className="demon-row cols6p" onClick={() => onPick(p.name)}><span className="rank-cell">{i + 1}</span><span className="player-name"><span className="avatar tiny">{p.name[0]}</span><b>{p.name}</b></span><span className="country-cell">{p.nationality?.subdivision?.name ?? "—"}</span><span>{p.completions}</span><span>#{p.rank}</span><strong>{p.score.toFixed(2)}</strong></button>)}</div>;
}

export function StatsViewer({ initial }: { initial?: string }) {
  const { s, openDemon } = useApp();
  const [mode,setMode]=useState<'Individual'|'Nations'>('Individual');
  const [q,setQ]=useState(initial??''),[sel,setSel]=useState(initial??'');
  const [sort,setSort]=useState('Alphabetical'),[continent,setContinent]=useState('All'),[showSubs,setShowSubs]=useState(false),[country,setCountry]=useState('');
  const [detail,setDetail]=useState<any>(null),[loading,setLoading]=useState(false);
  useEffect(()=>{if(initial){setQ(initial);setSel(initial);setMode('Individual');}},[initial]);
  const continents:Record<string,string[]>={
    'North America':['US','CA','MX','GT','BZ','SV','HN','NI','CR','PA','CU','JM','HT','DO','PR','BS','BB','TT'],
    'South America':['AR','BO','BR','CL','CO','EC','GY','PY','PE','SR','UY','VE'],
    Europe:['AL','AD','AT','BY','BE','BA','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT','XK','LV','LI','LT','LU','MT','MD','MC','ME','NL','MK','NO','PL','PT','RO','RU','SM','RS','SK','SI','ES','SE','CH','TR','UA','GB'],
    Asia:['AF','AM','AZ','BH','BD','BT','BN','KH','CN','GE','IN','ID','IR','IQ','IL','JP','JO','KZ','KW','KG','LA','LB','MY','MV','MN','MM','NP','KP','KR','OM','PK','PS','PH','QA','SA','SG','LK','SY','TW','TJ','TH','TL','TM','AE','UZ','VN','YE'],
    Africa:['DZ','AO','BJ','BW','BF','BI','CV','CM','CF','TD','KM','CG','CD','CI','DJ','EG','GQ','ER','SZ','ET','GA','GM','GH','GN','GW','KE','LS','LR','LY','MG','MW','ML','MR','MU','MA','MZ','NA','NE','NG','RW','ST','SN','SC','SL','SO','ZA','SS','SD','TZ','TG','TN','UG','ZM','ZW'],
    Oceania:['AU','FJ','KI','MH','FM','NR','NZ','PW','PG','WS','SB','TO','TV','VU']};
  const players=useMemo(()=>s.players.rows.filter(x=>{const c=x.nationality?.code?.toUpperCase()??'';return(continent==='All'||(continents[continent]??[]).includes(c))&&(!q||x.name.toLowerCase().includes(q.toLowerCase()));}).sort((a,b)=>a.rank-b.rank),[s.players.rows,q,continent]);
  const nations=useMemo(()=>{const m=new Map<string,{code:string;name:string;players:number;score:number;completions:number}>();for(const x of s.players.rows){const n=x.nationality;if(!n?.code)continue;const code=n.code.toUpperCase();if(continent!=='All'&&!(continents[continent]??[]).includes(code))continue;const v=m.get(code)??{code,name:n.name??code,players:0,score:0,completions:0};v.players++;v.score+=x.score;v.completions+=x.completions;m.set(code,v);}return[...m.values()].sort((a,b)=>b.score-a.score);},[s.players.rows,continent]);
  const p=sel?s.players.byName.get(sel.toLowerCase()):undefined;
  useEffect(()=>{setDetail(null);if(p&&bridge()){setLoading(true);bridge()!.playerDetail(p.pcId).then(r=>setDetail(r.ok?r.data:null)).finally(()=>setLoading(false));}},[p?.pcId]);
  const mine=p?s.demons.filter(d=>d.records.some(r=>r.playerName.toLowerCase()===p.name.toLowerCase()&&r.progress===100)):[];
  const verified=s.demons.filter(d=>p&&d.verifier.toLowerCase()===p.name.toLowerCase());
  const orderedMine=[...mine].sort((a,b)=>sort==='Alphabetical'?a.name.localeCompare(b.name):a.position-b.position);
  const progress:( {name:string;progress:number} )[]=(detail?.records??[]).filter((r:any)=>r.progress<100).map((r:any)=>({name:r.demon?.name??'?',progress:r.progress})).sort((a:any,b:any)=>b.progress-a.progress);
  const countryPlayers=country?s.players.rows.filter(x=>x.nationality?.code?.toUpperCase()===country):[];
  const subdivisions=[...new Set(countryPlayers.map(x=>x.nationality?.subdivision?.name).filter((x):x is string=>!!x))].sort();
  return <>
    <PageTitle eyebrow="ANALYTICS / PLAYER DATA" title="Stats viewer" desc="Explore ranked players and national statistics from the imported Pointercrate data."/>
    <div className="stats-viewer-tabs"><button className={mode==='Individual'?'active':''} onClick={()=>setMode('Individual')}>Individual</button><button className={mode==='Nations'?'active':''} onClick={()=>setMode('Nations')}>Nations</button></div>
    <WorldMap nationCount={nations.length} playerCount={s.players.rows.length}/>
    <div className="stats-viewer-shell"><section className="stats-viewer-main">
      {mode==='Individual'?<><div className="stats-viewer-heading"><h2>Stats Viewer - International</h2><span>{players.length.toLocaleString()} players</span></div><div className="stats-viewer-workspace">
        <div className="stats-player-browser"><div className="search stats-player-search"><Search size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Enter to search..."/>{q&&<button onClick={()=>{setQ('');setSel('');}}>×</button>}</div><div className="stats-player-list">{players.slice(0,500).map(x=><button key={x.pcId} className={sel===x.name?'selected':''} onClick={()=>setSel(x.name)}><span>{flagOf(x.nationality?.code)}</span><b>#{x.rank}</b><span className="stats-player-country">{x.name}</span><small>{x.score.toFixed(2)}</small></button>)}{!players.length&&<p className="muted-p">No players match these filters.</p>}</div></div>
        <div className="stats-player-detail">{!p?<div className="stats-player-placeholder">Click on a player's name on the left to get started!</div>:<><div className="stats-selected-player"><div className="avatar huge">{p.name[0]}</div><div><h2>{p.name}</h2><p>{flagOf(p.nationality?.code)} {p.nationality?.name??'Unknown nation'}{p.nationality?.subdivision?.name?` · ${p.nationality.subdivision.name}`:''}</p><div className="profile-tags"><span>WORLD #{p.rank}</span><span>POINTERCRATE DATA</span></div></div></div>
          <div className="stats-grid"><Stat icon={Trophy} label="WORLD RANK" value={'#'+p.rank}/><Stat icon={Award} label="SCORE" value={p.score.toFixed(2)}/><Stat icon={Flame} label="COMPLETIONS" value={mine.length} change={p.vxApproved?`${p.vxApproved} approved on VANTYX`:undefined}/><Stat icon={Globe2} label="HARDEST" value={p.hardest?'#'+p.hardest.position:'—'} change={p.hardest?.name}/></div>
          <div className="stats-detail-columns"><div className="panel"><h3>Completions ({mine.length})</h3><div className="chip-list">{orderedMine.slice(0,120).map(d=><button key={d.key} className="chip" onClick={()=>openDemon(d.key)}>#{d.position} {d.name}</button>)}{!mine.length&&<span className="muted-p">None found in the imported list.</span>}</div></div><div className="panel"><h3>Verifications ({verified.length})</h3><div className="chip-list">{verified.map(d=><button key={d.key} className="chip" onClick={()=>openDemon(d.key)}>#{d.position} {d.name}</button>)}{!verified.length&&<span className="muted-p">None.</span>}</div><h3 style={{marginTop:16}}>Progress {loading&&<Badge>loading…</Badge>}</h3><div className="chip-list">{progress.slice(0,40).map((r,i)=><span key={i} className="chip static">{r.name} · {r.progress}%</span>)}{!progress.length&&!loading&&<span className="muted-p">{detail?'No progress records.':'Live detail unavailable (offline).'}</span>}</div></div></div></>}</div>
      </div></>:<><div className="stats-viewer-heading"><h2>Stats Viewer - Nations</h2><span>{nations.length} countries</span></div><div className="stats-nation-grid">{nations.map((n,i)=><button key={n.code} className={'stats-nation-row '+(country===n.code?'selected':'')} onClick={()=>setCountry(n.code)}><b>#{i+1}</b><span className="nation-flag">{flagOf(n.code)}</span><span className="nation-name"><strong>{n.name}</strong><small>{n.players} ranked players</small></span><span className="nation-score">{n.score.toFixed(2)}<small>POINTS</small></span></button>)}</div>{country&&<div className="stats-country-detail panel"><h3>{flagOf(country)} {nations.find(n=>n.code===country)?.name??country}</h3><p>{countryPlayers.length} ranked players · {countryPlayers.reduce((v,x)=>v+x.completions,0)} listed completions</p><button className="outline-btn" onClick={()=>{setMode('Individual');setContinent('All');setQ('');}}>View players</button>{showSubs&&<div className="stats-subdivision-list"><b>Available subdivisions</b>{subdivisions.length?subdivisions.map(x=><span key={x}>{x}</span>):<small>No subdivision data supplied.</small>}</div>}</div>}</>}
    </section><aside className="stats-viewer-filters"><div className="stats-filter-card"><h3>Demon Sorting</h3><p>The order in which completed demons should be listed</p><select value={sort} onChange={e=>setSort(e.target.value)}><option>Alphabetical</option><option>Position</option></select></div><div className="stats-filter-card"><h3>Continent</h3><p>Select a continent below to focus the stats viewer to that continent. Select 'All' to reset selection.</p><select value={continent} onChange={e=>setContinent(e.target.value)}><option>All</option>{Object.keys(continents).map(x=><option key={x}>{x}</option>)}</select></div><div className="stats-filter-card"><h3>Show Subdivisions</h3><p>Show state and regional breakdowns when Pointercrate supplies them.</p><label className="stats-toggle"><input type="checkbox" checked={showSubs} onChange={e=>setShowSubs(e.target.checked)}/><span>{showSubs?'Enabled':'Disabled'}</span></label></div>{mode==='Nations'&&<div className="stats-filter-card"><h3>Selected nation</h3><select value={country} onChange={e=>setCountry(e.target.value)}><option value="">Choose a country…</option>{nations.map(n=><option key={n.code} value={n.code}>{n.name}</option>)}</select></div>}</aside></div>
    <p className="foot-note">Player ranks and scores come from the imported Pointercrate snapshot. Country totals are calculated from players in that snapshot. The map is a stylized geographic overview, not a country-by-country boundary or score map.</p>
  </>;
}
function WorldMap({nationCount,playerCount}:{nationCount:number;playerCount:number}) { return <div className="stats-world-map"><div className="stats-map-caption"><Globe2 size={14}/> INTERNATIONAL PLAYER DISTRIBUTION <span>{nationCount} nations · {playerCount.toLocaleString()} players</span></div><svg viewBox="0 0 1200 330" role="img" aria-label="Stylized world map overview"><defs><linearGradient id="mapLand" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stopColor="#b8d7e8"/><stop offset="100%" stopColor="#dce5eb"/></linearGradient></defs><g fill="url(#mapLand)" stroke="#fff" strokeWidth="2" strokeLinejoin="round"><path d="M65 75L125 34 208 44 254 26 320 53 344 98 313 132 286 149 274 193 236 209 213 258 174 250 154 211 116 198 93 157 53 132Z"/><path d="M265 214L304 225 331 266 318 308 294 327 279 291 259 263Z"/><path d="M515 79L553 54 593 58 612 83 598 110 570 117 550 102Z"/><path d="M550 125L612 113 654 132 667 180 642 236 610 280 578 254 563 211 534 177Z"/><path d="M614 70L665 43 728 50 763 36 825 59 867 83 911 75 959 96 1014 91 1076 120 1090 161 1050 178 1017 158 983 183 942 166 911 191 868 171 836 184 801 154 767 162 733 136 698 151 671 120 635 111Z"/><path d="M950 223L987 207 1033 221 1058 250 1041 276 1005 287 972 266Z"/><path d="M1070 274L1101 266 1126 282 1118 302 1084 307Z"/><path d="M421 55L446 43 467 53 460 75 438 81Z"/></g><g fill="none" stroke="#fff" strokeWidth="1.3" opacity=".9"><path d="M90 82L150 198M150 58L203 249M220 48L240 204M275 54L263 180M570 125L605 250M608 130L650 194M675 70L720 145M740 48L770 150M820 65L842 174M900 91L910 175M970 100L986 170"/><path d="M55 142L300 143M100 190L275 190M550 165L660 165M575 210L650 210M680 112L1040 112M740 145L1000 145"/></g></svg></div>; }

import {useState} from "react";
import "./cafe.css";

const digits = {
  0:["01110","10001","10001","10001","10001","10001","01110"],
  1:["00100","01100","00100","00100","00100","00100","01110"],
  2:["01110","10001","00001","00010","00100","01000","11111"],
  3:["11110","00001","00001","01110","00001","00001","11110"],
  4:["00010","00110","01010","10010","11111","00010","00010"],
  5:["11111","10000","10000","11110","00001","00001","11110"],
  6:["01110","10000","10000","11110","10001","10001","01110"],
  7:["11111","00001","00010","00100","01000","01000","01000"],
  8:["01110","10001","10001","01110","10001","10001","01110"],
  9:["01110","10001","10001","01111","00001","00001","01110"],
  ",":["00","00","00","00","00","01","01","10"],
  "$":["00100","01111","10100","01110","00101","11110","00100"],
};

function Matrix({cents}) {
  const whole = Math.floor(cents/100).toString();
  const amount = whole + "," + String(cents%100).padStart(2,"0") + "$";
  let width = 0;
  const dots = [...amount].map((char,i) => {
    if(char === "$") width += 1;
    const rows = digits[char];
    const x = width;
    const scale = char === "$" ? .64 : 1;
    width += (rows[0].length * scale + 1);
    return <g key={i} transform={`translate(${x} ${char === "$" ? .1 : 0}) scale(${scale})`}>
      {rows.map((row,y)=>[...row].map((bit,j)=>bit==="1" &&
        <rect key={j} x={j} y={y} width=".89" height=".89" rx=".2"/>))}
    </g>;
  });
  return <svg aria-hidden="true" className="matrix" viewBox={`0 0 ${width-1} 8`} preserveAspectRatio="xMaxYMid meet" fill="currentColor">{dots}</svg>;
}

const paths = {
  reset:"M3 11a9 9 0 1 1 2.2 7M3 4v7h7",
  arrow:"M3 12h17m-7-7 7 7-7 7",
  billet:"M2 5h20v14H2z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 12h.1m13.8 0h.1",
  piece:"M16 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0M10 19a7 7 0 1 0 9-10M9 7v4",
  rouleau:"M4 7a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 7v10c0 4 16 4 16 0V7M4 12c0 4 16 4 16 0",
  plus:"M5 12h14M12 5v14",minus:"M5 12h14",
  close:"M6 6l12 12M18 6 6 18",
};
export function Glyph({name}) {
  return <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"><path d={paths[name]}/></svg>;
}

const bills = {50:"#ff8b83",20:"#8bdba3",10:"#c2adfa",5:"#89c6ff"};
export function CashArt({d}) {
  const value = d.label.split(" ")[1].replace("$","");
  if(d.type==="billet") return <svg className="banknote" viewBox="0 0 64 36" aria-hidden="true" style={{color:bills[value]}}>
    <rect width="64" height="36" rx="4" fill="currentColor"/>
    <rect x="2" y="2" width="60" height="32" rx="2" stroke="#0004" fill="none"/>
    {Array.from({length:18},(_,i)=><ellipse key={i} cx="40" cy="18" rx="17" ry="7" transform={`rotate(${10*i} 40 18)`} stroke="#000" strokeOpacity=".19" fill="none" strokeWidth=".45"/>)}
    <path fill="#fff9" d="M47 0h7v36h-7z"/>
    <path fill="#fff7" d="M0 24Q25 3 64 20V32Q40 8 0 34Z"/>
    <path fill="#18212a" d="m49 10 1.5 3 2-1-1 5 3-2 .5 2 2-.5-1 3 1 1-5 2 .5 1.5-3-1v3h-1v-3l-3 1 .5-1.5-5-2 1-1-1-3 2 .5 .5-2 3 2-1-5 2 1Z"/>
    <text x="6" y="25" fontSize="21" fontFamily="Helvetica Neue,Arial,sans-serif" fontWeight="900" letterSpacing="-1.2" fill="#12161b">{value}</text>
  </svg>;
  return <span aria-hidden="true" className={`specimen ${d.type} v${d.coinValue}`}><b>{value}</b></span>;
}

const groups = {billet:"Billets",piece:"Pièces",rouleau:"Rouleaux"};
export function Counter({denoms, quantities, change, total, target, fmt, calculate, reset, busy}) {
  const [tab,setTab] = useState("billet");
  const rows = denoms.filter(d=>d.type===tab).reverse();
  const subtotal = rows.reduce((s,d)=>s+d.value*(quantities[d.label]||0),0);
  const full = total>=target;
  return <>
    <div className="bezel">
      <div className="lcd">
        <div className="lcd-top"><span>Total en caisse</span><span>CAD</span></div>
        <output aria-live="polite" aria-label="Total en caisse"><span className="reader">{fmt(total)}</span><Matrix cents={total}/></output>
        <div className="meter" aria-hidden="true"><div style={{width:Math.min(100,total/target*100)+"%"}}/></div>
        <div className="lcd-bottom"><span>Objectif {target/100} $</span><span>{full?"Atteint ✓":Math.floor(total/target*100)+" %"}</span></div>
      </div>
    </div>
    <div className="modes" role="group" aria-label="Type de monnaie">
      {Object.entries(groups).map(([key,label])=><button key={key} onClick={()=>setTab(key)} aria-pressed={tab===key}>
        <Glyph name={key}/>{label}
      </button>)}
    </div>
    <div className="strip"><span>{groups[tab]}</span><i/><strong>{fmt(subtotal)}</strong></div>
    <div key={tab} className="trays fade-in">
      {rows.map(d=>{
        const count = quantities[d.label]||0;
        const update = val=>change(d.label,val||"");
        return <div className="tray" key={d.label} data-used={!!count}>
          <CashArt d={d}/>
          <div className="price"><b>{d.label.split(" ")[1].replace(/([¢$])/," $1")}</b>
            <small>{d.rouleauQty && !count ? d.rouleauQty+" × "+fmt(d.coinValue) : fmt(count*d.value)}</small>
          </div>
          <div className="stepper">
            <button aria-label={"Retirer un élément · "+d.label} disabled={!count} onClick={()=>update(count-1)}><Glyph name="minus"/></button>
            <input inputMode="numeric" pattern="[0-9]*" aria-label={"Quantité — "+d.label} value={count||""} placeholder="0"
              onFocus={e=>e.target.select()} onKeyDown={e=>{if(e.key==="Enter")e.target.blur()}}
              onChange={e=>{if(/^\d{0,9}$/.test(e.target.value))update(Number(e.target.value))}}/>
            <button aria-label={"Ajouter un élément · "+d.label} onClick={()=>update(count+1)}><Glyph name="plus"/></button>
          </div>
        </div>;
      })}
    </div>
    <div className="controls">
      <button aria-label="Réinitialiser" onClick={reset}><Glyph name="reset"/></button>
      <button disabled={!total||busy} onClick={calculate}>{busy?"Enregistrement…":"Calculer"}<Glyph name="arrow"/></button>
    </div>
  </>;
}

import { useId } from "react";
import "./cafe.css";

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

const noteColors = {
  50: ["#ee706b","#ffcead","#882436"],
  20: ["#65c586","#dbf2ac","#145b48"],
  10: ["#a98adb","#f7d0ed","#533483"],
  5: ["#66b7f3","#cceeee","#16538a"],
};

function Banknote({value}) {
  const id = useId();
  const [base,paper,ink] = noteColors[value];
  const fill = key => "url(#"+id+key+")";
  return <svg className="banknote" viewBox="0 0 128 68" aria-hidden="true">
    <defs>
      <linearGradient id={id+"paper"} x2="1" y2=".4">
        <stop stopColor={base}/><stop offset=".32" stopColor={paper}/>
        <stop offset=".7" stopColor={base}/><stop offset="1" stopColor={paper}/>
      </linearGradient>
      <linearGradient id={id+"foil"} x2=".3" y2="1">
        {["#526687","#c8fbff","#fff2cb","#9c94ca","#e3fcff","#637994","#ffeed1"].map((color,i)=>
          <stop key={color} offset={i/6} stopColor={color}/>)}
      </linearGradient>
      <pattern id={id+"lines"} width="4" height="4" patternUnits="userSpaceOnUse">
        <path d="M0 4L4 0" stroke={ink} strokeWidth=".9" opacity=".5"/>
      </pattern>
    </defs>
    <rect width="128" height="68" rx="6" fill={fill("paper")}/>
    <path fill={ink} opacity=".18" d="M0 9Q30 25 44 0H8Q0 0 0 9M0 44Q28 66 58 39L85 68H6Q0 68 0 62Z"/>
    {Array.from({length:13},(_,i)=><path key={i} d={`M1 ${42+i}Q30 ${85-i} 58 ${31+i}T127 ${23+i}`} stroke={ink} strokeWidth=".7" opacity=".46" fill="none"/>)}
    <g transform="translate(43 1)" fill={ink}>
      <path d="M-3 66Q-2 53 13 50L20 45 20 35H39L38 46 48 51Q59 53 62 66" />
      <path d="M16 47L25 66H37L41 47 30 54Z" fill={paper}/>
      <path d="M25 53L34 53 31 58 34 66H25L28 58Z"/>
      <path d="M15 17Q14 6 29 6T43 23L41 34Q38 47 28 48Q20 47 16 36L13 29Z" fill={paper} stroke={ink} strokeWidth="2"/>
      <path d="M28 12L40 18 42 30Q40 46 28 47L24 42 29 40 32 32 27 29Z" fill={fill("lines")}/>
      <path d="M14 31Q7 19 16 9Q23 0 37 5Q50 8 43 31L39 17 34 12Q27 18 17 16Z"/>
      {value==="20" && <path d="M15 14Q4 12 10 28L6 41 18 45 14 26M42 15Q51 19 48 34L52 45 39 46 43 27"/>}
      {value==="10" && <path d="M14 15Q6 7 17 6Q15 1 25 3Q37-4 42 6Q52 5 46 20L34 12Z"/>}
      {value==="5" && <path fill={paper} opacity=".8" d="M14 19Q17 2 36 9L26 11 20 15Z"/>}
      <path d="M16 23L22 21 26 24 20 24ZM29 23L35 20 40 23 34 23ZM20 25h4v2h-4zM31 24h5v2h-5zM27 25L24 34 29 33 26 32ZM21 38L29 36 34 37 27 39Z"/>
      {value==="50" && <path d="M19 36Q26 31 36 36L32 38 26 36 21 39Z"/>}
    </g>
    <path d="M97 1H115V66H97L94 59 98 51 94 43 98 32 94 23 98 12Z" fill={fill("foil")} stroke="#fff" strokeWidth="1.2"/>
    <path d="M105 6L109 15 113 12 111 22 117 19 115 26 117 28 107 32 106 38H104L103 32 94 28 96 26 93 19 100 22 98 12 102 15Z" fill={ink}/>
    <path d="M105 38L101 47V64H110V47Z" fill="#394758"/><circle cx="105.5" cy="50" r="2.6" fill="#fff8ce"/>
    <path d="M120 3V65" stroke={ink} strokeWidth="4" opacity=".46"/>
    <text x="24" y="40" textAnchor="middle" fontFamily="Helvetica Neue,Arial,sans-serif" fontSize="35" letterSpacing="-2" fontWeight="900" fill="#121b26">{value}</text>
    <text x="7" y="60" fontFamily="Georgia,serif" fontSize="11" fontWeight="bold" fill={ink}>Canada</text>
    <rect x="1" y="1" width="126" height="66" rx="5" stroke="#ffffff80" strokeWidth="2" fill="none"/>
  </svg>;
}

export function CashArt({d}) {
  const value = d.label.split(" ")[1].replace("$","");
  if(d.type==="billet") return <Banknote value={value}/>;
  return <span aria-hidden="true" className={`specimen ${d.type} v${d.coinValue}`}><b>{value}</b></span>;
}

const groups = {billet:"Billets",piece:"Pièces",rouleau:"Rouleaux"};
export function Counter({denoms, quantities, change, total, target, fmt, calculate, reset, busy}) {
  const full = total>=target;
  const [dollars, fraction] = fmt(total).split(",");
  return <>
    <section className="balance">
      <div>Total en caisse</div>
      <output aria-live="polite" aria-label="Total en caisse"
        style={{"--fit": (155 / (Math.max(4,dollars.length) + 3)) + "cqw"}}>
        {dollars}<span>,{fraction}</span>
      </output>
      <div className="goal" data-full={full}>
        <span>Objectif {target/100} $</span>
        <strong>{full ? "Objectif atteint" : total ? "Encore "+fmt(target-total) : "0 %"}</strong>
      </div>
      <div className="meter" aria-hidden="true"><div style={{width:Math.min(100,total/target*100)+"%"}}/></div>
    </section>
    <div className="cash-list" role="region" aria-label="Comptage par catégorie" tabIndex={0}>
      {Object.entries(groups).map(([type,label])=>{
        const rows = denoms.filter(d=>d.type===type).reverse();
        const subtotal = rows.reduce((sum,d)=>sum+d.value*(quantities[d.label]||0),0);
        return <section key={type} aria-labelledby={type}>
          <h2 className="category" id={type}>
            {label}
            <strong>{fmt(subtotal)}</strong>
          </h2>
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
        </section>;
      })}
    </div>
    <div className="controls">
      <button aria-label="Réinitialiser" onClick={reset}><Glyph name="reset"/></button>
      <button disabled={!total||busy} onClick={calculate}>{busy?"Enregistrement…":"Calculer"}<Glyph name="arrow"/></button>
    </div>
  </>;
}

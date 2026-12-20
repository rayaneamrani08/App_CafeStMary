import {Counter, Glyph, CashArt} from "./Counter";
import { useState, useEffect, useCallback, useContext, createContext, useRef } from "react";

/* ------------------------------------------------------------------ */
/* Data & helpers                                                      */
/* ------------------------------------------------------------------ */

const DENOMINATIONS = [
  { label: "Pièce 5¢",    value: 5,    type: "piece",   coinValue: 5 },
  { label: "Pièce 10¢",   value: 10,   type: "piece",   coinValue: 10 },
  { label: "Pièce 25¢",   value: 25,   type: "piece",   coinValue: 25 },
  { label: "Pièce 1$",    value: 100,  type: "piece",   coinValue: 100 },
  { label: "Pièce 2$",    value: 200,  type: "piece",   coinValue: 200 },
  { label: "Rouleau 5¢",  value: 200,  type: "rouleau", coinValue: 5,   rouleauQty: 40 },
  { label: "Rouleau 10¢", value: 500,  type: "rouleau", coinValue: 10,  rouleauQty: 50 },
  { label: "Rouleau 25¢", value: 1000, type: "rouleau", coinValue: 25,  rouleauQty: 40 },
  { label: "Rouleau 1$",  value: 2500, type: "rouleau", coinValue: 100, rouleauQty: 25 },
  { label: "Rouleau 2$",  value: 5000, type: "rouleau", coinValue: 200, rouleauQty: 25 },
  { label: "Billet 5$",   value: 500,  type: "billet" },
  { label: "Billet 10$",  value: 1000, type: "billet" },
  { label: "Billet 20$",  value: 2000, type: "billet" },
  { label: "Billet 50$",  value: 5000, type: "billet" },
];

const FLOAT_TARGET = 30000;

function fmt(cents) {
  return (cents / 100).toLocaleString("fr-CA", { style: "currency", currency: "CAD" });
}

function fmtDateTime(iso) {
  return new Date(iso).toLocaleString("fr-CA", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const LS_KEYS = {
  theme: "csm_theme_v1",
  palette: "csm_palette_v1",
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw != null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — ignore */
  }
}

async function appendCashHistory(entry) {
  const res = await fetch("/api/cash-history", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
  });
  if (!res.ok) throw new Error("Échec de l'enregistrement du comptage.");
}

function computeFloat(quantities) {
  const floatAlloc = {};
  const depotAlloc = {};
  for (const d of DENOMINATIONS) {
    if (d.type === "rouleau") {
      floatAlloc[d.label] = quantities[d.label] || 0;
      depotAlloc[d.label] = 0;
    } else {
      floatAlloc[d.label] = 0;
      depotAlloc[d.label] = quantities[d.label] || 0;
    }
  }
  const rouleauTotal = DENOMINATIONS.filter(d => d.type === "rouleau")
    .reduce((sum, d) => sum + floatAlloc[d.label] * d.value, 0);
  let remaining = FLOAT_TARGET - rouleauTotal;
  const nonRouleau = DENOMINATIONS.filter(d => d.type !== "rouleau");
  for (const d of nonRouleau) {
    if (remaining <= 0) break;
    const available = depotAlloc[d.label];
    const use = Math.min(available, Math.floor(remaining / d.value));
    floatAlloc[d.label] += use;
    depotAlloc[d.label] -= use;
    remaining -= use * d.value;
  }
  if (remaining === 0) return { floatAlloc, depotAlloc };
  for (const d of nonRouleau) {
    if (remaining <= 0) break;
    if (depotAlloc[d.label] === 0) continue;
    if (d.value < remaining) continue;
    floatAlloc[d.label] += 1;
    depotAlloc[d.label] -= 1;
    remaining -= d.value;
    break;
  }
  if (remaining < 0) {
    let overshoot = -remaining;
    for (const d of [...nonRouleau].reverse()) {
      if (overshoot <= 0) break;
      const canGiveBack = Math.min(floatAlloc[d.label], Math.floor(overshoot / d.value));
      floatAlloc[d.label] -= canGiveBack;
      depotAlloc[d.label] += canGiveBack;
      overshoot -= canGiveBack * d.value;
    }
  }
  return { floatAlloc, depotAlloc };
}

/* ------------------------------------------------------------------ */
/* Theme                                                                */
/* ------------------------------------------------------------------ */

const palettes = {
  midnight: {
    label:"Bleu nuit", glow:"#345f89", shade:"#162b4a",
    dark: ["#080e19","#101925","#192432","#273545","#9ad5ff","#bfc8d6","#81e3cb"],
    light:["#edf4fc","#ffffff","#e7eef8","#d7e1ef","#1156ca","#53627b","#006956"],
  },
  titanium: {
    label:"Titane", glow:"#494d54", shade:"#25262b",
    dark: ["#0a0b0d","#17181b","#23252b","#393b40","#e9ebf0","#c1c2ca","#86e1cf"],
    light:["#f0f0f2","#ffffff","#e4e5e9","#d4d5dc","#373d4b","#545764","#006956"],
  },
  forest: {
    label:"Vert forêt", glow:"#286353", shade:"#153e37",
    dark: ["#071310","#12211d","#18332b","#2d4b42","#a6f2d8","#bfd4cd","#9ccfff"],
    light:["#edf7f3","#ffffff","#e0efe9","#c8e0d6","#006447","#47655a","#154e99"],
  },
  blackcurrant: {
    label:"Cassis", glow:"#754059", shade:"#3c2039",
    dark: ["#130c15","#241621","#352032","#51354a","#ffbcce","#d8becd","#acdfff"],
    light:["#f9eff5","#ffffff","#f3e6ef","#e5cfdb","#902251","#725164","#334da0"],
  },
  glacier: {
    label:"Glacier",
    dark:  ["#090e16","#101925","#192432","#273545","#91ceff","#afbcce","#81e3cb"],
    light: ["#f5f8fd","#ffffff","#e7eef8","#d7e1ef","#1156ca","#53627b","#006956"],
  },
  iris: {
    label:"Iris",
    dark:  ["#100f17","#1a1825","#272336","#353149","#c6b5ff","#bab5ce","#8bdbff"],
    light: ["#f8f7fd","#ffffff","#eeeaf9","#e0dcef","#6342d1","#645e77","#006991"],
  },
  cerise: {
    label:"Cerise",
    dark:  ["#180f13","#22171d","#34232b","#47313b","#ffa5be","#d0b4bd","#b2c6ff"],
    light: ["#fffafa","#ffffff","#f8edef","#efdcdf","#ac1743","#735760","#404aa1"],
  },
};

function themeTokens(palette, name) {
  const dark = name === "dark";
  const [bg,bgElevated,bgElevated2,border,accent,textMuted,accentBlue] = palettes[palette][name];
  return {
    name, bg, bgElevated, bgElevated2, border, accent, accentBlue, textMuted,
    bgInput: dark ? bg : bgElevated2,
    borderStrong: border, borderInput: textMuted,
    textPrimary: dark ? "#f8f9ff" : palettes[palette].dark[0],
    textSecondary: dark ? "#e0e3ec" : "#373746",
    textFaint: textMuted,
    danger: dark ? "#ff9a9c" : "#a11e31",
    dangerBg: dark ? "#30191e" : "#fbecee",
    dangerBorder: dark ? "#562b33" : "#efc7be",
    success: dark ? "#83dec5" : "#17694d",
    shadow: dark ? "rgba(0,0,0,.24)" : "rgba(30,35,61,.08)",
  };
}

const fontHeading = "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const fontBody = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

const ThemeContext = createContext({ t: themeTokens("glacier","dark"), themeName: "dark", toggleTheme: () => {} });
function useTheme() {
  return useContext(ThemeContext);
}

function AppFooter() {
  const { t } = useTheme();
  return (
    <div style={{
      padding: "18px 16px 28px",
      textAlign: "center",
      borderTop: `1px solid ${t.border}`,
      fontSize: 11,
      color: t.textFaint,
      letterSpacing: 0.3,
    }}>
      Fait par Rayane Amrani
    </div>
  );
}

const globalStyles = `
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
  input:focus { outline: none; }
  input[type=number]::-webkit-inner-spin-button,
  input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; }
  ::selection { background: color-mix(in srgb,var(--focus-ring) 30%,transparent); }

  button { cursor: pointer; font-family: inherit; }
  button:disabled { cursor: default; }
  a, button, [role="button"] { -webkit-tap-highlight-color: transparent; }

  :focus-visible { outline: 2px solid var(--focus-ring, #91ceff); outline-offset: 2px; border-radius: 6px; }

  .row-hover { transition: background 0.15s ease; }
  .row-hover:active { background: rgba(127,127,127,0.14) !important; }

  .press { transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1); }
  .press:active { transform: scale(0.97); }

  .icon-badge { transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s ease; }
  .row-hover:hover .icon-badge, .row-hover:active .icon-badge { transform: scale(1.1) rotate(-6deg); }

  .chevron { transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1); }
  .row-hover:hover .chevron, .row-hover:active .chevron { transform: translateX(3px) rotate(-90deg); }

  .theme-icon { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease; }
  .theme-icon:active { transform: rotate(90deg) scale(0.85); }

  @keyframes slideUp {
    from { opacity: 0; transform: translateY(10px) scale(0.98); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }
  .slide-up { animation: slideUp 0.32s cubic-bezier(0.16, 1, 0.3, 1) backwards; }

  @keyframes fadeIn {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
  .fade-in { animation: fadeIn 0.25s ease backwards; }

  @keyframes pulseDot {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.35); opacity: 0.6; }
  }
  .pulse-dot { animation: pulseDot 2s ease-in-out infinite; }

  @keyframes popIn {
    from { opacity: 0; transform: scale(0.6) rotate(-8deg); }
    to   { opacity: 1; transform: scale(1) rotate(0deg); }
  }
  .pop-in { animation: popIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) backwards; }

  @media (prefers-reduced-motion: reduce) {
    .slide-up, .fade-in, .pop-in { animation: fadeIn 0.01ms; }
    .pulse-dot { animation: none; }
    * { transition-duration: 0.01ms !important; }
  }
`;

/* ------------------------------------------------------------------ */
/* Shared UI pieces                                                     */
/* ------------------------------------------------------------------ */

function Btn({ children, onClick, variant = "primary", style, disabled }) {
  const { t } = useTheme();
  const base = {
    border: "none", borderRadius: 12, padding: "13px 16px", minHeight: 48,
    fontWeight: 700, fontSize: 14, cursor: disabled ? "default" : "pointer",
    fontFamily: fontBody, opacity: disabled ? 0.5 : 1, width: "100%",
    transition: "transform 0.12s ease, filter 0.15s ease, background 0.15s ease",
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
  };
  const variants = {
    primary: {
      background: t.accent,
      color: t.name === "light" ? "white" : t.bg,
      boxShadow: `0 4px 14px ${t.shadow}`,
    },
    ghost:   { background: t.bgElevated2, border: `1px solid ${t.borderStrong}`, color: t.textSecondary },
    danger:  { background: "transparent", border: `1px solid ${t.dangerBorder}`, color: t.danger },
  };
  return (
    <button
      className="press"
      disabled={disabled}
      onClick={onClick}
      onMouseDown={e => { if (!disabled) e.currentTarget.style.filter = "brightness(0.94)"; }}
      onMouseUp={e => { e.currentTarget.style.filter = "none"; }}
      onMouseLeave={e => { e.currentTarget.style.filter = "none"; }}
      style={{ ...base, ...variants[variant], ...style }}
    >
      {children}
    </button>
  );
}

function InfoCard({ title, children, accent }) {
  const { t } = useTheme();
  const accentColor = accent || t.accentBlue;
  return (
    <div style={{
      background: t.bgElevated,
      border: `1px solid ${t.border}`,
      borderRadius: 18,
      padding: "18px",
      marginBottom: 12,
      boxShadow: `0 1px 2px ${t.shadow}`,
    }}>
      <div style={{
        fontSize: 11, fontWeight: 700, letterSpacing: 1,
        color: accentColor, marginBottom: 10, textTransform: "uppercase",
      }}>
        {title}
      </div>
      <div style={{ fontSize: 14.5, color: t.textSecondary, lineHeight: 1.65 }}>
        {children}
      </div>
    </div>
  );
}

function PinModal({ open, title, onConfirm, onClose }) {
  const { t } = useTheme();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) { setValue(""); setError(""); setLoading(false); }
  }, [open]);

  if (!open) return null;

  const submit = async () => {
    if (!value || loading) return;
    setLoading(true);
    setError("");
    const result = await onConfirm(value);
    if (result === "wrong-pin") {
      setError("Code incorrect.");
      setValue("");
      setLoading(false);
    } else if (result === "error") {
      setError("La suppression a échoué. Réessaie.");
      setLoading(false);
    }
    // "ok" — caller closes the modal
  };

  return (
    <>
      <div
        onClick={loading ? undefined : onClose}
        style={{ position: "fixed", inset: 0, zIndex: 40, background: "rgba(0,0,0,0.5)" }}
      />
      <div className="slide-up" style={{
        position: "fixed", left: "50%", top: "50%", transform: "translate(-50%, -50%)",
        zIndex: 41, width: "calc(100% - 48px)", maxWidth: 320,
        background: t.bgElevated, border: `1px solid ${t.borderStrong}`, borderRadius: 18,
        padding: 20, boxShadow: `0 16px 48px ${t.shadow}`,
      }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: t.textPrimary, marginBottom: 4 }}>{title}</div>
        <div style={{ fontSize: 12, color: t.textMuted, marginBottom: 14 }}>
          Entre le code PIN pour confirmer cette suppression.
        </div>
        <input
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          autoFocus
          disabled={loading}
          aria-label="Code PIN"
          value={value}
          onChange={e => { setValue(e.target.value.replace(/\D/g, "")); setError(""); }}
          onKeyDown={e => { if (e.key === "Enter") submit(); }}
          style={{
            width: "100%", textAlign: "center", letterSpacing: 8,
            fontSize: 20, fontWeight: 700, fontVariantNumeric: "tabular-nums",
            padding: "12px", borderRadius: 10,
            border: `1.5px solid ${error ? t.danger : t.borderInput}`,
            background: t.bgInput, color: t.textPrimary,
            marginBottom: error ? 6 : 14,
          }}
        />
        {error && (
          <div style={{ fontSize: 12, color: t.danger, marginBottom: 10 }}>{error}</div>
        )}
        <div style={{ display: "flex", gap: 10 }}>
          <Btn variant="ghost" onClick={onClose} disabled={loading}>Annuler</Btn>
          <Btn variant="danger" onClick={submit} disabled={loading}>{loading ? "…" : "Confirmer"}</Btn>
        </div>
      </div>
    </>
  );
}

function StepList({ steps }) {
  const { t } = useTheme();
  return (
    <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {steps.map((s, i) => (
        <li key={i} style={{
          display: "flex", gap: 10,
          padding: "8px 0",
          borderBottom: i < steps.length - 1 ? `1px solid ${t.border}` : "none",
        }}>
          <span style={{
            flexShrink: 0, width: 20, height: 20, borderRadius: "50%",
            background: `${t.accent}22`, color: t.accent,
            fontSize: 11, fontWeight: 700,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            {i + 1}
          </span>
          <span style={{ fontSize: 13, color: t.textSecondary, lineHeight: 1.5, paddingTop: 1 }}>
            {s}
          </span>
        </li>
      ))}
    </ol>
  );
}

function BulletList({ items }) {
  const { t } = useTheme();
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {items.map((it, i) => (
        <li key={i} style={{
          display: "flex", gap: 8, padding: "6px 0",
          borderBottom: i < items.length - 1 ? `1px solid ${t.border}` : "none",
        }}>
          <span style={{ color: t.accent }}>•</span>
          <span style={{ fontSize: 13, color: t.textSecondary, lineHeight: 1.5 }}>{it}</span>
        </li>
      ))}
    </ul>
  );
}

function AllocTable({ alloc, title, variant }) {
  const { t } = useTheme();
  const rows = DENOMINATIONS.filter(d => (alloc[d.label] || 0) > 0);
  const total = rows.reduce((s, d) => s + (alloc[d.label] || 0) * d.value, 0);
  const isFloat = variant === "float";
  const accent = isFloat ? t.accent : t.accentBlue;

  return (
    <div className="slide-up" style={{
      background: t.bgElevated,
      border: `1.5px solid ${accent}55`,
      borderRadius: 20,
      overflow: "hidden",
      marginBottom: 14,
      boxShadow: `0 2px 10px ${t.shadow}`,
    }}>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "16px 18px",
        background: `${accent}14`,
        borderBottom: `1px solid ${accent}33`,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div className="pulse-dot" style={{ width: 7, height: 7, borderRadius: "50%", background: accent }} />
          <span style={{ fontSize: 12, fontWeight: 700, color: accent, letterSpacing: 1, textTransform: "uppercase" }}>
            {title}
          </span>
        </div>
        <span style={{ fontFamily: fontBody, fontVariantNumeric: "tabular-nums", fontSize: 21, fontWeight: 800, color: accent, letterSpacing: -0.5 }}>
          {fmt(total)}
        </span>
      </div>
      {rows.length === 0 ? (
        <div style={{ padding: "16px", color: t.textMuted, fontSize: 13 }}>Rien à afficher</div>
      ) : rows.map((d, i) => (
        <div key={d.label} style={{
          display: "flex", alignItems: "center",
          padding: "14px 18px",
          borderBottom: i < rows.length - 1 ? `1px solid ${t.border}` : "none",
          gap: 12,
        }}>
          <span style={{ flex: 1, fontSize: 15, color: t.textPrimary, fontWeight: 600 }}>{d.label}</span>
          <span style={{
            fontSize: 13, fontWeight: 700, color: accent, fontVariantNumeric: "tabular-nums",
            background: `${accent}1c`, borderRadius: 8, padding: "4px 10px", whiteSpace: "nowrap",
          }}>
            × {alloc[d.label]}
          </span>
          <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 17, fontWeight: 800, color: t.textPrimary, minWidth: 88, textAlign: "right" }}>
            {fmt((alloc[d.label] || 0) * d.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

const SECTIONS = [
  { id: "home",       label: "Accueil" },
  { id: "caisse",     label: "Compteur de caisse" },
  { id: "historique", label: "Historique des comptages" },
  { id: "checklist",  label: "Fermeture" },
  { id: "horaire",    label: "Horaire d'équipe" },
  { id: "menu",       label: "Menu" },
  { id: "urgence",    label: "Codes d'urgence" },
  { id: "formation",  label: "Formation" },
  { id: "about",      label: "À propos" },
];

function MenuIcon({ color }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M1 3.5H13M1 7H13M1 10.5H13" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ color }) {
  return (
    <svg width="9" height="9" viewBox="0 0 9 9" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M1.5 3L4.5 6L7.5 3" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SunIcon({ color }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="7" cy="7" r="3" stroke={color} strokeWidth="1.3" />
      <path d="M7 0.5V2M7 12V13.5M13.5 7H12M2 7H0.5M11.4 2.6L10.3 3.7M3.7 10.3L2.6 11.4M11.4 11.4L10.3 10.3M3.7 3.7L2.6 2.6" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function MoonIcon({ color }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12.5 8.5A5.5 5.5 0 1 1 5.5 1.5A4.3 4.3 0 0 0 12.5 8.5Z" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

const SECTION_ICON_PATHS = {
  home:       "M3 9.5L10 4l7 5.5M5 8.5V16h10V8.5",
  caisse:     "M4 6h12v9H4zM4 6l1.5-2h9L16 6M7 10.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  historique: "M10 4v6l4 2M4.5 8A5.5 5.5 0 1 1 5 12.5M4.5 4v4h4",
  checklist:  "M4 5.5h9M4 10h9M4 14.5h6M15.5 4l1.2 1.2L19 3",
  horaire:    "M4 4.5h12v11H4zM4 8h12M7 3v2.5M13 3v2.5",
  menu:       "M5 4h10M5 4v12M15 4v3a3 3 0 0 1-3 3M5 10c2 0 5-1 5 2v4",
  urgence:    "M10 3.5L17.5 16h-15L10 3.5zM10 8v3.5M10 13.5v.1",
  formation:  "M4 5a2 2 0 0 1 2-2h9v13H6a2 2 0 0 0-2 2V5zM15 3v13",
  about:      "M10 17a7 7 0 1 0 0-14a7 7 0 0 0 0 14zM10 9v4.5M10 6.5v.1",
};

function SectionIcon({ id, color, size = 15 }) {
  const d = SECTION_ICON_PATHS[id];
  if (!d) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d={d} stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SectionSwitcher({ active, onChange }) {
  const { t, palette, setPalette } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen(o => !o)}
        aria-label="Ouvrir le menu de navigation"
        aria-expanded={open}
        style={{
          display: "flex", alignItems: "center", gap: 8,
          background: t.bgElevated2,
          border: `1px solid ${t.borderStrong}`,
          borderRadius: 9,
          padding: "8px 10px",
          fontFamily: fontBody,
          transition: "border-color 0.15s",
        }}
      >
        <MenuIcon color={t.textSecondary} />
        <ChevronIcon color={t.textMuted} />
      </button>

      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            style={{ position: "fixed", inset: 0, zIndex: 20, background: "rgba(0,0,0,0.15)" }}
          />
          <div className="slide-up" style={{
            position: "absolute", top: "calc(100% + 8px)", left: 0,
            background: t.bgElevated2,
            border: `1px solid ${t.borderStrong}`,
            borderRadius: 14,
            overflow: "hidden",
            overflowY: "auto",
            maxHeight: "65vh",
            zIndex: 21,
            width: 232,
            boxShadow: `0 12px 32px ${t.shadow}`,
          }}>
            <div className="palettes" role="group" aria-label="Palette">
              {Object.entries(palettes).map(([id,choice])=>
                <button key={id} aria-pressed={palette === id}
                  onClick={()=>{ setPalette(id); setOpen(false); }}>
                  <span style={{background:choice.glow ? `linear-gradient(135deg, ${choice.dark[4]}, ${choice.glow}, ${choice.dark[0]})` : choice[t.name][4]}}/>{choice.label}
                </button>
              )}
            </div>
            {SECTIONS.map(s => (
              <div
                key={s.id}
                onClick={() => { onChange(s.id); setOpen(false); }}
                role="button"
                style={{
                  display: "flex", alignItems: "center", gap: 10,
                  padding: "12px 14px",
                  paddingLeft: s.id === active ? 11 : 14,
                  borderLeft: s.id === active ? `3px solid ${t.accent}` : "3px solid transparent",
                  background: s.id === active ? `${t.accent}12` : "transparent",
                  borderBottom: `1px solid ${t.border}`,
                  fontSize: 13.5,
                  fontWeight: s.id === active ? 700 : 500,
                  color: s.id === active ? t.textPrimary : t.textSecondary,
                }}
              >
                <SectionIcon id={s.id} color={s.id === active ? t.accent : t.textMuted} />
                {s.label}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ThemeToggleButton() {
  const { t, themeName, toggleTheme } = useTheme();
  return (
    <button onClick={toggleTheme} aria-label="Changer de thème" className="theme-icon" style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      width: 34, height: 34,
      background: t.bgElevated2,
      border: `1px solid ${t.borderStrong}`,
      borderRadius: 9,
      transition: "border-color 0.15s",
    }}>
      <span key={themeName} className="pop-in" style={{ display: "flex" }}>
        {themeName === "dark" ? <SunIcon color={t.textSecondary} /> : <MoonIcon color={t.textSecondary} />}
      </span>
    </button>
  );
}

function ViewHeader({ activeSection, onSectionChange, title, right, children }) {
  const { t } = useTheme();
  return (
    <div style={{
      background: `${t.bg}e8`,
      backdropFilter: "blur(14px) saturate(1.4)",
      WebkitBackdropFilter: "blur(14px) saturate(1.4)",
      padding: "18px 16px 16px",
      position: "sticky", top: 0, zIndex: 10,
      borderBottom: `1px solid ${t.border}`,
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: title ? 16 : 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <SectionSwitcher active={activeSection} onChange={onSectionChange} />
          <div style={{ fontSize: 10.5, letterSpacing: 2.5, color: t.accent, textTransform: "uppercase", fontWeight: 700 }}>
            Café St. Mary
          </div>
        </div>
        <ThemeToggleButton />
      </div>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div style={{ fontFamily: fontHeading, fontSize: 26, fontWeight: 700, color: t.textPrimary, letterSpacing: -0.3, lineHeight: 1.15 }}>
          {title}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Accueil                                                              */
/* ------------------------------------------------------------------ */

function DeviceHeader({activeSection,onSectionChange}) {
  return <header className="device-head">
    <SectionSwitcher active={activeSection} onChange={onSectionChange}/>
    <div className="brand">
      <svg aria-hidden="true" viewBox="0 0 32 32" width="29" height="29" fill="none" stroke="currentColor" strokeWidth="3.4">
        <path d="M7 18C1 11 13 10 8 3M15 18C9 11 21 10 16 3M23 18C17 11 29 10 24 3M2 22H30M7 28H25"/>
      </svg>Café St. Mary
    </div>
    <ThemeToggleButton/>
  </header>;
}

function HomeView(props) {
  return <main className="device launcher">
    <DeviceHeader {...props}/>
    <h1>Outils du café</h1>
    <div className="apps">{SECTIONS.slice(1).map(s=>
      <button key={s.id} onClick={()=>props.onSectionChange(s.id)}>
        <SectionIcon id={s.id} size={30} color="currentColor"/>{s.label}
      </button>)}</div>
  </main>;
}

/* ------------------------------------------------------------------ */
/* Formation                                                            */
/* ------------------------------------------------------------------ */

function FormationView({ activeSection, onSectionChange }) {
  const { t } = useTheme();
  return (
    <div>
      <ViewHeader activeSection={activeSection} onSectionChange={onSectionChange} title="Formation" />
      <div style={{ padding: "16px 14px 40px" }}>
        <InfoCard title="Bienvenue" accent={t.accent}></InfoCard>

        <InfoCard title="Ouverture de caisse">
          <StepList steps={[]} />
        </InfoCard>

        <InfoCard title="Fermeture de caisse">
          <StepList steps={[]} />
        </InfoCard>

        <InfoCard title="Bonnes pratiques">
          <StepList steps={[]} />
        </InfoCard>

        <InfoCard title="Contacts utiles" accent={t.accentBlue}></InfoCard>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* About                                                                */
/* ------------------------------------------------------------------ */

function AboutView({ activeSection, onSectionChange }) {
  const { t } = useTheme();
  return (
    <div>
      <ViewHeader activeSection={activeSection} onSectionChange={onSectionChange} title="À propos" />
      <div style={{ padding: "16px 14px 40px" }}>
        <InfoCard title="Notre histoire" accent={t.accent}></InfoCard>

        <InfoCard title="Notre mission"></InfoCard>

        <InfoCard title="Nos valeurs" accent={t.accentBlue}>
          <StepList steps={[]} /></InfoCard>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Menu & rangement                                                     */
/* ------------------------------------------------------------------ */

const SANDWICHES_GOURMET = [];

const SANDWICHES_TRADITIONNELS = [];

const SANDWICHES_VEGE = [];

function MenuView({ activeSection, onSectionChange }) {
  const { t } = useTheme();
  return (
    <div>
      <ViewHeader activeSection={activeSection} onSectionChange={onSectionChange} title="Menu" />
      <div style={{ padding: "16px 14px 40px" }}>
        <InfoCard title="Gourmet" accent={t.accent}>
          <BulletList items={SANDWICHES_GOURMET} />
        </InfoCard>
        <InfoCard title="Traditionnel">
          <BulletList items={SANDWICHES_TRADITIONNELS} />
        </InfoCard>
        <InfoCard title="Végé" accent={t.accentBlue}>
          <BulletList items={SANDWICHES_VEGE} />
        </InfoCard>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Codes d'urgence                                                      */
/* ------------------------------------------------------------------ */

const EMERGENCY_CODES = [
  { code: "Code Rouge",  meaning: "Incendie" },
  { code: "Code Vert",   meaning: "Évacuation du bâtiment" },
  { code: "Code Blanc",  meaning: "Personne agressive ou situation violente" },
  { code: "Code Gris",   meaning: "Intrusion ou menace avec arme" },
  { code: "Code Rose",   meaning: "Enfant disparu ou enlèvement" },
  { code: "Code Jaune",  meaning: "Personne disparue" },
  { code: "Code Bleu",   meaning: "Urgence médicale — arrêt cardiorespiratoire" },
  { code: "Code Brun",   meaning: "Déversement de matière dangereuse" },
  { code: "Code Noir",   meaning: "Alerte à la bombe" },
];

const EMERGENCY_NUMBERS = [
  { label: "Urgence (police / ambulance / incendie)", value: "911" },
  { label: "Info-Santé / Info-Social", value: "811" },
  { label: "Centre antipoison du Québec", value: "1 800 463-5060" },
  { label: "Sûreté du Québec (non urgent)", value: "310-4141 (*4141 cellulaire)" },
];

function EmergencyCodesView({ activeSection, onSectionChange }) {
  const { t } = useTheme();
  return (
    <div>
      <ViewHeader activeSection={activeSection} onSectionChange={onSectionChange} title="Codes d'urgence" />
      <div style={{ padding: "16px 14px 40px" }}>
        <InfoCard title="Danger immédiat" accent={t.danger}>
          En cas de danger immédiat pour une vie, composer le 911.
        </InfoCard>

        <InfoCard title="Codes internes" accent={t.accentBlue}>
          <div>
            {EMERGENCY_CODES.map((c, i) => (
              <div key={i} style={{
                display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 0",
                borderBottom: i < EMERGENCY_CODES.length - 1 ? `1px solid ${t.border}` : "none",
              }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: t.textPrimary, whiteSpace: "nowrap" }}>{c.code}</span>
                <span style={{ fontSize: 13, color: t.textSecondary, textAlign: "right" }}>{c.meaning}</span>
              </div>
            ))}
          </div>
        </InfoCard>

        <InfoCard title="Numéros utiles">
          <div>
            {EMERGENCY_NUMBERS.map((n, i) => (
              <div key={i} style={{
                display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0",
                borderBottom: i < EMERGENCY_NUMBERS.length - 1 ? `1px solid ${t.border}` : "none",
              }}>
                <span style={{ fontSize: 13, color: t.textSecondary }}>{n.label}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: t.textPrimary, whiteSpace: "nowrap" }}>{n.value}</span>
              </div>
            ))}
          </div>
        </InfoCard>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Horaire d'équipe                                                     */
/* ------------------------------------------------------------------ */

const MAX_SCHEDULE_IMAGE_BYTES = 5 * 1024 * 1024;

function ScheduleView({ activeSection, onSectionChange }) {
  const { t } = useTheme();
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/schedule")
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { if (!cancelled) setImage(data.url || null); })
      .catch(() => { if (!cancelled) setError("Impossible de charger l'horaire. Vérifie ta connexion."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const handleFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_SCHEDULE_IMAGE_BYTES) {
      setError("Image trop volumineuse (5 Mo maximum).");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const res = await fetch("/api/schedule", {
        method: "PUT",
        headers: { "Content-Type": file.type || "image/png" },
        body: file,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec du téléversement.");
      setImage(data.url);
    } catch (err) {
      setError(err.message || "Le téléversement a échoué. Vérifie ta connexion et réessaie.");
    } finally {
      setUploading(false);
    }
  };

  const removeImage = async () => {
    const previous = image;
    setImage(null);
    try {
      const res = await fetch("/api/schedule", { method: "DELETE" });
      if (!res.ok) throw new Error();
    } catch {
      setImage(previous);
      setError("La suppression a échoué. Réessaie.");
    }
  };

  return (
    <div>
      <ViewHeader activeSection={activeSection} onSectionChange={onSectionChange} title="Horaire d'équipe" />
      <div style={{ padding: "16px 14px 40px" }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg"
          onChange={handleFile}
          style={{ display: "none" }}
        />
        <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
          <Btn onClick={() => fileInputRef.current?.click()} disabled={uploading || loading}>
            {uploading ? "Téléversement…" : image ? "Remplacer l'horaire" : "Téléverser l'horaire"}
          </Btn>
          {image && (
            <div style={{ flexShrink: 0 }}>
              <Btn variant="ghost" onClick={removeImage} style={{ width: "auto", padding: "12px 16px" }}>Retirer</Btn>
            </div>
          )}
        </div>
        {error && <div style={{ color: t.danger, fontSize: 12, marginBottom: 12 }}>{error}</div>}

        {loading ? (
          <InfoCard title="Chargement">Récupération de l'horaire…</InfoCard>
        ) : image ? (
          <div style={{ border: `1px solid ${t.border}`, borderRadius: 16, overflow: "hidden", background: t.bgElevated }}>
            <img src={image} alt="Horaire de la semaine" style={{ width: "100%", display: "block" }} />
          </div>
        ) : (
          <InfoCard title="Aucun horaire" accent={t.accentBlue}>
            Téléverse une image (PNG ou JPG) de l'horaire hebdomadaire pour l'afficher ici. Visible par tous les employés.
          </InfoCard>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fermeture                                                            */
/* ------------------------------------------------------------------ */

const CLOSING_CAISSE = [];

const CLOSING_SANDWICHS = [];

function ClosingChecklistView({ activeSection, onSectionChange }) {
  const { t } = useTheme();
  return (
    <div>
      <ViewHeader activeSection={activeSection} onSectionChange={onSectionChange} title="Fermeture" />
      <div style={{ padding: "16px 14px 40px" }}>
        <InfoCard title="Fermeture de la caisse" accent={t.accent}>
          <BulletList items={CLOSING_CAISSE} />
        </InfoCard>
        <InfoCard title="Fermeture du poste sandwichs" accent={t.accentBlue}>
          <BulletList items={CLOSING_SANDWICHS} />
        </InfoCard>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Historique des comptages de caisse                                   */
/* ------------------------------------------------------------------ */

function CashHistoryView({ activeSection, onSectionChange }) {
  const { t } = useTheme();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(() => new Set());
  const [pinAction, setPinAction] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/cash-history")
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { if (!cancelled) setHistory(data.history || []); })
      .catch(() => { if (!cancelled) setError("Impossible de charger l'historique. Vérifie ta connexion."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const toggleExpand = (id) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const removeEntry = async (id, pin) => {
    try {
      const res = await fetch(`/api/cash-history?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "x-pin": pin },
      });
      if (res.status === 401) return "wrong-pin";
      if (!res.ok) return "error";
      const data = await res.json();
      setHistory(data.history || []);
      return "ok";
    } catch {
      return "error";
    }
  };

  const clearAll = async (pin) => {
    try {
      const res = await fetch("/api/cash-history", {
        method: "DELETE",
        headers: { "x-pin": pin },
      });
      if (res.status === 401) return "wrong-pin";
      if (!res.ok) return "error";
      const data = await res.json();
      setHistory(data.history || []);
      return "ok";
    } catch {
      return "error";
    }
  };

  return (
    <div>
      <ViewHeader activeSection={activeSection} onSectionChange={onSectionChange} title="Historique des comptages" />
      <div style={{ padding: "16px 14px 40px" }}>
        {error && <div style={{ color: t.danger, fontSize: 12, marginBottom: 12 }}>{error}</div>}
        {loading ? (
          <InfoCard title="Chargement">Récupération de l'historique…</InfoCard>
        ) : history.length === 0 ? (
          <InfoCard title="Aucun comptage" accent={t.accentBlue}>
            Utilise l'onglet « Compteur de caisse » pour faire un comptage — il sera enregistré ici automatiquement.
          </InfoCard>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
              <Btn
                variant="danger"
                onClick={() => setPinAction({ title: "Effacer tout l'historique", run: clearAll })}
                style={{ width: "auto", padding: "8px 14px", fontSize: 12 }}
              >
                Tout effacer
              </Btn>
            </div>
            {history.map(entry => {
              const depotTotal = DENOMINATIONS.reduce((s, d) => s + (entry.depotAlloc[d.label] || 0) * d.value, 0);
              const isOpen = expanded.has(entry.id);
              return (
                <div key={entry.id} className="slide-up" style={{
                  background: t.bgElevated, border: `1px solid ${t.border}`, borderRadius: 14,
                  marginBottom: 10, overflow: "hidden",
                }}>
                  <div onClick={() => toggleExpand(entry.id)} style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "14px 16px", cursor: "pointer",
                  }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: t.textPrimary, fontVariantNumeric: "tabular-nums" }}>{fmtDateTime(entry.dateISO)}</div>
                      <div style={{ fontSize: 12, color: t.textMuted, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>Dépôt : {fmt(depotTotal)}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ fontSize: 16, fontWeight: 700, color: t.accent, fontVariantNumeric: "tabular-nums" }}>{fmt(entry.totalCents)}</div>
                      <button
                        onClick={(e) => { e.stopPropagation(); setPinAction({ title: "Supprimer ce comptage", run: (pin) => removeEntry(entry.id, pin) }); }}
                        aria-label="Supprimer ce comptage"
                        style={{
                          display: "flex", alignItems: "center", justifyContent: "center",
                          width: 30, height: 30, background: "transparent", border: "none",
                          color: t.textMuted, fontSize: 18, borderRadius: 8,
                        }}
                      >×</button>
                    </div>
                  </div>
                  {isOpen && (
                    <div style={{ padding: "0 14px 14px" }}>
                      <AllocTable alloc={entry.floatAlloc} title="Float · gardé en caisse" variant="float" />
                      <AllocTable alloc={entry.depotAlloc} title="Dépôt" variant="depot" />
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
      <PinModal
        open={!!pinAction}
        title={pinAction?.title}
        onClose={() => setPinAction(null)}
        onConfirm={async (pin) => {
          const result = await pinAction.run(pin);
          if (result === "ok") setPinAction(null);
          return result;
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Compteur de caisse                                                   */
/* ------------------------------------------------------------------ */

function CashSplit({floatAlloc, depotAlloc}) {
  const piles = [
    {id:"float", name:"Float", action:"À laisser en caisse", alloc:floatAlloc, empty:"Caisse vide"},
    {id:"deposit", name:"Dépôt", action:"À déposer", alloc:depotAlloc, empty:"Rien à déposer"},
  ];
  const ordered = [...DENOMINATIONS].reverse();
  return <>
    <div className="pair">
      {piles.map(({id,name,action,alloc})=>{
        const amount = ordered.reduce((sum,d)=>sum + alloc[d.label]*d.value,0);
        const value = fmt(amount);
        return <div className={id} key={id}>
          <b><span aria-hidden="true">{id==="float" ? "↓" : "↗"}</span> {name}</b>
          <strong style={{"--size": (160 / value.length)+"cqw"}}>{value}</strong>
          <small>{action}</small>
        </div>;
      })}
    </div>
    <div className="pair split-scroll">
      {piles.map(({id,name,alloc,empty})=>{
        const items = ordered.filter(d=>alloc[d.label]);
        return <ul className={id} key={id} aria-label={"Détail du "+name.toLowerCase()}>
          {!items.length && <li><small>{empty}</small></li>}
          {items.map(d=>{
            const count = alloc[d.label];
            const value = d.label.split(" ")[1].replace(/([¢$])/," $1");
            return <li key={d.label}>
              <CashArt d={d}/>
              <div>{count} × {value}
                <small>{d.type==="rouleau" && "Roul. · "}{fmt(count*d.value)}</small>
              </div>
            </li>;
          })}
        </ul>;
      })}
    </div>
  </>;
}

function CaisseView({ activeSection, onSectionChange }) {
  const [quantities, setQuantities] = useState({});
  const [result, setResult] = useState(null);

  const handleChange = useCallback((label, val) => {
    setQuantities(q => ({ ...q, [label]: val }));
    setResult(null);
  }, []);

  const totalCents = DENOMINATIONS.reduce((acc, d) => acc + (quantities[d.label] || 0) * d.value, 0);
  const canCalculate = totalCents >= FLOAT_TARGET;
  const [busy, setBusy] = useState(false);
  const ticket = useRef(null);
  useEffect(() => {
    if (result && !ticket.current.open) ticket.current.showModal();
  }, [result]);

  const reset = () => {
    if (!window.confirm("Réinitialiser le compteur de caisse ?")) return;
    setQuantities({});
    setResult(null);
  };

  const calculate = async () => {
    const calcResult = computeFloat(quantities);
    if (!canCalculate) {
      setResult({ ...calcResult, message: `Il manque ${fmt(FLOAT_TARGET - totalCents)} pour atteindre 300,00 $.` });
      return;
    }
    setBusy(true);
    setResult(calcResult);
    try {
      await appendCashHistory({
        id: uid(),
        dateISO: new Date().toISOString(),
        totalCents,
        floatAlloc: calcResult.floatAlloc,
        depotAlloc: calcResult.depotAlloc,
      });
    } catch {
      setResult(current => current && { ...calcResult, saveError: "Le comptage n'a pas pu être enregistré dans l'historique partagé." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="device register">
      <DeviceHeader activeSection={activeSection} onSectionChange={onSectionChange}/>
      <Counter denoms={DENOMINATIONS} quantities={quantities} change={handleChange}
        total={totalCents} target={FLOAT_TARGET} fmt={fmt} calculate={calculate} reset={reset} busy={busy}/>
      <dialog className="ticket" ref={ticket} aria-label="Résultat du comptage" onClose={()=>setResult(null)}>
        <header><span>Total en caisse</span><strong>{fmt(totalCents)}</strong>
          <button aria-label="Fermer" onClick={()=>ticket.current.close()}><Glyph name="close"/></button>
        </header>
        {result && <>
          {result.saveError && <p role="alert">{result.saveError}</p>}
          {result.message && <p role="alert">{result.message}</p>}
          <CashSplit floatAlloc={result.floatAlloc} depotAlloc={result.depotAlloc}/>
          <button className="return" onClick={()=>ticket.current.close()}>Retour au comptage</button>
        </>}
      </dialog>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* App root                                                             */
/* ------------------------------------------------------------------ */

const VIEWS = {
  home: HomeView,
  caisse: CaisseView,
  historique: CashHistoryView,
  checklist: ClosingChecklistView,
  horaire: ScheduleView,
  menu: MenuView,
  urgence: EmergencyCodesView,
  formation: FormationView,
  about: AboutView,
};

export default function App() {
  const [section, setSection] = useState("caisse");
  const [themeName, setThemeName] = useState(() => loadJSON(LS_KEYS.theme, "dark"));

  useEffect(() => saveJSON(LS_KEYS.theme, themeName), [themeName]);

  const [palette, setPalette] = useState(() => {
    const stored = loadJSON(LS_KEYS.palette, "midnight");
    return Object.hasOwn(palettes, stored) ? stored : "midnight";
  });
  useEffect(() => saveJSON(LS_KEYS.palette, palette), [palette]);
  const t = themeTokens(palette, themeName === "light" ? "light" : "dark");
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.bg);
  }, [t.bg]);
  const toggleTheme = () => setThemeName(n => (n === "dark" ? "light" : "dark"));

  const ActiveView = VIEWS[section] || HomeView;
  // On a Home Screen iPhone the dynamic viewport can exclude the status bar.
  // Read both axes once per render so rotation also works on portrait-based screens.
  const { width, height } = window.screen;
  const phone = navigator.standalone && Math.min(width, height) <= 500;

  return (
    <ThemeContext.Provider value={{ t, themeName, toggleTheme, palette, setPalette }}>
      <style>{`body { background: ${t.bg}; --focus-ring: ${t.accent}; }`}</style>
      <style>{globalStyles}</style>
      <div data-skin={t.name} data-view={section} style={{
        "--portrait-height": phone ? Math.max(width, height) + "px" : undefined,
        "--landscape-height": phone ? Math.min(width, height) + "px" : undefined,
        background: t.bg,
        color: t.textPrimary,
        fontFamily: fontBody,

        "--glow": palettes[palette].glow || t.bgElevated2,
        "--shade": palettes[palette].shade || t.bgElevated,
        "--base": t.bg, "--key": t.bgElevated2, "--muted": t.textMuted, "--deposit": t.accentBlue,
        "--line": t.border, "--panel": t.bgElevated, "--ink": t.textPrimary, "--accent": t.accent,
        margin: "0 auto",
      }}>
        <div key={section} className="fade-in">
          <ActiveView activeSection={section} onSectionChange={next => {window.scrollTo(0,0); setSection(next)}} />
        </div>
        {section !== "caisse" && <AppFooter />}
      </div>
    </ThemeContext.Provider>
  );
}

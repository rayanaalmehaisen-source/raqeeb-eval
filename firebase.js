import { useState, useEffect } from "react";
import { db } from "./firebase";
import {
  doc, getDoc, setDoc, collection, getDocs
} from "firebase/firestore";

// ── Constants ────────────────────────────────────────────────────
const DEFAULT_MEMBERS = [
  "ريانه المحيسن","محمد حجي","أحلام الشهري",
  "أماني العايدي","فيصل الغامدي","سارة القرين"
];

const QUESTIONS = [
  { id:"q1", cat:"حضور الاجتماعات", text:"نسبة حضور الاجتماعات الرسمية المُجدوَلة" },
  { id:"q2", cat:"حضور الاجتماعات", text:"الالتزام بالوقت وعدم المغادرة المبكرة" },
  { id:"q3", cat:"حضور الاجتماعات", text:"جودة المشاركة داخل الاجتماعات" },
  { id:"q4", cat:"الأداء والمهام",   text:"معدل إنجاز المهام في المواعيد المحددة" },
  { id:"q5", cat:"الأداء والمهام",   text:"جودة مخرجات المهام" },
  { id:"q6", cat:"الأداء والمهام",   text:"المبادرة والتطوع لأعباء إضافية" },
  { id:"q7", cat:"التواصل",          text:"الاستجابة في القنوات الرسمية" },
  { id:"q8", cat:"التواصل",          text:"إيجابية التفاعل ورفع الحماس الجماعي" },
  { id:"q9", cat:"التواصل",          text:"مشاركة التحديثات والتقارير بانتظام" },
];

function classify(avg) {
  if (avg >= 4.0) return { label:"فعّال",       color:"#2d6a4f", bg:"#d8f3dc" };
  if (avg >= 2.5) return { label:"يُعطى فرصة", color:"#b5621a", bg:"#fde8cc" };
  return               { label:"غير فعّال",    color:"#8b2635", bg:"#fadadd" };
}

function computeStats(memberName, evals) {
  const received = [];
  Object.values(evals).forEach(byTarget => {
    if (byTarget[memberName]) received.push(byTarget[memberName]);
  });
  if (!received.length) return null;
  const totals = QUESTIONS.map(q =>
    received.reduce((s,r) => s + (r[q.id]||0), 0) / received.length
  );
  const overall = totals.reduce((a,b) => a+b, 0) / totals.length;
  return { overall: +overall.toFixed(2), perQ: totals, count: received.length };
}

// ── Firestore helpers ────────────────────────────────────────────
async function loadMembers() {
  try {
    const snap = await getDoc(doc(db, "config", "members"));
    return snap.exists() ? snap.data().list : DEFAULT_MEMBERS;
  } catch { return DEFAULT_MEMBERS; }
}

async function saveMembers(list) {
  await setDoc(doc(db, "config", "members"), { list });
}

async function loadEvals() {
  try {
    const snap = await getDocs(collection(db, "evaluations"));
    const result = {};
    snap.forEach(d => { result[d.id] = d.data(); });
    return result;
  } catch { return {}; }
}

async function saveEval(evaluator, target, scores) {
  const ref = doc(db, "evaluations", evaluator);
  const snap = await getDoc(ref);
  const existing = snap.exists() ? snap.data() : {};
  existing[target] = { ...scores, date: new Date().toISOString() };
  await setDoc(ref, existing);
}

// ── Shared UI ────────────────────────────────────────────────────
function StarScale({ value, onChange }) {
  const colors = ["#8b2635","#c0552a","#b5621a","#4a7c5e","#2d6a4f"];
  return (
    <div style={{ display:"flex", gap:6 }}>
      {[1,2,3,4,5].map(n => {
        const active = value >= n;
        return (
          <button key={n} onClick={() => onChange(n)} style={{
            width:38, height:38, border:`1.5px solid ${active ? colors[n-1] : "#d4cfc4"}`,
            borderRadius:4, background: active ? colors[n-1] : "transparent",
            color: active ? "#fff" : "#9a9080", fontWeight:700, fontSize:14,
            cursor:"pointer", transition:"all .15s", fontFamily:"Tajawal,sans-serif"
          }}>{n}</button>
        );
      })}
    </div>
  );
}

function Badge({ status }) {
  const s = classify(status);
  return (
    <span style={{
      background:s.bg, color:s.color, border:`1px solid ${s.color}40`,
      borderRadius:20, padding:"2px 12px", fontSize:12, fontWeight:700, fontFamily:"Tajawal,sans-serif"
    }}>{s.label}</span>
  );
}

function PageHeader({ title, onBack, onHelp }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:24, paddingBottom:16, borderBottom:"1px solid #d4cfc4" }}>
      <button onClick={onBack} style={{
        background:"transparent", border:"1px solid #d4cfc4", borderRadius:6,
        padding:"6px 12px", cursor:"pointer", fontSize:13, color:"#7a7060", fontFamily:"Cairo,sans-serif"
      }}>→ رجوع</button>
      <h2 style={{ fontFamily:"Tajawal,sans-serif", fontWeight:800, fontSize:18, color:"#0f1923", flex:1 }}>{title}</h2>
      {onHelp && (
        <button onClick={onHelp} style={{
          width:32, height:32, borderRadius:"50%", border:"1.5px solid #d4cfc4",
          background:"transparent", cursor:"pointer", fontSize:15, color:"#7a7060",
          display:"flex", alignItems:"center", justifyContent:"center",
          fontWeight:700, fontFamily:"Tajawal,sans-serif"
        }}>؟</button>
      )}
    </div>
  );
}

function SelectField({ label, value, onChange, children, disabled }) {
  return (
    <div>
      <label style={{ display:"block", fontSize:11, fontWeight:600, color:"#9a8f80", marginBottom:4 }}>{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)} disabled={disabled} style={{
        width:"100%", background:"#faf7f2", border:"1px solid #d4cfc4", borderRadius:6,
        padding:"9px 12px", fontFamily:"Cairo,sans-serif", fontSize:14, outline:"none", color:"#0f1923"
      }}>{children}</select>
    </div>
  );
}

function Btn({ children, onClick, full, ghost, disabled, style: extra }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      display:"block", width: full ? "100%" : "auto",
      background: ghost ? "transparent" : "#0f1923",
      color: ghost ? "#0f1923" : "#f5f0e8",
      border: ghost ? "1.5px solid #d4cfc4" : "none",
      borderRadius:6, padding:"11px 20px", cursor: disabled ? "not-allowed" : "pointer",
      fontFamily:"Tajawal,sans-serif", fontWeight:700, fontSize:14,
      opacity: disabled ? .6 : 1, transition:"all .15s", ...extra
    }}>{children}</button>
  );
}

// ── Help Modal ───────────────────────────────────────────────────
function HelpModal({ onClose }) {
  const levels = [
    { n:1, color:"#8b2635", label:"ضعيف جدًا",  desc:"لا يكاد يُلاحَظ أي التزام أو مشاركة" },
    { n:2, color:"#c0552a", label:"ضعيف",        desc:"دون المستوى المطلوب بشكل واضح" },
    { n:3, color:"#b5621a", label:"متوسط",       desc:"يستوفي الحد الأدنى أحيانًا لكن غير منتظم" },
    { n:4, color:"#4a7c5e", label:"جيد",         desc:"يتجاوز المتوقع في معظم الأحيان" },
    { n:5, color:"#2d6a4f", label:"ممتاز",       desc:"أداء استثنائي ومستمر في جميع الجوانب" },
  ];
  return (
    <div onClick={onClose} style={{
      position:"fixed", inset:0, background:"rgba(15,25,35,.6)",
      display:"flex", alignItems:"center", justifyContent:"center",
      zIndex:999, padding:"1rem", direction:"rtl"
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background:"#faf7f2", border:"1px solid #d4cfc4", borderRadius:10,
        padding:"24px 20px", maxWidth:400, width:"100%"
      }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <h3 style={{ fontFamily:"Tajawal,sans-serif", fontWeight:800, fontSize:17, color:"#0f1923" }}>دليل التقييم</h3>
          <button onClick={onClose} style={{ background:"transparent", border:"none", fontSize:20, cursor:"pointer", color:"#9a8f80" }}>✕</button>
        </div>
        <p style={{ fontSize:12, color:"#9a8f80", marginBottom:14 }}>كل سؤال يُقيَّم من ١ إلى ٥:</p>
        {levels.map(l => (
          <div key={l.n} style={{ display:"flex", alignItems:"center", gap:12, marginBottom:10 }}>
            <div style={{
              width:36, height:36, borderRadius:6, background:l.color, flexShrink:0,
              display:"flex", alignItems:"center", justifyContent:"center",
              color:"#fff", fontWeight:800, fontSize:16, fontFamily:"Tajawal,sans-serif"
            }}>{l.n}</div>
            <div>
              <div style={{ fontWeight:700, fontSize:13, color:"#0f1923", fontFamily:"Tajawal,sans-serif" }}>{l.label}</div>
              <div style={{ fontSize:12, color:"#7a7060" }}>{l.desc}</div>
            </div>
          </div>
        ))}
        <div style={{ marginTop:16, background:"#f0ebe0", borderRadius:6, padding:"10px 12px", fontSize:12, color:"#7a7060", lineHeight:1.6 }}>
          💡 كن موضوعيًا وقيِّم بناءً على ما لاحظته فعليًا.
        </div>
      </div>
    </div>
  );
}

// ── PAGES ────────────────────────────────────────────────────────
function HomePage({ onSelect }) {
  return (
    <div style={{ textAlign:"center", padding:"3rem 1rem" }}>
      <div style={{ fontSize:12, letterSpacing:"0.2em", color:"#9a8f80", fontWeight:700, marginBottom:8 }}>
        جمعية رقيب · فريق التخطيط الاستراتيجي
      </div>
      <h1 style={{ fontFamily:"Tajawal,sans-serif", fontSize:"clamp(1.6rem,4vw,2.2rem)", fontWeight:800, color:"#0f1923", marginBottom:8 }}>
        نظام تقييم الأعضاء
      </h1>
      <p style={{ color:"#7a7060", fontSize:14, marginBottom:"2.5rem" }}>اختر ما تريد</p>
      <div style={{ display:"flex", flexDirection:"column", gap:12, maxWidth:320, margin:"0 auto" }}>
        {[
          { key:"evaluate", icon:"✏️", label:"تقييم الأعضاء",    sub:"قيِّم زملاءك في الفريق" },
          { key:"view",     icon:"📊", label:"استعراض تقييماتي", sub:"اطّلع على نتائجك" },
          { key:"board",    icon:"🏆", label:"لوحة التصنيف",     sub:"ترتيب جميع الأعضاء" },
          { key:"admin",    icon:"⚙️", label:"إدارة الأعضاء",    sub:"إضافة أو حذف أعضاء" },
        ].map(item => (
          <button key={item.key} onClick={() => onSelect(item.key)} style={{
            display:"flex", alignItems:"center", gap:14,
            background:"#faf7f2", border:"1px solid #d4cfc4",
            borderRadius:8, padding:"14px 18px", cursor:"pointer", textAlign:"right", transition:"all .15s"
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor="#0f1923"; e.currentTarget.style.background="#f0ebe0"; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor="#d4cfc4"; e.currentTarget.style.background="#faf7f2"; }}>
            <span style={{ fontSize:22 }}>{item.icon}</span>
            <div>
              <div style={{ fontWeight:700, fontSize:15, color:"#0f1923", fontFamily:"Tajawal,sans-serif" }}>{item.label}</div>
              <div style={{ fontSize:12, color:"#9a8f80" }}>{item.sub}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function EvaluatePage({ members, evals, onSave, onBack }) {
  const [evaluator, setEvaluator] = useState("");
  const [target, setTarget]       = useState("");
  const [scores, setScores]       = useState({});
  const [done, setDone]           = useState(false);
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState("");
  const [showHelp, setShowHelp]   = useState(false);

  const targets = members.filter(m => m !== evaluator);
  const alreadyDone = evaluator && target && evals[evaluator] && evals[evaluator][target];

  async function handleSubmit() {
    if (!evaluator) { setError("اختر اسمك أولًا"); return; }
    if (!target)    { setError("اختر العضو المُقيَّم"); return; }
    if (QUESTIONS.some(q => !scores[q.id])) { setError("يرجى الإجابة على جميع الأسئلة"); return; }
    setError(""); setSaving(true);
    await saveEval(evaluator, target, scores);
    onSave(evaluator, target, scores);
    setSaving(false); setDone(true);
  }

  function reset() { setTarget(""); setScores({}); setDone(false); setError(""); }

  if (done) return (
    <div style={{ textAlign:"center", padding:"3rem 1rem" }}>
      <div style={{ fontSize:48, marginBottom:16 }}>✅</div>
      <h2 style={{ fontFamily:"Tajawal,sans-serif", fontWeight:800, marginBottom:8 }}>تم حفظ التقييم</h2>
      <p style={{ color:"#7a7060", fontSize:14, marginBottom:"2rem" }}>تقييمك لـ <strong>{target}</strong> سُجِّل بنجاح</p>
      <div style={{ display:"flex", gap:10, justifyContent:"center", flexWrap:"wrap" }}>
        <Btn onClick={reset}>تقييم عضو آخر</Btn>
        <Btn ghost onClick={onBack}>الرئيسية</Btn>
      </div>
    </div>
  );

  const cats = [...new Set(QUESTIONS.map(q => q.cat))];

  return (
    <div>
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      <PageHeader title="تقييم الأعضاء" onBack={onBack} onHelp={() => setShowHelp(true)} />

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:20 }}>
        <SelectField label="اسمك (المقيِّم)" value={evaluator} onChange={v => { setEvaluator(v); setTarget(""); setScores({}); }}>
          <option value="">— اختر —</option>
          {members.map(m => <option key={m} value={m}>{m}</option>)}
        </SelectField>
        <SelectField label="العضو المُقيَّم" value={target} onChange={v => { setTarget(v); setScores({}); }} disabled={!evaluator}>
          <option value="">— اختر —</option>
          {targets.map(m => <option key={m} value={m}>{m}</option>)}
        </SelectField>
      </div>

      {alreadyDone && (
        <div style={{ background:"#fde8cc", border:"1px solid #b5621a40", borderRadius:6, padding:"10px 14px", marginBottom:16, fontSize:13, color:"#b5621a" }}>
          ⚠️ قيّمت هذا العضو مسبقًا. الإكمال سيُحدِّث تقييمك السابق.
        </div>
      )}

      {evaluator && target && cats.map(cat => (
        <div key={cat} style={{ marginBottom:20 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
            <div style={{ width:4, height:18, background:"#0f1923", borderRadius:2 }} />
            <span style={{ fontFamily:"Tajawal,sans-serif", fontWeight:700, fontSize:14 }}>{cat}</span>
          </div>
          {QUESTIONS.filter(q => q.cat === cat).map(q => (
            <div key={q.id} style={{ background:"#faf7f2", border:"1px solid #d4cfc4", borderRadius:6, padding:"14px 16px", marginBottom:8 }}>
              <div style={{ fontWeight:600, fontSize:13, marginBottom:10, lineHeight:1.6 }}>{q.text}</div>
              <StarScale value={scores[q.id]||0} onChange={v => setScores(s => ({ ...s, [q.id]: v }))} />
            </div>
          ))}
        </div>
      ))}

      {error && <div style={{ color:"#8b2635", fontSize:13, marginBottom:12 }}>⚠️ {error}</div>}
      {evaluator && target && <Btn onClick={handleSubmit} disabled={saving} full>{saving ? "جارٍ الحفظ..." : "حفظ التقييم"}</Btn>}
    </div>
  );
}

function ViewPage({ members, evals, onBack }) {
  const [name, setName] = useState("");
  const stats = name ? computeStats(name, evals) : null;
  const topAvg = Math.max(...members.map(m => { const s = computeStats(m, evals); return s ? s.overall : 0; }));
  const isTop = stats && stats.overall === topAvg && topAvg > 0;
  const cats = [...new Set(QUESTIONS.map(q => q.cat))];

  return (
    <div>
      <PageHeader title="استعراض تقييماتي" onBack={onBack} />
      <SelectField label="اسمك" value={name} onChange={setName}>
        <option value="">— اختر اسمك —</option>
        {members.map(m => <option key={m} value={m}>{m}</option>)}
      </SelectField>

      {name && !stats && <div style={{ textAlign:"center", padding:"2rem", color:"#9a8f80", fontSize:14 }}>لا توجد تقييمات بعد.</div>}

      {stats && (
        <div style={{ marginTop:20 }}>
          <div style={{
            background: classify(stats.overall).bg, border:`1.5px solid ${classify(stats.overall).color}40`,
            borderRadius:8, padding:"20px", marginBottom:16,
            display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:12
          }}>
            <div>
              <div style={{ fontSize:12, color:"#7a7060", marginBottom:4 }}>متوسط تقييماتك</div>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ fontFamily:"Tajawal,sans-serif", fontWeight:800, fontSize:36, color:"#0f1923" }}>{stats.overall}</span>
                <span style={{ color:"#9a8f80", fontSize:14 }}>/ 5</span>
                {isTop && <span style={{ fontSize:22 }}>🏅</span>}
              </div>
              <div style={{ fontSize:12, color:"#7a7060", marginTop:4 }}>بناءً على {stats.count} تقييم</div>
            </div>
            <Badge status={stats.overall} />
          </div>
          {cats.map(cat => {
            const qs = QUESTIONS.filter(q => q.cat === cat);
            const catAvg = qs.reduce((s,q) => s + (stats.perQ[QUESTIONS.indexOf(q)]||0), 0) / qs.length;
            return (
              <div key={cat} style={{ background:"#faf7f2", border:"1px solid #d4cfc4", borderRadius:6, padding:"14px 16px", marginBottom:10 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
                  <span style={{ fontFamily:"Tajawal,sans-serif", fontWeight:700, fontSize:13 }}>{cat}</span>
                  <span style={{ fontFamily:"Tajawal,sans-serif", fontWeight:800, fontSize:16, color: classify(catAvg).color }}>{catAvg.toFixed(1)}</span>
                </div>
                {qs.map(q => {
                  const val = stats.perQ[QUESTIONS.indexOf(q)]||0;
                  return (
                    <div key={q.id} style={{ marginBottom:8 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                        <span style={{ fontSize:12, color:"#7a7060" }}>{q.text}</span>
                        <span style={{ fontSize:12, fontWeight:700 }}>{val.toFixed(1)}</span>
                      </div>
                      <div style={{ height:6, background:"#e8e2d8", borderRadius:3, overflow:"hidden" }}>
                        <div style={{ height:"100%", width:`${(val/5)*100}%`, background: classify(val).color, borderRadius:3 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BoardPage({ members, evals, onBack }) {
  const ranked = members
    .map(m => ({ name:m, stats: computeStats(m, evals) }))
    .sort((a,b) => (b.stats?.overall||0) - (a.stats?.overall||0));
  const topScore = ranked[0]?.stats?.overall || 0;

  return (
    <div>
      <PageHeader title="لوحة التصنيف" onBack={onBack} />
      {ranked.map((item, idx) => {
        const s = item.stats;
        const isTop = s && s.overall === topScore && topScore > 0;
        const cl = s ? classify(s.overall) : null;
        return (
          <div key={item.name} style={{
            display:"flex", alignItems:"center", gap:12,
            background: idx===0 && isTop ? "#fffbf0" : "#faf7f2",
            border:`1px solid ${idx===0 && isTop ? "#d4a85360" : "#d4cfc4"}`,
            borderRadius:6, padding:"14px 16px", marginBottom:8
          }}>
            <div style={{
              width:32, height:32, borderRadius:"50%",
              background: isTop && idx<3 ? ["#d4a853","#b0b8c1","#c87941"][idx] : "#e8e2d8",
              display:"flex", alignItems:"center", justifyContent:"center",
              fontWeight:800, fontSize:13, color: isTop && idx<3 ? "#fff" : "#9a8f80",
              flexShrink:0, fontFamily:"Tajawal,sans-serif"
            }}>{idx+1}</div>
            <div style={{ flex:1 }}>
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                <span style={{ fontWeight:700, fontSize:14, fontFamily:"Tajawal,sans-serif" }}>{item.name}</span>
                {isTop && idx===0 && <span style={{ fontSize:18 }}>🏅</span>}
              </div>
              {s && <div style={{ fontSize:11, color:"#9a8f80" }}>{s.count} تقييم</div>}
            </div>
            <div style={{ textAlign:"center" }}>
              {s ? (<><div style={{ fontFamily:"Tajawal,sans-serif", fontWeight:800, fontSize:20, color:cl.color }}>{s.overall}</div><Badge status={s.overall} /></>)
                : <span style={{ fontSize:12, color:"#b0a898" }}>لا تقييم</span>}
            </div>
          </div>
        );
      })}
      <div style={{ marginTop:24, border:"1px solid #d4cfc4", borderRadius:6, overflow:"hidden" }}>
        <div style={{ background:"#0f1923", color:"#f5f0e8", padding:"8px 14px", fontSize:12, fontWeight:700, fontFamily:"Tajawal,sans-serif" }}>معايير التصنيف</div>
        {[
          { label:"فعّال",       range:"٤.٠ – ٥.٠", color:"#2d6a4f", bg:"#d8f3dc" },
          { label:"يُعطى فرصة", range:"٢.٥ – ٣.٩", color:"#b5621a", bg:"#fde8cc" },
          { label:"غير فعّال",  range:"١.٠ – ٢.٤", color:"#8b2635", bg:"#fadadd" },
        ].map(r => (
          <div key={r.label} style={{ display:"flex", justifyContent:"space-between", padding:"10px 14px", borderBottom:"1px solid #e8e2d8", fontSize:13 }}>
            <span style={{ background:r.bg, color:r.color, borderRadius:20, padding:"1px 10px", fontWeight:700, fontFamily:"Tajawal,sans-serif" }}>{r.label}</span>
            <span style={{ color:"#7a7060" }}>{r.range}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminPage({ members, onSave, onBack }) {
  const [list, setList]       = useState([...members]);
  const [newName, setNewName] = useState("");
  const [saved, setSaved]     = useState(false);

  async function handleSave() {
    await saveMembers(list);
    onSave(list);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div>
      <PageHeader title="إدارة الأعضاء" onBack={onBack} />
      <div style={{ display:"flex", gap:8, marginBottom:16 }}>
        <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="اسم العضو الجديد"
          style={{ flex:1, background:"#faf7f2", border:"1px solid #d4cfc4", borderRadius:6, padding:"10px 12px", fontFamily:"Cairo,sans-serif", fontSize:14, outline:"none", color:"#0f1923" }} />
        <button onClick={() => { const t=newName.trim(); if(t && !list.includes(t)){setList([...list,t]);setNewName("");} }}
          style={{ background:"#0f1923", color:"#f5f0e8", border:"none", borderRadius:6, padding:"10px 16px", cursor:"pointer", fontFamily:"Tajawal,sans-serif", fontWeight:700, fontSize:14 }}>
          إضافة
        </button>
      </div>
      {list.map((m,i) => (
        <div key={m} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", background:"#faf7f2", border:"1px solid #d4cfc4", borderRadius:6, padding:"10px 14px", marginBottom:6 }}>
          <span style={{ fontFamily:"Cairo,sans-serif", fontSize:14 }}>{m}</span>
          <button onClick={() => setList(list.filter((_,j) => j!==i))} style={{ background:"transparent", border:"none", color:"#8b2635", cursor:"pointer", fontSize:16 }}>✕</button>
        </div>
      ))}
      <Btn onClick={handleSave} full style={{ marginTop:16 }}>{saved ? "✓ تم الحفظ" : "حفظ قائمة الأعضاء"}</Btn>
    </div>
  );
}

// ── App ──────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage]       = useState("home");
  const [members, setMembers] = useState([]);
  const [evals, setEvals]     = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [m, e] = await Promise.all([loadMembers(), loadEvals()]);
      setMembers(m); setEvals(e); setLoading(false);
    })();
  }, []);

  function handleSaveEval(evaluator, target, scores) {
    setEvals(prev => {
      const updated = { ...prev };
      if (!updated[evaluator]) updated[evaluator] = {};
      updated[evaluator][target] = { ...scores, date: new Date().toISOString() };
      return updated;
    });
  }

  if (loading) return (
    <div style={{ textAlign:"center", padding:"4rem", color:"#9a8f80", fontFamily:"Cairo,sans-serif" }}>جارٍ التحميل…</div>
  );

  return (
    <div style={{ minHeight:"100vh", background:"#f5f0e8", fontFamily:"Cairo,sans-serif", color:"#0f1923", direction:"rtl" }}>
      <div style={{ maxWidth:640, margin:"0 auto", padding:"1.5rem 1rem 4rem" }}>
        {page==="home"     && <HomePage onSelect={setPage} />}
        {page==="evaluate" && <EvaluatePage members={members} evals={evals} onSave={handleSaveEval} onBack={() => setPage("home")} />}
        {page==="view"     && <ViewPage     members={members} evals={evals} onBack={() => setPage("home")} />}
        {page==="board"    && <BoardPage    members={members} evals={evals} onBack={() => setPage("home")} />}
        {page==="admin"    && <AdminPage    members={members} onSave={m => { setMembers(m); setPage("home"); }} onBack={() => setPage("home")} />}
      </div>
    </div>
  );
}

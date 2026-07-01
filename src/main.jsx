import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { supabase, isSupabaseReady } from './lib/supabase';
import { exportAllowanceExcel } from './utils/exportExcel';
import { exportAllowancePDF } from './utils/exportPDF';
import { Plus, LogOut, FileSpreadsheet, FileText, LayoutDashboard, Users, ClipboardList } from 'lucide-react';
import './styles.css';

const SERVICE_TYPES = ['活動服務', '個案服務', '小組服務', '督導', '培訓', '其他'];
const STATUS = { pending: '待審批', approved: '已審批', rejected: '已退回', verified: '已核實' };
const STATUS_OPTIONS = Object.keys(STATUS);

function money(n) { return Number(n || 0).toFixed(2); }
function hoursBetween(start, end) {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60;
  return Math.round((diff / 60) * 100) / 100;
}
function currentMonth() { return new Date().toISOString().slice(0, 7); }
function monthOf(date) { return (date || '').slice(0, 7); }

async function uploadProof(file, userId) {
  if (!file) return null;
  const ext = file.name.split('.').pop();
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('proofs').upload(path, file, { upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from('proofs').getPublicUrl(path);
  return data.publicUrl;
}

function useAuth() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseReady) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    async function loadProfile() {
      if (!session?.user) { setProfile(null); setLoading(false); return; }
      setLoading(true);
      const { data, error } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      if (!error) setProfile(data);
      setLoading(false);
    }
    loadProfile();
  }, [session]);
  return { session, profile, loading, setProfile };
}

function Alert({ type = 'info', children }) { return children ? <div className={`alert ${type}`}>{children}</div> : null; }
function StatusBadge({ status }) { return <span className={`badge ${status}`}>{STATUS[status] || status}</span>; }

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      if (!isSupabaseReady) throw new Error('請先設定 Supabase 環境變數。');
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
        if (error) throw error;
        if (data.user) {
          await supabase.from('profiles').upsert({ id: data.user.id, email, name, role: 'volunteer', status: 'active' });
        }
        setMsg('帳戶已建立。如 Supabase 啟用了電郵確認，請先到信箱確認。');
      }
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  return <main className="login-page"><section className="login-card">
    <div className="brand"><div className="logo">義</div><div><h1>義工服務時數自助平台</h1><p>自行記錄服務時數 · 雲端管理 · 一鍵匯出津貼簽收表</p></div></div>
    <form onSubmit={submit} className="form">
      {mode === 'signup' && <label>姓名<input value={name} onChange={e=>setName(e.target.value)} required /></label>}
      <label>電郵<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></label>
      <label>密碼<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength="6" /></label>
      <button disabled={busy}>{busy ? '處理中...' : mode === 'login' ? '登入' : '建立義工帳戶'}</button>
    </form>
    <button className="link-btn" onClick={()=>setMode(mode==='login'?'signup':'login')}>{mode==='login'?'義工首次使用？建立帳戶':'已有帳戶？返回登入'}</button>
    <Alert type={msg.includes('設定') || msg.includes('Invalid') ? 'error' : 'success'}>{msg}</Alert>
  </section></main>;
}

function Shell({ profile, children, page, setPage }) {
  const isAdmin = profile?.role === 'admin';
  const nav = isAdmin ? [
    ['admin-dashboard','總覽',LayoutDashboard], ['admin-records','服務紀錄',ClipboardList], ['admin-volunteers','義工管理',Users], ['admin-reports','統計匯出',FileSpreadsheet]
  ] : [['vol-dashboard','首頁',LayoutDashboard], ['new-record','新增紀錄',Plus], ['my-records','我的紀錄',ClipboardList]];
  return <div className="app-shell"><aside><h2>義工時數平台</h2><p>{profile?.name || profile?.email}</p>{nav.map(([id,label,Icon])=><button key={id} className={page===id?'active':''} onClick={()=>setPage(id)}><Icon size={18}/>{label}</button>)}<button onClick={()=>supabase.auth.signOut()}><LogOut size={18}/>登出</button></aside><div className="content">{children}</div></div>;
}

function SummaryCards({ records }) {
  const stats = useMemo(() => ({ hours: records.reduce((s,r)=>s+Number(r.hours||0),0), allowance: records.reduce((s,r)=>s+Number(r.allowance||0),0), pending: records.filter(r=>r.status==='pending').length, approved: records.filter(r=>['approved','verified'].includes(r.status)).length }), [records]);
  return <div className="cards"><div className="card"><small>總服務時數</small><strong>{stats.hours}</strong></div><div className="card"><small>總津貼</small><strong>${money(stats.allowance)}</strong></div><div className="card"><small>待審批</small><strong>{stats.pending}</strong></div><div className="card"><small>已審批/核實</small><strong>{stats.approved}</strong></div></div>;
}

function RecordForm({ profile, onSaved, editing, adminMode=false }) {
  const [form, setForm] = useState(editing || { service_date: new Date().toISOString().slice(0,10), service_type: '活動服務', service_name: '', location: '', start_time: '09:00', end_time: '10:00', allowance: 0, remarks: '', status: 'pending' });
  const [confirming, setConfirming] = useState(false);
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState('');
  const hours = hoursBetween(form.start_time, form.end_time);
  function update(k,v){ setForm(prev=>({...prev,[k]:v})); }
  async function save() {
    setMsg('');
    try {
      const proof_url = file ? await uploadProof(file, profile.id) : form.proof_url;
      const payload = { ...form, volunteer_id: form.volunteer_id || profile.id, hours, allowance: Number(form.allowance || 0), proof_url, updated_at: new Date().toISOString() };
      const { error } = payload.id ? await supabase.from('service_records').update(payload).eq('id', payload.id) : await supabase.from('service_records').insert(payload);
      if (error) throw error;
      setMsg('已成功儲存。'); setConfirming(false); onSaved?.();
    } catch (err) { setMsg(err.message); }
  }
  return <div className="panel"><h2>{editing ? '修改服務紀錄' : '新增服務紀錄'}</h2>{!confirming ? <div className="grid form">
    <label>服務日期<input type="date" value={form.service_date} onChange={e=>update('service_date',e.target.value)} /></label>
    <label>服務類別<select value={form.service_type} onChange={e=>update('service_type',e.target.value)}>{SERVICE_TYPES.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>服務名稱<input value={form.service_name} onChange={e=>update('service_name',e.target.value)} /></label>
    <label>服務地點<input value={form.location} onChange={e=>update('location',e.target.value)} /></label>
    <label>開始時間<input type="time" value={form.start_time} onChange={e=>update('start_time',e.target.value)} /></label>
    <label>結束時間<input type="time" value={form.end_time} onChange={e=>update('end_time',e.target.value)} /></label>
    <label>自動計算時數<input value={hours} readOnly /></label>
    <label>交通津貼<input type="number" min="0" value={form.allowance} onChange={e=>update('allowance',e.target.value)} /></label>
    {adminMode && <label>狀態<select value={form.status} onChange={e=>update('status',e.target.value)}>{STATUS_OPTIONS.map(s=><option value={s} key={s}>{STATUS[s]}</option>)}</select></label>}
    <label className="full">備註<textarea value={form.remarks || ''} onChange={e=>update('remarks',e.target.value)} /></label>
    <label className="full">上傳證明 / 簽到相片<input type="file" accept="image/*,.pdf" onChange={e=>setFile(e.target.files?.[0])} /></label>
    <button onClick={()=>setConfirming(true)}>確認資料</button>
  </div> : <div><h3>請確認服務紀錄</h3><div className="confirm-box"><p>日期：{form.service_date}</p><p>類別：{form.service_type}</p><p>服務：{form.service_name}</p><p>時間：{form.start_time} - {form.end_time}（{hours} 小時）</p><p>津貼：${money(form.allowance)}</p></div><button onClick={save}>確認及儲存</button><button className="secondary" onClick={()=>setConfirming(false)}>返回修改</button></div>}
  <Alert type={msg.includes('成功')?'success':'error'}>{msg}</Alert></div>;
}

function RecordsList({ records, setRecords, admin=false, reload, onEdit }) {
  const [month, setMonth] = useState(''); const [type, setType] = useState(''); const [status, setStatus] = useState('');
  const filtered = records.filter(r => (!month || monthOf(r.service_date)===month) && (!type || r.service_type===type) && (!status || r.status===status));
  async function remove(id){ if(!confirm('確定刪除？')) return; await supabase.from('service_records').delete().eq('id',id); reload?.(); }
  async function patchStatus(id,status){ await supabase.from('service_records').update({status, updated_at:new Date().toISOString()}).eq('id',id); reload?.(); }
  return <div className="panel"><div className="panel-head"><h2>{admin?'所有服務紀錄':'我的服務紀錄'}</h2></div><div className="filters"><input type="month" value={month} onChange={e=>setMonth(e.target.value)} /><select value={type} onChange={e=>setType(e.target.value)}><option value="">所有類別</option>{SERVICE_TYPES.map(x=><option key={x}>{x}</option>)}</select><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">所有狀態</option>{STATUS_OPTIONS.map(s=><option value={s} key={s}>{STATUS[s]}</option>)}</select></div><SummaryCards records={filtered}/><div className="table-wrap"><table><thead><tr><th>義工</th><th>日期</th><th>類別</th><th>服務內容</th><th>時數</th><th>津貼</th><th>狀態</th><th>操作</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td>{r.profiles?.name || '-'}</td><td>{r.service_date}</td><td>{r.service_type}</td><td>{r.service_name}<br/><small>{r.location}</small></td><td>{r.hours}</td><td>${money(r.allowance)}</td><td><StatusBadge status={r.status}/></td><td className="actions">{admin && <><button onClick={()=>onEdit(r)}>修改</button><button onClick={()=>patchStatus(r.id,'approved')}>審批</button><button onClick={()=>patchStatus(r.id,'verified')}>核實</button><button onClick={()=>patchStatus(r.id,'rejected')}>退回</button><button className="danger" onClick={()=>remove(r.id)}>刪除</button></>}</td></tr>)}</tbody></table></div>{filtered.length===0 && <p className="empty">未有紀錄。</p>}</div>;
}

function VolunteerDashboard({ profile, records, setPage }) {
  return <><h1>歡迎，{profile?.name || '義工'}</h1><SummaryCards records={records}/><div className="panel"><h2>最近服務紀錄</h2>{records.slice(0,5).map(r=><div className="mini-row" key={r.id}><div><b>{r.service_name}</b><p>{r.service_date} · {r.hours} 小時</p></div><StatusBadge status={r.status}/></div>)}<button onClick={()=>setPage('new-record')}>新增服務紀錄</button></div></>;
}

function AdminDashboard({ records, profiles }) {
  const byType = SERVICE_TYPES.map(t => [t, records.filter(r=>r.service_type===t).reduce((s,r)=>s+Number(r.hours||0),0)]);
  return <><h1>管理員總覽</h1><SummaryCards records={records}/><div className="panel"><h2>類別統計</h2>{byType.map(([t,h])=><div className="stat-line" key={t}><span>{t}</span><b>{h} 小時</b></div>)}<div className="stat-line"><span>義工人數</span><b>{profiles.length}</b></div></div></>;
}

function Volunteers({ profiles, records }) {
  return <div className="panel"><h2>義工管理</h2><p className="hint">新增帳戶可由登入頁建立，或在 Supabase Authentication 建立後補充 profiles 資料。</p><div className="table-wrap"><table><thead><tr><th>姓名</th><th>電郵</th><th>電話</th><th>角色</th><th>狀態</th><th>累積時數</th><th>累積津貼</th></tr></thead><tbody>{profiles.map(p=>{const rs=records.filter(r=>r.volunteer_id===p.id);return <tr key={p.id}><td>{p.name}</td><td>{p.email}</td><td>{p.phone}</td><td>{p.role}</td><td>{p.status}</td><td>{rs.reduce((s,r)=>s+Number(r.hours||0),0)}</td><td>${money(rs.reduce((s,r)=>s+Number(r.allowance||0),0))}</td></tr>})}</tbody></table></div></div>;
}

function Reports({ records, profile }) {
  const [month, setMonth] = useState(currentMonth()); const [volunteerId, setVolunteerId] = useState('');
  const volunteers = [...new Map(records.map(r=>[r.volunteer_id, r.profiles]).filter(x=>x[1])).values()];
  const selected = records.filter(r => monthOf(r.service_date)===month && (!volunteerId || r.volunteer_id===volunteerId));
  async function log(type){ await supabase.from('export_logs').insert({ export_type:type, month, generated_by: profile.id }); }
  return <div className="panel"><h2>統計及匯出</h2><div className="filters"><input type="month" value={month} onChange={e=>setMonth(e.target.value)} /><select value={volunteerId} onChange={e=>setVolunteerId(e.target.value)}><option value="">全部義工</option>{volunteers.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></div><SummaryCards records={selected}/><button onClick={()=>{exportAllowanceExcel(selected, month); log('excel')}}><FileSpreadsheet size={18}/> 匯出 Excel</button><button className="secondary" onClick={()=>{exportAllowancePDF(selected, month); log('pdf')}}><FileText size={18}/> 匯出 PDF</button></div>;
}

function App() {
  const { session, profile, loading } = useAuth();
  const [page, setPage] = useState('vol-dashboard');
  const [records, setRecords] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [editing, setEditing] = useState(null);

  const isAdmin = profile?.role === 'admin';
  async function loadData() {
    if (!profile) return;
    const query = supabase.from('service_records').select('*, profiles:volunteer_id(id,name,email)').order('service_date', { ascending:false });
    const { data } = isAdmin ? await query : await query.eq('volunteer_id', profile.id);
    setRecords(data || []);
    if (isAdmin) { const { data: ps } = await supabase.from('profiles').select('*').order('created_at', { ascending:false }); setProfiles(ps || []); }
  }
  useEffect(()=>{ loadData(); }, [profile?.id, profile?.role]);
  useEffect(()=>{ if(profile?.role==='admin') setPage('admin-dashboard'); else setPage('vol-dashboard'); }, [profile?.role]);
  if (loading) return <div className="center">載入中...</div>;
  if (!session || !profile) return <Login />;
  let content;
  if (page==='vol-dashboard') content=<VolunteerDashboard profile={profile} records={records} setPage={setPage}/>;
  if (page==='new-record') content=<RecordForm profile={profile} onSaved={loadData}/>;
  if (page==='my-records') content=<RecordsList records={records} reload={loadData}/>;
  if (page==='admin-dashboard') content=<AdminDashboard records={records} profiles={profiles}/>;
  if (page==='admin-records') content=editing ? <RecordForm profile={profile} editing={editing} adminMode onSaved={()=>{setEditing(null);loadData();}}/> : <RecordsList records={records} admin reload={loadData} onEdit={setEditing}/>;
  if (page==='admin-volunteers') content=<Volunteers profiles={profiles} records={records}/>;
  if (page==='admin-reports') content=<Reports records={records} profile={profile}/>;
  return <Shell profile={profile} page={page} setPage={setPage}>{content}</Shell>;
}

createRoot(document.getElementById('root')).render(<App />);

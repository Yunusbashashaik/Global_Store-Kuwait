import { UiIcon } from "./UiIcon.jsx";
import { useEffect, useState } from 'react';
import { apiUrl } from '../lib/adminApi.js';

export default function ComplaintManager({ token, onBack, ar }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const [next, setNext] = useState(null);
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState('');
  useEffect(() => () => { if (image) URL.revokeObjectURL(image); }, [image]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl(`/api/admin/complaints?offset=${offset}`), {
      headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
    }).then(async r => { const data = await r.json(); if (!r.ok) throw new Error(data.error); return data; })
      .then(data => { setItems(data.complaints); setNext(data.nextOffset); setError(''); })
      .catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, [token, offset]);
  async function save(item) {
    setBusy(true); setError('');
    try {
      const res = await fetch(apiUrl(`/api/admin/complaints/${item.id}`), {
        method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: item.status, adminNote: item.admin_note || '' }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setError(ar ? 'تم الحفظ' : 'Saved.');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function screenshot(id) {
    try {
      const res = await fetch(apiUrl(`/api/admin/complaints/${id}/screenshot`), { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Screenshot unavailable.');
      setImage(URL.createObjectURL(await res.blob()));
    } catch (e) { setError(e.message); }
  }
  function edit(id, patch) { setItems(list => list.map(item => item.id === id ? { ...item, ...patch } : item)); }
  return <section className="complaint-admin">
    <button className="btn btn-ghost" onClick={onBack}><UiIcon name="arrow" className="ui-icon admin-back-icon" />{ar ? 'العودة للوحة التحكم' : 'Back to dashboard'}</button>
    <h2>{ar ? 'شكاوى العملاء' : 'Customer complaints'}</h2>
    {error && <p role="status">{error}</p>}
    {!items.length && <p>{ar ? 'لا توجد شكاوى في هذه الصفحة' : 'No complaints on this page.'}</p>}
    {items.map(item => <article key={item.id} style={{ padding: 16, marginBlock: 16, border: '1px solid #64748b', borderRadius: 12 }}>
      <h3>{item.subject}</h3><p>{item.full_name} · {item.phone}</p>
      <p style={{ whiteSpace: 'pre-wrap' }}>{item.details}</p>
      <p>{new Date(item.created_at).toLocaleString()}</p>
      <button className="btn btn-ghost" onClick={() => screenshot(item.id)}><UiIcon name="clip" />{ar ? 'عرض الصورة' : 'View screenshot'}</button>
      <label>{ar ? 'الحالة' : 'Status'} <select value={item.status} onChange={e => edit(item.id, { status: e.target.value })}>
        <option value="open">{ar ? 'مفتوحة' : 'Open'}</option><option value="in_progress">{ar ? 'قيد المعالجة' : 'In progress'}</option><option value="resolved">{ar ? 'تم الحل' : 'Resolved'}</option>
      </select></label>
      <label>{ar ? 'ملاحظة المسؤول' : 'Admin note'} <textarea value={item.admin_note || ''} onChange={e => edit(item.id, { admin_note: e.target.value })} /></label>
      <button className="btn btn-primary" disabled={busy} onClick={() => save(item)}><UiIcon name="save" />{ar ? 'حفظ الشكوى' : 'Save complaint'}</button>
    </article>)}
    {image && <div><button className="btn btn-ghost" onClick={() => setImage('')}>{ar ? 'إغلاق الصورة' : 'Close screenshot'}</button><img src={image} alt="Complaint screenshot" style={{ maxWidth: '100%' }} /></div>}
    <button className="btn btn-ghost" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 50))}>{ar ? 'السابق' : 'Previous'}</button>
    <button className="btn btn-ghost" disabled={next === null} onClick={() => setOffset(next)}>{ar ? 'التالي' : 'Next'}</button>
  </section>;
}

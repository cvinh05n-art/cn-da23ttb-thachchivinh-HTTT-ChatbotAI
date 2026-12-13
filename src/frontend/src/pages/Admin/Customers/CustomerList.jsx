import { useEffect, useMemo, useState } from 'react';
import { Search, RefreshCw, Users, Eye, X } from 'lucide-react';
import api from '../../../services/api';
import './UserManagement.css';

const dateText = (v) => v ? new Date(v).toLocaleDateString('vi-VN') : '—';
export default function CustomerList() {
  const [rows, setRows] = useState([]); const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null);
  const load = async () => { try { setLoading(true); setError(''); const r = await api.get('/admin-users/customers'); setRows(r.data.data || []); } catch(e) { setError(e.response?.data?.message || 'Không thể tải khách hàng.'); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);
  const filtered = useMemo(() => rows.filter(x => [x.FullName,x.Email,x.Phone].some(v => String(v || '').toLowerCase().includes(search.toLowerCase()))), [rows,search]);
  return <section className="admin-users-page">
    <div className="um-heading"><div><h1>Quản lý khách hàng</h1><p>Theo dõi thông tin và danh sách khách hàng đã đăng ký.</p></div><button className="um-button secondary" onClick={load}><RefreshCw size={16}/> Làm mới</button></div>
    <div className="um-stats"><Users/><div><span>Tổng khách hàng</span><strong>{rows.length}</strong></div></div>
    <div className="um-toolbar"><div className="um-search"><Search size={17}/><input placeholder="Tìm theo tên, email hoặc số điện thoại..." value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
    {error && <div className="um-error">{error}</div>}
    <div className="um-table-wrap"><table className="um-table"><thead><tr><th>Mã KH</th><th>Họ và tên</th><th>Email</th><th>Điện thoại</th><th>Ngày tham gia</th><th></th></tr></thead><tbody>
      {loading ? <tr><td colSpan="6" className="um-empty">Đang tải dữ liệu...</td></tr> : filtered.length ? filtered.map(c=><tr key={c.UserID}><td>#{c.UserID}</td><td><b>{c.FullName}</b></td><td>{c.Email}</td><td>{c.Phone || '—'}</td><td>{dateText(c.CreatedAt)}</td><td><button className="um-icon-btn" title="Xem chi tiết" onClick={()=>setSelected(c)}><Eye size={17}/></button></td></tr>) : <tr><td colSpan="6" className="um-empty">Không tìm thấy khách hàng.</td></tr>}
    </tbody></table></div>
    {selected && <div className="um-modal-backdrop" onClick={()=>setSelected(null)}><div className="um-modal" onClick={e=>e.stopPropagation()}><button className="um-close" onClick={()=>setSelected(null)}><X/></button><h2>Thông tin khách hàng</h2><p><b>Mã khách hàng:</b> #{selected.UserID}</p><p><b>Họ tên:</b> {selected.FullName}</p><p><b>Email:</b> {selected.Email}</p><p><b>Điện thoại:</b> {selected.Phone || 'Chưa cập nhật'}</p><p><b>Ngày tham gia:</b> {dateText(selected.CreatedAt)}</p></div></div>}
  </section>;
}

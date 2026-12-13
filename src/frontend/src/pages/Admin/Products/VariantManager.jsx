import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Ban, RefreshCw, Plus, Trash2 } from 'lucide-react';
import api from '../../../services/api';
import './VariantManager.css';

const money = value => new Intl.NumberFormat('vi-VN').format(Number(value || 0)) + ' đ';

export default function VariantManager() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [attributes, setAttributes] = useState([{ name: 'Kích thước', values: 'S, M, L' }]);
  const [newPrice, setNewPrice] = useState('');
  const [newStock, setNewStock] = useState('0');
  const [adding, setAdding] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [p, v] = await Promise.all([api.get(`/products/${id}`), api.get(`/products/${id}/variants`)]);
      setProduct(p.data?.data);
      setVariants((v.data?.data || []).map(x => ({ ...x, Price: String(x.Price), Stock: String(x.Stock) })));
    } catch (e) { setError(e.response?.data?.message || 'Không tải được biến thể.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  const changeAttr = (index, key, value) => setAttributes(rows => rows.map((row, i) => i === index ? { ...row, [key]: value } : row));
  const combinations = attributes.reduce((rows, attr) => { const vals = attr.values.split(',').map(v => v.trim()).filter(Boolean); if (!attr.name.trim() || !vals.length) return rows; return rows.length ? rows.flatMap(row => vals.map(value => ({ ...row, [attr.name.trim()]: value }))) : vals.map(value => ({ [attr.name.trim()]: value })); }, []);
  const addVariants = async () => {
    if (!attributes.length || attributes.some(a => !a.name.trim() || !a.values.trim()) || !combinations.length) { setError('Nhập đầy đủ tên thuộc tính và giá trị.'); return; }
    const price = Number(newPrice || product?.BasePrice); const stock = Number(newStock);
    if (!(price > 0) || !Number.isInteger(stock) || stock < 0) { setError('Giá phải lớn hơn 0 và tồn kho là số nguyên không âm.'); return; }
    setAdding(true); setError('');
    try {
      await api.post(`/products/${id}/variants`, { attributes: attributes.map(a => ({ name: a.name.trim(), values: a.values.split(',').map(v => v.trim()).filter(Boolean) })), variants: combinations.map((attrs, i) => ({ sku: `SP-${id}-${Date.now()}-${i + 1}`, price, stock, attributes: attrs })) });
      setShowAdd(false); setAttributes([{ name: 'Kích thước', values: 'S, M, L' }]); setNewPrice(''); setNewStock('0'); await load();
    } catch (e) { setError(e.response?.data?.message || 'Không thể thêm biến thể.'); }
    finally { setAdding(false); }
  };

  const change = (variantId, key, value) => setVariants(rows => rows.map(row => row.VariantID === variantId ? { ...row, [key]: value } : row));
  const save = async row => {
    setSaving(row.VariantID); setError('');
    try {
      await api.patch(`/products/${id}/variants/${row.VariantID}`, { price: Number(row.Price), stock: Number(row.Stock) });
      alert('Đã lưu biến thể.'); await load();
    } catch (e) { setError(e.response?.data?.message || 'Lưu biến thể thất bại.'); }
    finally { setSaving(null); }
  };
  const deactivate = async row => {
    if (!window.confirm(`Ngừng bán biến thể ${row.SKU}? Dữ liệu đơn hàng cũ vẫn được giữ.`)) return;
    try { await api.delete(`/products/${id}/variants/${row.VariantID}`); await load(); }
    catch (e) { setError(e.response?.data?.message || 'Không thể ngừng bán biến thể.'); }
  };
  const reactivate = async row => {
    try {
      await api.patch(`/products/${id}/variants/${row.VariantID}`, { price: Number(row.Price), stock: Number(row.Stock), reactivate: true });
      await load();
    } catch (e) { setError(e.response?.data?.message || 'Không thể kích hoạt biến thể.'); }
  };

  return <main className="variant-manager-page">
    <button className="vm-back" onClick={() => navigate(`/admin/products/edit/${id}`)}><ArrowLeft size={17}/> Quay lại sản phẩm</button>
    <header className="vm-heading"><div><h1>Quản lý biến thể</h1><p>{product?.ProductName || `Sản phẩm #${id}`}</p></div><button onClick={load} className="vm-refresh"><RefreshCw size={16}/> Tải lại</button></header>
    <div className="vm-note">Tại đây có thể cập nhật giá và tồn kho, hoặc ngừng bán biến thể. Biến thể đã có trong đơn hàng không bị xóa khỏi lịch sử.</div>
    {error && <div className="vm-error">{error}</div>}
    <div className="vm-add-bar"><button onClick={() => setShowAdd(v => !v)}><Plus size={16}/>{showAdd ? 'Đóng form thêm' : 'Thêm biến thể'}</button></div>
    {showAdd && <section className="vm-add-panel"><h2>Tạo tổ hợp biến thể mới</h2><p>Nhập mỗi thuộc tính và các giá trị cách nhau bằng dấu phẩy. Hệ thống tạo tổ hợp tự động.</p>{attributes.map((attr, index) => <div className="vm-attr-row" key={index}><label>Tên thuộc tính<input value={attr.name} onChange={e => changeAttr(index, 'name', e.target.value)} placeholder="Ví dụ: Màu sắc"/></label><label>Các giá trị<input value={attr.values} onChange={e => changeAttr(index, 'values', e.target.value)} placeholder="Ví dụ: Đen, Trắng"/></label><button className="vm-icon-button" onClick={() => setAttributes(rows => rows.filter((_, i) => i !== index))} disabled={attributes.length === 1}><Trash2 size={16}/></button></div>)}<button className="vm-secondary" onClick={() => setAttributes(rows => [...rows, { name: '', values: '' }])}><Plus size={15}/> Thêm thuộc tính</button><div className="vm-new-fields"><label>Giá áp dụng<input type="number" min="1" value={newPrice} onChange={e => setNewPrice(e.target.value)} placeholder={String(product?.BasePrice || '')}/></label><label>Tồn kho mỗi tổ hợp<input type="number" min="0" value={newStock} onChange={e => setNewStock(e.target.value)}/></label></div><p><strong>{combinations.length} tổ hợp sẽ được tạo</strong></p><button onClick={addVariants} disabled={adding}>{adding ? 'Đang thêm...' : 'Tạo biến thể'}</button></section>}
    {loading ? <p>Đang tải biến thể...</p> : variants.length === 0 ? <div className="vm-empty">Sản phẩm chưa có biến thể. Hãy tạo biến thể mới ở khung phía trên.</div> :
      <div className="vm-table-wrap"><table className="vm-table"><thead><tr><th>SKU</th><th>Thuộc tính</th><th>Giá bán (VNĐ)</th><th>Tồn kho</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
        {variants.map(row => <tr key={row.VariantID} className={!row.IsActive ? 'vm-inactive' : ''}>
          <td>{row.SKU}</td><td>{row.Attributes?.join(' / ') || 'Chưa có thuộc tính'}</td>
          <td><input aria-label="Giá bán" type="number" min="1" value={row.Price} onChange={e => change(row.VariantID, 'Price', e.target.value)} /></td>
          <td><input aria-label="Tồn kho" type="number" min="0" step="1" value={row.Stock} onChange={e => change(row.VariantID, 'Stock', e.target.value)} /></td>
          <td><span className={row.IsActive ? 'vm-status active' : 'vm-status'}>{row.IsActive ? 'Đang bán' : 'Ngừng bán'}</span></td>
          <td className="vm-actions"><button onClick={() => save(row)} disabled={saving === row.VariantID}><Save size={15}/>{saving === row.VariantID ? 'Đang lưu' : 'Lưu'}</button>{row.IsActive ? <button className="danger" onClick={() => deactivate(row)}><Ban size={15}/>Ngừng bán</button> : <button onClick={() => reactivate(row)}><RefreshCw size={15}/>Mở bán</button>}</td>
        </tr>)}
      </tbody></table></div>}
    <div className="vm-footer"><Link to="/admin/products">Về danh sách sản phẩm</Link></div>
  </main>;
}

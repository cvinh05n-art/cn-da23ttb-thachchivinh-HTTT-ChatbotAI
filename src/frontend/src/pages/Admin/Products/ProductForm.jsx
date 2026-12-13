import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import api from '../../../services/api';
import './ProductForm.css';

const initialForm = { name:'', code:'', categoryId:'', description:'', price:'', image:'', status:'Đang bán' };
const makeCombinations = (attributes) => attributes.reduce((rows, attr) => {
  const values = attr.values.split(',').map(x => x.trim()).filter(Boolean);
  if (!attr.name.trim() || !values.length) return rows;
  if (!rows.length) return values.map(value => ({ [attr.name.trim()]: value }));
  return rows.flatMap(row => values.map(value => ({ ...row, [attr.name.trim()]: value })));
}, []);

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [categories,setCategories] = useState([]);
  const [form,setForm] = useState(initialForm);
  const [attributes,setAttributes] = useState([{name:'Kích thước',values:'S, M, L'}]);
  const [existingVariantCount,setExistingVariantCount] = useState(0);
  const [variantStock,setVariantStock] = useState('10');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const combinations = useMemo(() => makeCombinations(attributes),[attributes]);

  useEffect(() => {
    (async () => {
      try {
        const r=await api.get('/categories'); setCategories(r.data?.data||[]);
        if(id){
          const p=await api.get(`/products/${id}`); const x=p.data.data;
          setForm({name:x.ProductName||'',code:String(x.ProductID),categoryId:String(x.CategoryID||''),description:x.Description||'',price:x.BasePrice||'',image:x.Images?.find(i=>i.IsPrimary)?.ImageURL||'',status:x.Status==='Inactive'?'Ngừng bán':'Đang bán'});
          setExistingVariantCount(x.Variants?.length || 0);
          setAttributes([{name:'',values:''}]);
        }
      } catch(e){setError(e.response?.data?.message||'Không tải được dữ liệu biểu mẫu');}
    })();
  },[id]);

  const change=e=>setForm(current=>({...current,[e.target.name]:e.target.value}));
  const updateAttribute=(index,key,value)=>setAttributes(current=>current.map((a,i)=>i===index?{...a,[key]:value}:a));
  const submit=async e=>{
    e.preventDefault(); setError('');
    if(!form.name.trim()||!form.categoryId||Number(form.price)<=0){setError('Vui lòng nhập tên, danh mục và giá hợp lệ.');return;}
    if(!id && (!combinations.length || attributes.some(a=>!a.name.trim()||!a.values.trim()))){setError('Hãy khai báo ít nhất một thuộc tính và giá trị cho biến thể.');return;}
    if(id && combinations.length && attributes.some(a=>!a.name.trim()||!a.values.trim())){setError('Vui lòng điền đầy đủ tên thuộc tính và các giá trị, hoặc xóa dòng chưa sử dụng.');return;}
    setBusy(true);
    try{
      const data={...form,categoryId:Number(form.categoryId),price:Number(form.price)};
      if(id) {
        await api.put(`/products/${id}`,data);
        if(combinations.length) {
          data.attributes=attributes.map(a=>({name:a.name.trim(),values:a.values.split(',').map(v=>v.trim()).filter(Boolean)}));
          data.variants=combinations.map((values,index)=>({sku:`${form.code||'SP'}-${Date.now()}-${index+1}`,price:Number(form.price),stock:Number(variantStock),attributes:values}));
          await api.post(`/products/${id}/variants`,data);
        }
      }
      else {
        data.attributes=attributes.map(a=>({name:a.name.trim(),values:a.values.split(',').map(v=>v.trim()).filter(Boolean)}));
        data.variants=combinations.map((values,index)=>({sku:`${form.code||'SP'}-${index+1}`,price:Number(form.price),stock:Number(variantStock),attributes:values}));
        await api.post('/products',data);
      }
      alert(id?'Cập nhật thông tin sản phẩm thành công':'Thêm sản phẩm và biến thể thành công');
      navigate('/admin/products');
    }catch(e){setError(e.response?.data?.message||'Lưu sản phẩm thất bại');}
    finally{setBusy(false);}
  };

  return <div className="product-form-page">
    <div className="product-form-heading"><button type="button" onClick={()=>navigate('/admin/products')}><ArrowLeft size={17}/> Quay lại</button><h1>{id?'Chỉnh sửa sản phẩm':'Thêm sản phẩm mới'}</h1><p>Quản lý thông tin và các thuộc tính biến thể của sản phẩm.</p></div>
    <form onSubmit={submit} className="product-form-main">
      <section className="form-section"><h2>Thông tin cơ bản</h2><div className="form-grid">
        <label className="form-group">Tên sản phẩm *<input name="name" value={form.name} onChange={change} required/></label>
        <label className="form-group">Mã sản phẩm<input name="code" value={form.code} onChange={change} placeholder="Tự sinh nếu bỏ trống"/></label>
        <label className="form-group">Danh mục *<select name="categoryId" value={form.categoryId} onChange={change} required><option value="">Chọn danh mục</option>{categories.map(c=><option key={c.CategoryID} value={c.CategoryID}>{c.CategoryName}</option>)}</select></label>
        <label className="form-group">Giá bán mặc định (VNĐ) *<input type="number" min="1" name="price" value={form.price} onChange={change} required/></label>
        <label className="form-group">Trạng thái<select name="status" value={form.status} onChange={change}><option>Đang bán</option><option>Ngừng bán</option></select></label>
        <label className="form-group">URL hình ảnh<input name="image" value={form.image} onChange={change} placeholder="https://..."/></label>
        <label className="form-group full-width">Mô tả<textarea name="description" rows="4" value={form.description} onChange={change}/></label>
      </div></section>
      {!id && <section className="form-section variant-builder"><div className="variant-builder-heading"><div><h2>Thuộc tính biến thể</h2><p>Ví dụ: Kích thước = S, M, L; Màu sắc = Đen, Trắng. Hệ thống tự tạo các tổ hợp.</p></div><button type="button" className="variant-add-button" onClick={()=>setAttributes(current=>[...current,{name:'',values:''}])}><Plus size={16}/> Thêm thuộc tính</button></div>
        {attributes.map((a,index)=><div className="variant-attribute-row" key={index}><label className="form-group">Tên thuộc tính<input value={a.name} onChange={e=>updateAttribute(index,'name',e.target.value)} placeholder="Ví dụ: Chất liệu"/></label><label className="form-group">Các giá trị, phân cách bằng dấu phẩy<input value={a.values} onChange={e=>updateAttribute(index,'values',e.target.value)} placeholder="Ví dụ: Cotton, Linen"/></label><button type="button" className="variant-remove-button" disabled={attributes.length===1} onClick={()=>setAttributes(current=>current.filter((_,i)=>i!==index))} aria-label="Xóa thuộc tính"><Trash2 size={17}/></button></div>)}
        <label className="form-group variant-stock">Tồn kho ban đầu cho mỗi tổ hợp<input type="number" min="0" value={variantStock} onChange={e=>setVariantStock(e.target.value)}/></label>
        <div className="variant-preview"><strong>{combinations.length} tổ hợp biến thể sẽ được tạo</strong>{combinations.length>0&&<ul>{combinations.slice(0,12).map((v,i)=><li key={i}>{Object.entries(v).map(([k,val])=>`${k}: ${val}`).join(' / ')}</li>)}</ul>}{combinations.length>12&&<small>Và {combinations.length-12} tổ hợp khác...</small>}</div>
      </section>}
      {id&&<section className="form-section variant-builder"><div className="variant-builder-heading"><div><h2>Bổ sung biến thể</h2><p>Hiện có {existingVariantCount} biến thể. Có thể thêm kích thước, màu sắc hoặc thuộc tính khác; biến thể cũ và tồn kho không bị xóa.</p></div></div>{attributes.map((a,index)=><div className="variant-attribute-row" key={index}><label className="form-group">Tên thuộc tính<input value={a.name} onChange={e=>updateAttribute(index,'name',e.target.value)} placeholder="Ví dụ: Kích thước"/></label><label className="form-group">Các giá trị, phân cách bằng dấu phẩy<input value={a.values} onChange={e=>updateAttribute(index,'values',e.target.value)} placeholder="Ví dụ: S, M, L, XL"/></label><button type="button" className="variant-remove-button" disabled={attributes.length===1} onClick={()=>setAttributes(current=>current.filter((_,i)=>i!==index))} aria-label="Xóa thuộc tính"><Trash2 size={17}/></button></div>)}<button type="button" className="variant-add-button" onClick={()=>setAttributes(current=>[...current,{name:'',values:''}])}><Plus size={16}/> Thêm thuộc tính</button><label className="form-group variant-stock">Tồn kho ban đầu cho mỗi tổ hợp<input type="number" min="0" value={variantStock} onChange={e=>setVariantStock(e.target.value)}/></label><div className="variant-preview"><strong>{combinations.length} tổ hợp mới sẽ được thêm</strong>{combinations.length>0&&<ul>{combinations.slice(0,12).map((v,i)=><li key={i}>{Object.entries(v).map(([k,val])=>`${k}: ${val}`).join(' / ')}</li>)}</ul>}</div></section>}
      {error&&<p className="product-form-error">{error}</p>}
      <button type="submit" disabled={busy}><Save size={17}/>{busy?'Đang lưu...':'Lưu sản phẩm'}</button>
    </form>
  </div>;
}

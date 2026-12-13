import {useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {Search,Plus,Edit,Trash2,Package,RefreshCw} from 'lucide-react';
import api from '../../../services/api';
import './ProductList.css';
export default function ProductList(){
 const [products,setProducts]=useState([]),[search,setSearch]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState(''); const navigate=useNavigate();
 const load=async()=>{try{setLoading(true);setError('');const r=await api.get('/products');setProducts(r.data?.data||[]);}catch(e){setError(e.response?.data?.message||'Không tải được sản phẩm');}finally{setLoading(false)}};
 useEffect(()=>{load()},[]);
 const remove=async(id)=>{if(!confirm('Xóa sản phẩm này?'))return;try{await api.delete(`/products/${id}`);await load();}catch(e){alert(e.response?.data?.message||'Xóa sản phẩm thất bại')}};
 const filtered=products.filter(p=>(p.ProductName||'').toLowerCase().includes(search.toLowerCase()));
 const money=n=>Number(n||0).toLocaleString('vi-VN')+'đ';
 return <div className="admin-products"><div className="product-page-heading"><div><h1>Quản lý sản phẩm</h1><p>Dữ liệu trực tiếp từ cơ sở dữ liệu ShopTT.</p></div><Link to="/admin/products/add" className="product-add-btn"><Plus size={18}/>Thêm sản phẩm</Link></div>
 <div className="product-summary"><div className="product-summary-card"><Package/><div><span>Tổng sản phẩm</span><h3>{products.length}</h3></div></div></div>
 <div className="product-list-container"><div className="product-list-toolbar"><div className="product-search"><Search size={18}/><input placeholder="Tìm tên sản phẩm..." value={search} onChange={e=>setSearch(e.target.value)}/></div><button type="button" onClick={load}><RefreshCw size={16}/> Làm mới</button></div>
 {loading?<p>Đang tải sản phẩm...</p>:error?<p role="alert">{error}</p>:<div className="table-responsive"><table className="admin-table"><thead><tr><th>ID</th><th>Sản phẩm</th><th>Danh mục</th><th>Giá</th><th>Tồn kho</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{filtered.map(p=><tr key={p.ProductID}><td>#{p.ProductID}</td><td><div style={{display:'flex',alignItems:'center',gap:10}}>{p.ImageURL&&<img src={p.ImageURL} alt="" width="44" height="44" style={{objectFit:'cover',borderRadius:6}}/>}<span>{p.ProductName}</span></div></td><td>{p.CategoryName||'Chưa phân loại'}</td><td>{money(p.BasePrice)}</td><td>{p.Stock??0}</td><td>{p.Status==='Active'?'Đang bán':'Ngừng bán'}</td><td><button title="Sửa" onClick={()=>navigate(`/admin/products/edit/${p.ProductID}`)}><Edit size={16}/></button><button title="Xóa" onClick={()=>remove(p.ProductID)}><Trash2 size={16}/></button></td></tr>)}</tbody></table>{!filtered.length&&<p>Không có sản phẩm phù hợp.</p>}</div>}</div></div>
}

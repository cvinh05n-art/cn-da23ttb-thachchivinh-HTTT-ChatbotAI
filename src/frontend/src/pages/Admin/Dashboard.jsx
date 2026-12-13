import { useEffect, useMemo, useState } from 'react';
import { DollarSign, ShoppingBag, Users, Package, TrendingUp, ArrowUpRight, Clock, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import './Dashboard.css';

const money = value => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(value) || 0);
const dateText = value => value ? new Date(value).toLocaleDateString('vi-VN') : '—';
const statusText = status => ({ Pending:'Chờ xác nhận', Confirmed:'Đã xác nhận', Processing:'Đang xử lý', Shipped:'Đang giao', Delivered:'Hoàn thành', Cancelled:'Đã hủy' }[status] || status || 'Không rõ');
const statusClass = status => ({ Pending:'pending', Confirmed:'shipping', Processing:'shipping', Shipped:'shipping', Delivered:'completed', Cancelled:'cancelled' }[status] || 'pending');

function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try { const response = await api.get('/admin/dashboard/summary'); setData(response.data?.data || null); }
    catch (err) { setError(err.response?.data?.message || 'Không thể tải dữ liệu tổng quan.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const stats = data?.stats || {};
  const months = useMemo(() => {
    const source = new Map((data?.revenueByMonth || []).map(item => [Number(item.Month), Number(item.Revenue) || 0]));
    return Array.from({ length: 12 }, (_, i) => ({ label:`T${i+1}`, value:source.get(i+1) || 0 }));
  }, [data]);
  const maxRevenue = Math.max(1, ...months.map(x => x.value));
  const cards = [
    { title:'Tổng doanh thu', value:money(stats.totalRevenue), icon:<DollarSign size={22}/>, color:'brown' },
    { title:'Tổng đơn hàng', value:Number(stats.totalOrders || 0).toLocaleString('vi-VN'), icon:<ShoppingBag size={22}/>, color:'blue' },
    { title:'Khách hàng', value:Number(stats.totalCustomers || 0).toLocaleString('vi-VN'), icon:<Users size={22}/>, color:'green' },
    { title:'Sản phẩm', value:Number(stats.totalProducts || 0).toLocaleString('vi-VN'), icon:<Package size={22}/>, color:'orange' }
  ];
  return <div className="dashboard">
    <div className="dashboard-heading"><div><h1>Tổng quan</h1><p>Dữ liệu hoạt động được cập nhật trực tiếp từ hệ thống ShopTT.</p></div><div className="dashboard-heading-actions"><div className="dashboard-date"><Clock size={16}/><span>{new Date().toLocaleDateString('vi-VN', { month:'long', year:'numeric' })}</span></div><button className="dashboard-refresh" onClick={load} disabled={loading}><RefreshCw size={15}/> Làm mới</button></div></div>
    {error && <div className="dashboard-error" role="alert">{error} <button onClick={load}>Thử lại</button></div>}
    <div className="dashboard-stats">{cards.map((item, i) => <div className="stat-card" key={item.title}><div className="stat-top"><span>{item.title}</span><div className={`stat-icon ${item.color}`}>{item.icon}</div></div><h2>{loading ? '...' : item.value}</h2><div className="stat-change"><TrendingUp size={14}/><small>{item.title === 'Tổng doanh thu' ? 'Đơn đã thanh toán / hoàn thành' : item.title === 'Tổng đơn hàng' ? `${Number(stats.pendingOrders || 0)} đơn đang chờ xác nhận` : 'Số liệu hiện tại'}</small></div></div>)}</div>
    <div className="dashboard-chart-section"><div className="section-heading"><div><h3>Doanh thu theo tháng</h3><p>Doanh thu đơn đã thanh toán hoặc hoàn thành trong năm hiện tại</p></div><span className="dashboard-year">{new Date().getFullYear()}</span></div><div className="chart-placeholder"><div className="chart-bars">{months.map(month => <div className="chart-column" key={month.label} title={`${month.label}: ${money(month.value)}`}><div className="chart-bar" style={{height:`${month.value ? Math.max(4, month.value/maxRevenue*100) : 2}%`}}/><span>{month.label}</span></div>)}</div></div></div>
    <div className="dashboard-bottom"><div className="dashboard-panel"><div className="section-heading"><div><h3>Đơn hàng gần đây</h3><p>Các đơn hàng mới nhất trong hệ thống</p></div><Link to="/admin/orders">Xem tất cả</Link></div><div className="table-wrapper"><table className="admin-table"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ngày đặt</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>{(data?.recentOrders || []).map(order => <tr key={order.OrderID}><td>#{order.OrderID}</td><td>{order.CustomerName || 'Khách hàng'}</td><td>{dateText(order.CreatedAt)}</td><td>{money(order.TotalAmount)}</td><td><span className={`order-status ${statusClass(order.OrderStatus)}`}>{statusText(order.OrderStatus)}</span></td></tr>)}{!loading && !data?.recentOrders?.length && <tr><td colSpan="5" className="dashboard-empty">Chưa có đơn hàng.</td></tr>}</tbody></table></div></div>
    <div className="dashboard-panel"><div className="section-heading"><div><h3>Sản phẩm bán chạy</h3><p>Xếp theo tổng số lượng đã bán</p></div><ArrowUpRight size={19}/></div><div className="top-product-list">{(data?.topProducts || []).map((product, index) => <div className="top-product-item" key={`${product.ProductName}-${index}`}><div className="top-product-number">{index+1}</div><div className="top-product-info"><strong>{product.ProductName}</strong><small>Sản phẩm</small></div><div className="top-product-sold">{product.UnitsSold} đã bán</div></div>)}{!loading && !data?.topProducts?.length && <p className="dashboard-empty">Chưa có dữ liệu bán hàng.</p>}</div></div></div>
    {loading && <p className="dashboard-loading">Đang tải dữ liệu từ máy chủ...</p>}
  </div>;
}
export default Dashboard;

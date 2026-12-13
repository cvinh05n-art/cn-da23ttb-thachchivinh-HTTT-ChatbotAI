import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Package, Tags, ShoppingBag, Users, UserCog, Store, LogOut, Menu, Bell, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import './AdminLayout.css';

function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('shoptt_user') || '{}'); } catch { return {}; }
  });
  const menuItems = [
    { title: 'Tổng quan', path: '/admin', icon: <LayoutDashboard size={19} /> },
    { title: 'Sản phẩm', path: '/admin/products', icon: <Package size={19} /> },
    { title: 'Danh mục', path: '/admin/categories', icon: <Tags size={19} /> },
    { title: 'Đơn hàng', path: '/admin/orders', icon: <ShoppingBag size={19} /> },
    { title: 'Khách hàng', path: '/admin/customers', icon: <Users size={19} /> },
    { title: 'Tài khoản quản trị', path: '/admin/accounts', icon: <UserCog size={19} /> }
  ];
  const pageTitle = useMemo(() => {
    const match = menuItems.find(item => item.path === location.pathname || (item.path !== '/admin' && location.pathname.startsWith(item.path)));
    if (location.pathname.includes('/products/add')) return 'Thêm sản phẩm';
    if (location.pathname.includes('/products/edit')) return 'Chỉnh sửa sản phẩm';
    return match?.title || 'Quản trị hệ thống';
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    if (!localStorage.getItem('token')) return;
    api.get('/auth/me').then(({ data }) => {
      if (!active || !data?.data) return;
      setCurrentUser(data.data);
      localStorage.setItem('shoptt_user', JSON.stringify(data.data));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const handleLogout = () => {
    if (!window.confirm('Bạn có chắc chắn muốn đăng xuất?')) return;
    localStorage.removeItem('token');
    localStorage.removeItem('shoptt_user');
    navigate('/login', { replace: true });
  };
  const displayName = currentUser.fullName || currentUser.FullName || currentUser.name || 'Quản trị viên';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'A';

  return <div className="admin-container">
    {sidebarOpen && <button className="admin-sidebar-backdrop" aria-label="Đóng menu" onClick={() => setSidebarOpen(false)} />}
    <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
      <div className="admin-logo"><Store size={25} /><span>ShopTT <small>ADMIN</small></span><button className="admin-sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Đóng menu"><X size={20}/></button></div>
      <div className="admin-menu-label">QUẢN LÝ HỆ THỐNG</div>
      <nav className="admin-nav">{menuItems.map(item => <NavLink key={item.path} to={item.path} end={item.path === '/admin'} className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>{item.icon}<span>{item.title}</span></NavLink>)}</nav>
      <div className="admin-sidebar-bottom">
        <button className="admin-nav-link logout-link" onClick={handleLogout}><LogOut size={19}/><span>Đăng xuất</span></button>
        <div className="admin-user"><div className="admin-avatar">{initial}</div><div className="admin-user-copy"><strong>{displayName}</strong><small>Quản trị viên</small></div></div>
      </div>
    </aside>
    <main className="admin-main">
      <header className="admin-header">
        <button className="admin-menu-toggle" onClick={() => setSidebarOpen(v => !v)} aria-label="Mở menu"><Menu size={22}/></button>
        <div className="admin-header-title"><h2>{pageTitle}</h2><p>Quản lý và theo dõi hoạt động ShopTT</p></div>
        <div className="admin-header-actions"><div className="admin-header-account"><span className="admin-header-avatar">{initial}</span><div><strong>{displayName}</strong><small>Quản trị viên</small></div></div><button className="admin-notification" title="Thông báo" aria-label="Thông báo"><Bell size={19}/></button></div>
      </header>
      <div className="admin-content"><Outlet/></div>
    </main>
  </div>;
}
export default AdminLayout;

import { BrowserRouter, Routes, Route } from 'react-router-dom';

import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';

import Profile from './pages/Profile/Profile';
import Wishlist from './pages/Wishlist/Wishlist';

import Home from './pages/Home/Home';
import Products from './pages/Products/Products';
import ProductDetail from './pages/ProductDetail/ProductDetail';
import Cart from './pages/Cart/Cart';
import Checkout from './pages/Checkout/Checkout';

import MyOrders from './pages/Orders/MyOrders';
import OrderDetail from './pages/Orders/OrderDetail';

import AdminLayout from './pages/Admin/AdminLayout';
import Dashboard from './pages/Admin/Dashboard';

import ProductList from './pages/Admin/Products/ProductList';
import ProductForm from './pages/Admin/Products/ProductForm';

import CategoryList from './pages/Admin/Categories/CategoryList';
import OrderList from './pages/Admin/Orders/OrderList';
import CustomerList from './pages/Admin/Customers/CustomerList';
import AdminAccountList from './pages/Admin/Accounts/AdminAccountList';
import Chatbot from './components/Chatbot';

// Trang quản trị tạm thời
function AdminPlaceholder({ title }) {
  return (
    <div style={{
      padding: '24px',
      background: '#fff',
      borderRadius: '10px',
      minHeight: '300px'
    }}>
      <h2>{title}</h2>
      <p>Chức năng đang được hoàn thiện.</p>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <>
      <Routes>

        {/* WEBSITE KHÁCH HÀNG */}
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<Profile />} />

        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/orders" element={<MyOrders />} />
        <Route path="/orders/:orderCode" element={<OrderDetail />} />

        {/* ADMIN */}
        <Route path="/admin" element={<AdminLayout />}>

          <Route index element={<Dashboard />} />

          {/* Sản phẩm */}
          <Route path="products" element={<ProductList />} />
          <Route path="products/add" element={<ProductForm />} />
          <Route path="products/edit/:id" element={<ProductForm />} />

          {/* Danh mục */}
          <Route path="categories" element={<CategoryList />} />

          {/* Đơn hàng */}
          <Route path="orders" element={<OrderList />} />

          {/* Khách hàng */}
          <Route path="customers" element={<CustomerList />} />

          {/* Tài khoản quản trị */}
          <Route path="accounts" element={<AdminAccountList />} />

        </Route>

      </Routes>
      <Chatbot />
      </>
    </BrowserRouter>
  );
}

export default App;
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';

import api from '../../services/api';
import './Auth.css';

function Login() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    email: '',
    password: ''
  });

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // =========================
  // LOGIN
  // =========================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError('');
    setLoading(true);

    try {
      const response = await api.post('/auth/login', {
        email: form.email.trim().toLowerCase(),
        password: form.password
      });

      const { user, token } = response.data.data;

      // Kiểm tra dữ liệu trả về
      if (!user || !token) {
        throw new Error('Dữ liệu đăng nhập không hợp lệ.');
      }

      // Chuẩn hóa thông tin vai trò
      const role = user.role || user.Role || 'Customer';

      const loggedInUser = {
        ...user,
        role
      };

      // Lưu token
      localStorage.setItem('token', token);

      // Lưu thông tin người dùng
      localStorage.setItem(
        'shoptt_user',
        JSON.stringify(loggedInUser)
      );

      // Điều hướng theo quyền
      if (role.toLowerCase() === 'admin') {
        navigate('/admin');
      } else {
        navigate('/');
      }

    } catch (err) {
      console.error('Login error:', err);

      setError(
        err.response?.data?.message ||
        err.message ||
        'Email hoặc mật khẩu không chính xác.'
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">

      <div className="auth-container">

        {/* BRAND */}
        <div className="auth-brand">
          <Link to="/">SHOPTT</Link>
          <span>FASHION STORE</span>
        </div>

        {/* HEADING */}
        <div className="auth-heading">
          <span>WELCOME BACK</span>
          <h1>Chào mừng trở lại!</h1>
          <p>Đăng nhập để tiếp tục mua sắm cùng ShopTT.</p>
        </div>

        {/* LOGIN FORM */}
        <form
          onSubmit={handleSubmit}
          className="auth-form"
        >

          <label>
            Email

            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Nhập địa chỉ email"
              required
            />
          </label>

          <label>
            Mật khẩu

            <div className="password-input">

              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Nhập mật khẩu"
                required
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword
                    ? 'Ẩn mật khẩu'
                    : 'Hiện mật khẩu'
                }
              >
                {showPassword
                  ? <EyeOff size={18} />
                  : <Eye size={18} />
                }
              </button>

            </div>
          </label>

          {/* ERROR */}
          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}

          {/* OPTIONS */}
          <div className="auth-extra">

            <label className="remember-option">
              <input type="checkbox" />
              Ghi nhớ đăng nhập
            </label>

            <Link to="/forgot-password">
              Quên mật khẩu?
            </Link>

          </div>

          {/* SUBMIT */}
          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}

            {!loading && <ArrowRight size={17} />}
          </button>

        </form>

        {/* REGISTER */}
        <div className="auth-switch">
          Chưa có tài khoản?
          <Link to="/register"> Đăng ký ngay</Link>
        </div>

        {/* BACK */}
        <Link to="/" className="auth-back">
          Quay lại trang chủ
        </Link>

      </div>

    </div>
  );
}

export default Login;
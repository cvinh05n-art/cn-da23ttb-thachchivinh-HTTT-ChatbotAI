import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';

import api from '../../services/api';
import './Auth.css';

function Register() {
    const navigate = useNavigate();

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const [form, setForm] = useState({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: ''
    });

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!form.fullName.trim()) {
            setError('Vui lòng nhập họ và tên.');
            return;
        }

        const email = form.email.trim().toLowerCase();

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(email)) {
            setError('Email không hợp lệ.');
            return;
        }

        const phone = form.phone.replace(/\s/g, '');
        const phoneRegex = /^(0|\+84)[0-9]{9,10}$/;

        if (!phoneRegex.test(phone)) {
            setError('Số điện thoại không hợp lệ.');
            return;
        }

        if (form.password.length < 8) {
            setError('Mật khẩu phải có ít nhất 8 ký tự.');
            return;
        }

        if (form.password !== form.confirmPassword) {
            setError('Mật khẩu xác nhận không khớp.');
            return;
        }

        try {
            setLoading(true);

            const response = await api.post('/auth/register', {
                fullName: form.fullName.trim(),
                email,
                phone,
                password: form.password
            });

            if (!response.data || !response.data.success) {
                setError(
                    response.data?.message || 'Đăng ký thất bại.'
                );
                return;
            }

            alert('Đăng ký tài khoản thành công! Vui lòng đăng nhập.');

            navigate('/login');

        } catch (err) {
            console.error('REGISTER ERROR:', err);

            setError(
                err.response?.data?.message ||
                'Không thể kết nối đến máy chủ. Vui lòng thử lại.'
            );

        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container register-container">

                <div className="auth-brand">
                    <Link to="/">SHOPTT</Link>
                    <span>FASHION STORE</span>
                </div>

                <div className="auth-heading">
                    <span>JOIN OUR COMMUNITY</span>
                    <h1>Tạo tài khoản</h1>
                    <p>Đăng ký để trải nghiệm mua sắm tại ShopTT.</p>
                </div>

                <form onSubmit={handleSubmit} className="auth-form">

                    <label>
                        Họ và tên

                        <input
                            type="text"
                            name="fullName"
                            value={form.fullName}
                            onChange={handleChange}
                            placeholder="Nhập họ và tên"
                            required
                        />
                    </label>

                    <label>
                        Email

                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            placeholder="example@email.com"
                            required
                        />
                    </label>

                    <label>
                        Số điện thoại

                        <input
                            type="tel"
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            placeholder="Nhập số điện thoại"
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
                                placeholder="Tối thiểu 8 ký tự"
                                required
                            />

                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                            >
                                {showPassword ? (
                                    <EyeOff size={18} />
                                ) : (
                                    <Eye size={18} />
                                )}
                            </button>
                        </div>
                    </label>

                    <label>
                        Xác nhận mật khẩu

                        <div className="password-input">
                            <input
                                type={showConfirm ? 'text' : 'password'}
                                name="confirmPassword"
                                value={form.confirmPassword}
                                onChange={handleChange}
                                placeholder="Nhập lại mật khẩu"
                                required
                            />

                            <button
                                type="button"
                                onClick={() => setShowConfirm(!showConfirm)}
                            >
                                {showConfirm ? (
                                    <EyeOff size={18} />
                                ) : (
                                    <Eye size={18} />
                                )}
                            </button>
                        </div>
                    </label>

                    {error && (
                        <div className="auth-error">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="auth-submit"
                        disabled={loading}
                    >
                        {loading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}

                        {!loading && <ArrowRight size={17} />}
                    </button>

                </form>

                <div className="auth-switch">
                    Đã có tài khoản?
                    <Link to="/login"> Đăng nhập</Link>
                </div>

                <Link to="/" className="auth-back">
                    Quay lại trang chủ
                </Link>

            </div>
        </div>
    );
}

export default Register;
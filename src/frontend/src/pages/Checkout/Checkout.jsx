// Vai trò tệp: Màn hình React cho khu vực Checkout; component chịu trách nhiệm tải dữ liệu, xử lý tương tác và dựng giao diện.
// Component được dùng trong cây giao diện; các import bên dưới cung cấp dữ liệu, điều hướng và kiểu hiển thị.

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  MapPin,
  CreditCard,
  Banknote,
  ShoppingBag,
  ArrowLeft,
  CheckCircle2,
  Copy
} from 'lucide-react';

import './Checkout.css';
import api from '../../services/api';

const formatPrice = (price) =>
  price.toLocaleString('vi-VN') + 'đ';

function Checkout() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderCode, setOrderCode] = useState('');
  const [bankTransfer, setBankTransfer] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedField, setCopiedField] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    note: ''
  });

  useEffect(() => {
    // Danh sách này được trang giỏ hàng lưu trước khi điều hướng tới checkout.
    const checkoutItems = JSON.parse(
      localStorage.getItem('shoptt_checkout') || '[]'
    );

    setItems(checkoutItems);

    // Tự điền thông tin tài khoản đã đăng nhập nếu có.
    const savedUser = JSON.parse(localStorage.getItem('shoptt_user') || 'null');
    if (savedUser) {
      setForm((current) => ({
        ...current,
        fullName: savedUser.FullName || savedUser.fullName || current.fullName,
        phone: savedUser.Phone || savedUser.phone || current.phone,
        email: savedUser.Email || savedUser.email || current.email
      }));
    }
  }, []);

  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const shippingFee = subtotal >= 500000 || subtotal === 0
    ? 0
    : 30000;

  const total = subtotal + shippingFee;

  const copyPaymentValue = async (value, field) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(''), 1800);
    } catch {
      alert('Không thể sao chép tự động. Vui lòng chọn và sao chép nội dung.');
    }
  };

  const handleChange = (e) => {
    // Dùng thuộc tính name của input để cập nhật đúng trường trong form.
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (items.length === 0) {
      alert('Không có sản phẩm để thanh toán.');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Vui lòng đăng nhập trước khi đặt hàng.');
      navigate('/login');
      return;
    }

    const phoneRegex = /^(0|\+84)[0-9]{9,10}$/;
    if (!phoneRegex.test(form.phone.replace(/\s/g, ''))) {
      alert('Số điện thoại không hợp lệ.');
      return;
    }

    try {
      setSubmitting(true);
      const shippingAddress = [form.address, form.city].filter(Boolean).join(', ');
      const response = await api.post('/orders', {
        recipientName: form.fullName,
        phone: form.phone,
        shippingAddress,
        paymentMethod,
        items: items.map((item) => ({
          variantId: Number(item.variantId),
          quantity: Number(item.quantity)
        }))
      });

      const created = response.data.data;
      const cart = JSON.parse(localStorage.getItem('shoptt_cart') || '[]');
      const remainingCart = [...cart];
      items.forEach((checkoutItem) => {
        const index = remainingCart.findIndex((cartItem) =>
          Number(cartItem.variantId) === Number(checkoutItem.variantId) &&
          cartItem.quantity >= checkoutItem.quantity
        );
        if (index !== -1) {
          remainingCart[index].quantity -= checkoutItem.quantity;
          if (remainingCart[index].quantity <= 0) remainingCart.splice(index, 1);
        }
      });
      localStorage.setItem('shoptt_cart', JSON.stringify(remainingCart));
      localStorage.removeItem('shoptt_checkout');
      setOrderCode(created.orderCode || `ST${created.orderId}`);
      setBankTransfer(created.bankTransfer || null);
      setOrderSuccess(true);
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể tạo đơn hàng. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (orderSuccess) {
    return (
      <div className="checkout-success container">

        <CheckCircle2 size={65} />

        <h1>Đơn hàng đã được tạo!</h1>

        <p>
          ShopTT đã ghi nhận đơn hàng của bạn. Vui lòng kiểm tra thông tin bên dưới.
        </p>

        <div className="success-order-code">
          Mã đơn hàng: <strong>{orderCode}</strong>
        </div>

        <p className="success-note">
          Đơn hàng đã được lưu. Đây chưa phải xác nhận thanh toán.
        </p>

        {bankTransfer ? (
          <section className="bank-transfer-panel">
            <h2>Thông tin chuyển khoản</h2>
            <p className="bank-transfer-warning">
              Vui lòng chuyển đúng số tiền và ghi chính xác nội dung chuyển khoản bên dưới.
              Đơn hàng chỉ được xác nhận thanh toán sau khi ShopTT kiểm tra giao dịch.
            </p>
            {bankTransfer.qrUrl ? (
              <img className="bank-transfer-qr" src={bankTransfer.qrUrl} alt="Mã QR chuyển khoản VietQR" />
            ) : (
              <p className="bank-transfer-missing">
                ShopTT chưa cấu hình thông tin tài khoản ngân hàng. Vui lòng liên hệ cửa hàng để nhận thông tin chuyển khoản.
              </p>
            )}
            <div className="bank-transfer-details">
              {bankTransfer.bankBin && <p><span>Mã ngân hàng:</span> {bankTransfer.bankBin}</p>}
              {bankTransfer.accountNo && (
                <div className="transfer-copy-row"><span>Số tài khoản:</span><strong>{bankTransfer.accountNo}</strong>
                  <button type="button" onClick={() => copyPaymentValue(bankTransfer.accountNo, 'account')}><Copy size={14} /> {copiedField === 'account' ? 'Đã sao chép' : 'Sao chép'}</button>
                </div>
              )}
              {bankTransfer.accountName && <p><span>Chủ tài khoản:</span> <strong>{bankTransfer.accountName}</strong></p>}
              <p><span>Số tiền:</span> <strong className="transfer-amount">{formatPrice(bankTransfer.amount)}</strong></p>
              <div className="transfer-copy-row transfer-content-row"><span>Nội dung chuyển khoản:</span><strong>{bankTransfer.transferDescription}</strong>
                <button type="button" onClick={() => copyPaymentValue(bankTransfer.transferDescription, 'description')}><Copy size={14} /> {copiedField === 'description' ? 'Đã sao chép' : 'Sao chép'}</button>
              </div>
            </div>
            <p className="bank-transfer-pending">Trạng thái thanh toán: Chờ thanh toán</p>
          </section>
        ) : (
          <section className="bank-transfer-panel">
            <h2>Phương thức thanh toán: COD</h2>
            <p>Đơn hàng đang chờ cửa hàng xác nhận. Bạn sẽ thanh toán khi nhận hàng.</p>
            <p className="bank-transfer-pending">Trạng thái thanh toán: Chưa thanh toán</p>
          </section>
        )}

        <div className="success-actions">
          <Link to="/products">
            Tiếp tục mua sắm
          </Link>

          <Link to="/">
            Về trang chủ
          </Link>
        </div>

      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="checkout-empty container">
        <ShoppingBag size={45} />

        <h2>Chưa có sản phẩm thanh toán</h2>

        <p>Vui lòng quay lại giỏ hàng để lựa chọn sản phẩm.</p>

        <Link to="/products">Tiếp tục mua sắm</Link>
      </div>
    );
  }

  return (
    <div className="checkout-page">

      <section className="checkout-banner">
        <div className="container">
          <span>SHOPTT / CHECKOUT</span>
          <h1>Thanh toán</h1>
          <p>Hoàn tất thông tin để đặt hàng.</p>
        </div>
      </section>

      <main className="container checkout-main">

        <div className="checkout-breadcrumb">
          <Link to="/">Trang chủ</Link>
          <span>/</span>
          <Link to="/cart">Giỏ hàng</Link>
          <span>/</span>
          <span>Thanh toán</span>
        </div>

        <form
          className="checkout-layout"
          onSubmit={handleSubmit}
        >

          {/* CUSTOMER INFORMATION */}
          <section className="checkout-information">

            <div className="checkout-card">

              <div className="checkout-card-title">
                <MapPin size={20} />
                <h2>Thông tin nhận hàng</h2>
              </div>

              <div className="checkout-form-grid">

                <label>
                  Họ và tên *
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
                  Số điện thoại *
                  <input
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="Nhập số điện thoại"
                    required
                  />
                </label>

                <label className="full-width">
                  Email
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="example@email.com"
                  />
                </label>

                <label className="full-width">
                  Địa chỉ nhận hàng *
                  <input
                    type="text"
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Số nhà, tên đường, phường/xã..."
                    required
                  />
                </label>

                <label className="full-width">
                  Tỉnh / Thành phố *
                  <input
                    type="text"
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="Nhập tỉnh hoặc thành phố"
                    required
                  />
                </label>

                <label className="full-width">
                  Ghi chú đơn hàng
                  <textarea
                    name="note"
                    value={form.note}
                    onChange={handleChange}
                    placeholder="Ghi chú thêm cho đơn hàng..."
                    rows="3"
                  />
                </label>

              </div>

            </div>

            {/* PAYMENT */}
            <div className="checkout-card">

              <div className="checkout-card-title">
                <CreditCard size={20} />
                <h2>Phương thức thanh toán</h2>
              </div>

              <label className="payment-option">
                <input
                  type="radio"
                  name="payment"
                  value="cod"
                  checked={paymentMethod === 'cod'}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value)
                  }
                />

                <Banknote size={21} />

                <div>
                  <strong>Thanh toán khi nhận hàng (COD)</strong>
                  <p>Thanh toán trực tiếp cho đơn vị vận chuyển.</p>
                </div>
              </label>

              <label className="payment-option">
                <input
                  type="radio"
                  name="payment"
                  value="bank"
                  checked={paymentMethod === 'bank'}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value)
                  }
                />

                <CreditCard size={21} />

                <div>
                  <strong>Chuyển khoản ngân hàng</strong>
                  <p>Quét mã QR bằng ứng dụng ngân hàng để chuyển khoản sau khi đặt hàng.</p>
                </div>
              </label>

            </div>

          </section>

          {/* ORDER SUMMARY */}
          <aside className="checkout-summary">

            <h2>Đơn hàng của bạn</h2>

            <div className="checkout-products">

              {items.map((item, index) => (
                <div className="checkout-product" key={index}>

                  <img src={item.image} alt={item.name} />

                  <div>
                    <h3>{item.name}</h3>

                    <p>
                      {item.variantDescription || "Biến thể mặc định"}
                    </p>

                    <span>Số lượng: {item.quantity}</span>
                  </div>

                  <strong>
                    {formatPrice(item.price * item.quantity)}
                  </strong>

                </div>
              ))}

            </div>

            <div className="checkout-summary-line">
              <span>Tạm tính</span>
              <span>{formatPrice(subtotal)}</span>
            </div>

            <div className="checkout-summary-line">
              <span>Vận chuyển</span>
              <span>
                {shippingFee === 0
                  ? 'Miễn phí'
                  : formatPrice(shippingFee)}
              </span>
            </div>

            <div className="checkout-total">
              <span>Tổng thanh toán</span>
              <strong>{formatPrice(total)}</strong>
            </div>

            <p className="checkout-disclaimer">
              Bằng việc đặt hàng, bạn xác nhận thông tin nhận hàng
              đã cung cấp là chính xác.
            </p>

            <button type="submit" className="place-order-button" disabled={submitting}>
              {submitting ? 'Đang xử lý...' : 'Xác nhận đặt hàng'}
            </button>

            <Link to="/cart" className="return-cart">
              <ArrowLeft size={16} />
              Quay lại giỏ hàng
            </Link>

          </aside>

        </form>

      </main>
    </div>
  );
}

export default Checkout;

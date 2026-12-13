import { useEffect, useMemo, useState } from 'react';
import {
    Search,
    RefreshCw,
    Eye,
    X,
    Package,
    ShoppingBag,
    Clock,
    CheckCircle,
    Truck
} from 'lucide-react';

import api from '../../../services/api';
import './OrderList.css';

const STATUS_OPTIONS = [
    { value: 'Pending', label: 'Chờ xác nhận' },
    { value: 'Confirmed', label: 'Đã xác nhận' },
    { value: 'Processing', label: 'Đang xử lý' },
    { value: 'Shipped', label: 'Đang giao' },
    { value: 'Delivered', label: 'Đã giao' },
    { value: 'Cancelled', label: 'Đã hủy' }
];

const STATUS_LABELS = {
    Pending: 'Chờ xác nhận',
    Confirmed: 'Đã xác nhận',
    Processing: 'Đang xử lý',
    Shipped: 'Đang giao',
    Delivered: 'Đã giao',
    Cancelled: 'Đã hủy'
};

const formatMoney = (value) => {
    return Number(value || 0).toLocaleString('vi-VN') + ' ₫';
};

const formatDate = (value) => {
    if (!value) return '---';

    return new Date(value).toLocaleString('vi-VN');
};

function OrderList() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [orderItems, setOrderItems] = useState([]);
    const [detailLoading, setDetailLoading] = useState(false);

    const [updating, setUpdating] = useState(false);

    // Lấy danh sách đơn hàng
    const fetchOrders = async () => {
        try {
            setLoading(true);
            setError('');

            const response = await api.get('/orders');

            setOrders(response.data.data || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Không thể tải danh sách đơn hàng.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, []);

    // Tìm kiếm và lọc
    const filteredOrders = useMemo(() => {
        return orders.filter((order) => {
            const keyword = search.toLowerCase();

            const matchesSearch =
                String(order.OrderID).includes(keyword) ||
                (order.CustomerName || '').toLowerCase().includes(keyword) ||
                (order.RecipientName || '').toLowerCase().includes(keyword) ||
                (order.Phone || '').includes(keyword) ||
                (order.Email || '').toLowerCase().includes(keyword);

            const matchesStatus =
                statusFilter === 'all' ||
                order.OrderStatus === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [orders, search, statusFilter]);

    // Thống kê
    const pendingCount = orders.filter(
        (order) => order.OrderStatus === 'Pending'
    ).length;

    const processingCount = orders.filter(
        (order) => order.OrderStatus === 'Processing'
    ).length;

    const deliveredCount = orders.filter(
        (order) => order.OrderStatus === 'Delivered'
    ).length;

    // Xem chi tiết
    const handleViewDetail = async (id) => {
        try {
            setDetailLoading(true);
            setSelectedOrder(null);
            setOrderItems([]);

            const response = await api.get(`/orders/${id}`);

            setSelectedOrder(response.data.data.order);
            setOrderItems(response.data.data.items || []);

        } catch (err) {
            alert(
                err.response?.data?.message ||
                'Không thể tải chi tiết đơn hàng.'
            );
        } finally {
            setDetailLoading(false);
        }
    };

    // Cập nhật trạng thái
    const handleUpdateStatus = async (id, orderStatus) => {
        const confirmed = window.confirm(
            `Bạn có chắc muốn chuyển đơn hàng #${id} sang trạng thái "${STATUS_LABELS[orderStatus]}"?`
        );

        if (!confirmed) return;

        try {
            setUpdating(true);

            await api.put(`/orders/${id}/status`, {
                orderStatus
            });

            alert('Cập nhật trạng thái thành công!');

            await fetchOrders();

            if (selectedOrder?.OrderID === id) {
                await handleViewDetail(id);
            }

        } catch (err) {
            alert(
                err.response?.data?.message ||
                'Không thể cập nhật trạng thái đơn hàng.'
            );
        } finally {
            setUpdating(false);
        }
    };


    const handleConfirmPayment = async (id) => {
        if (!window.confirm(`Xác nhận đã nhận được tiền chuyển khoản của đơn #${id}?`)) return;
        try {
            setUpdating(true);
            await api.put(`/orders/${id}/confirm-payment`);
            alert('Đã xác nhận thanh toán.');
            await fetchOrders();
            if (selectedOrder?.OrderID === id) await handleViewDetail(id);
        } catch (err) {
            alert(err.response?.data?.message || 'Không thể xác nhận thanh toán.');
        } finally {
            setUpdating(false);
        }
    };

    const getStatusClass = (status) => {
        return `order-status order-status-${String(status || '').toLowerCase()}`;
    };

    return (
        <div className="admin-orders">

            {/* HEADER */}
            <div className="order-page-heading">
                <div>
                    <h1>Quản lý đơn hàng</h1>
                    <p>Theo dõi và quản lý đơn hàng của khách hàng.</p>
                </div>

                <button
                    className="order-refresh-btn"
                    onClick={fetchOrders}
                >
                    <RefreshCw size={16} />
                    Làm mới
                </button>
            </div>

            {/* SUMMARY */}
            <div className="order-summary">

                <div className="order-summary-card">
                    <div className="order-summary-icon">
                        <ShoppingBag size={21} />
                    </div>

                    <div>
                        <span>Tổng đơn hàng</span>
                        <h3>{orders.length}</h3>
                    </div>
                </div>

                <div className="order-summary-card">
                    <div className="order-summary-icon pending">
                        <Clock size={21} />
                    </div>

                    <div>
                        <span>Chờ xác nhận</span>
                        <h3>{pendingCount}</h3>
                    </div>
                </div>

                <div className="order-summary-card">
                    <div className="order-summary-icon processing">
                        <Package size={21} />
                    </div>

                    <div>
                        <span>Đang xử lý</span>
                        <h3>{processingCount}</h3>
                    </div>
                </div>

                <div className="order-summary-card">
                    <div className="order-summary-icon delivered">
                        <CheckCircle size={21} />
                    </div>

                    <div>
                        <span>Đã giao</span>
                        <h3>{deliveredCount}</h3>
                    </div>
                </div>

            </div>

            {/* TABLE CONTAINER */}
            <div className="order-list-container">

                <div className="order-toolbar">

                    <div className="order-search">
                        <Search size={17} />

                        <input
                            type="text"
                            placeholder="Tìm mã đơn, khách hàng, số điện thoại..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <select
                        className="order-filter"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="all">Tất cả trạng thái</option>

                        {STATUS_OPTIONS.map((status) => (
                            <option
                                key={status.value}
                                value={status.value}
                            >
                                {status.label}
                            </option>
                        ))}
                    </select>

                </div>

                <div className="order-table-heading">
                    <h3>Danh sách đơn hàng</h3>
                    <span>{filteredOrders.length} đơn hàng</span>
                </div>

                {error && (
                    <div className="order-error">
                        {error}
                    </div>
                )}

                <div className="order-table-wrapper">

                    <table className="order-table">

                        <thead>
                            <tr>
                                <th>MÃ ĐƠN</th>
                                <th>KHÁCH HÀNG</th>
                                <th>NGƯỜI NHẬN</th>
                                <th>NGÀY ĐẶT</th>
                                <th>TỔNG TIỀN</th>
                                <th>THANH TOÁN</th>
                                <th>TRẠNG THÁI</th>
                                <th>CHI TIẾT</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (
                                <tr>
                                    <td colSpan="8" className="order-empty">
                                        Đang tải đơn hàng...
                                    </td>
                                </tr>
                            ) : filteredOrders.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="order-empty">
                                        Không tìm thấy đơn hàng.
                                    </td>
                                </tr>
                            ) : (
                                filteredOrders.map((order) => (
                                    <tr key={order.OrderID}>

                                        <td>
                                            <strong className="order-id">
                                                #{order.OrderID}
                                            </strong>
                                        </td>

                                        <td>
                                            <div className="order-customer">
                                                <strong>
                                                    {order.CustomerName || 'Khách hàng'}
                                                </strong>
                                                <span>{order.Email || ''}</span>
                                            </div>
                                        </td>

                                        <td>
                                            <div className="order-customer">
                                                <strong>{order.RecipientName}</strong>
                                                <span>{order.Phone}</span>
                                            </div>
                                        </td>

                                        <td>
                                            {formatDate(order.CreatedAt)}
                                        </td>

                                        <td>
                                            <strong className="order-total">
                                                {formatMoney(order.TotalAmount)}
                                            </strong>
                                        </td>

                                        <td>
                                            <span className="order-payment">
                                                {order.PaymentStatus || 'Unpaid'}
                                            </span>
                                        </td>

                                        <td>
                                            <span className={getStatusClass(order.OrderStatus)}>
                                                {STATUS_LABELS[order.OrderStatus] || order.OrderStatus}
                                            </span>
                                        </td>

                                        <td>
                                            <button
                                                className="order-view-btn"
                                                onClick={() => handleViewDetail(order.OrderID)}
                                                title="Xem chi tiết"
                                            >
                                                <Eye size={17} />
                                            </button>
                                        </td>

                                    </tr>
                                ))
                            )}

                        </tbody>

                    </table>

                </div>

            </div>

            {/* MODAL CHI TIẾT */}
            {(selectedOrder || detailLoading) && (
                <div
                    className="order-modal-overlay"
                    onClick={() => setSelectedOrder(null)}
                >
                    <div
                        className="order-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        {detailLoading ? (
                            <div className="order-loading">
                                Đang tải chi tiết đơn hàng...
                            </div>
                        ) : selectedOrder && (
                            <>

                                <div className="order-modal-header">
                                    <div>
                                        <h2>
                                            Đơn hàng #{selectedOrder.OrderID}
                                        </h2>

                                        <p>
                                            Ngày đặt: {formatDate(selectedOrder.CreatedAt)}
                                        </p>
                                    </div>

                                    <button
                                        onClick={() => setSelectedOrder(null)}
                                    >
                                        <X size={21} />
                                    </button>
                                </div>

                                {/* CUSTOMER */}
                                <div className="order-detail-section">
                                    <h3>Thông tin nhận hàng</h3>

                                    <div className="order-detail-grid">
                                        <div>
                                            <span>Khách hàng</span>
                                            <strong>
                                                {selectedOrder.CustomerName}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Email</span>
                                            <strong>
                                                {selectedOrder.Email}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Người nhận</span>
                                            <strong>
                                                {selectedOrder.RecipientName}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Số điện thoại</span>
                                            <strong>
                                                {selectedOrder.Phone}
                                            </strong>
                                        </div>

                                        <div className="full">
                                            <span>Địa chỉ giao hàng</span>
                                            <strong>
                                                {selectedOrder.ShippingAddress}
                                            </strong>
                                        </div>
                                    </div>
                                </div>

                                {/* PRODUCTS */}
                                <div className="order-detail-section">
                                    <h3>Sản phẩm trong đơn hàng</h3>

                                    <div className="order-items-list">

                                        {orderItems.length === 0 ? (
                                            <p>Không có sản phẩm trong đơn hàng.</p>
                                        ) : (
                                            orderItems.map((item) => (
                                                <div
                                                    className="order-item"
                                                    key={item.OrderItemID}
                                                >
                                                    <div className="order-item-info">
                                                        <strong>
                                                            {item.ProductNameSnapshot}
                                                        </strong>

                                                        <span>
                                                            {item.VariantSnapshot || [item.SizeSnapshot, item.ColorSnapshot].filter(Boolean).join(' | ') || 'Biến thể mặc định'}
                                                        </span>

                                                        <span>
                                                            Số lượng: {item.Quantity}
                                                        </span>
                                                    </div>

                                                    <strong>
                                                        {formatMoney(item.Subtotal)}
                                                    </strong>
                                                </div>
                                            ))
                                        )}

                                    </div>
                                </div>

                                {/* PAYMENT */}
                                <div className="order-detail-section">
                                    <h3>Thông tin thanh toán</h3>

                                    <div className="order-payment-info">
                                        <div>
                                            <span>Phương thức thanh toán</span>
                                            <strong>
                                                {selectedOrder.PaymentMethod || 'Chưa xác định'}
                                            </strong>
                                        </div>

                                        <div>
                                            <span>Trạng thái thanh toán</span>
                                            <strong>
                                                {selectedOrder.PaymentStatus || 'Unpaid'}
                                            </strong>
                                        </div>

                                        <div className="order-grand-total">
                                            <span>Tổng thanh toán</span>
                                            <strong>
                                                {formatMoney(selectedOrder.TotalAmount)}
                                            </strong>
                                        </div>
                                        {String(selectedOrder.PaymentMethod).toLowerCase() === 'bank' &&
                                         selectedOrder.PaymentStatus !== 'Paid' && (
                                            <button
                                                type="button"
                                                className="order-view-btn"
                                                disabled={updating}
                                                onClick={() => handleConfirmPayment(selectedOrder.OrderID)}
                                            >
                                                Xác nhận đã nhận tiền chuyển khoản
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* STATUS */}
                                <div className="order-detail-section">
                                    <h3>Cập nhật trạng thái</h3>

                                    <div className="order-status-update">
                                        <select
                                            value={selectedOrder.OrderStatus}
                                            onChange={(e) =>
                                                handleUpdateStatus(
                                                    selectedOrder.OrderID,
                                                    e.target.value
                                                )
                                            }
                                            disabled={updating}
                                        >
                                            {STATUS_OPTIONS.map((status) => (
                                                <option
                                                    key={status.value}
                                                    value={status.value}
                                                >
                                                    {status.label}
                                                </option>
                                            ))}
                                        </select>

                                        {updating && <span>Đang cập nhật...</span>}
                                    </div>
                                </div>

                            </>
                        )}

                    </div>
                </div>
            )}

        </div>
    );
}

export default OrderList;
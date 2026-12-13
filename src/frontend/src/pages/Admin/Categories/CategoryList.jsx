import { useEffect, useMemo, useState } from 'react';
import {
    Plus,
    Search,
    Edit,
    Trash2,
    Tags,
    Package,
    X,
    RefreshCw
} from 'lucide-react';

import api from '../../../services/api';
import './CategoryList.css';

function CategoryList() {
    const [categories, setCategories] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const initialForm = {
        categoryName: '',
        description: '',
        parentId: '',
        isActive: true
    };

    const [form, setForm] = useState(initialForm);

    // Tải danh sách danh mục
    const fetchCategories = async () => {
        try {
            setLoading(true);
            setError('');

            const response = await api.get('/categories');
            setCategories(response.data.data || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Không thể tải danh sách danh mục.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    // Tìm kiếm danh mục
    const filteredCategories = useMemo(() => {
        return categories.filter((category) =>
            category.CategoryName
                ?.toLowerCase()
                .includes(search.toLowerCase())
        );
    }, [categories, search]);

    const activeCount = categories.filter(
        (item) => item.IsActive === true || item.IsActive === 1
    ).length;

    const totalProducts = categories.reduce(
        (total, item) => total + Number(item.ProductCount || 0),
        0
    );

    // Mở form thêm
    const handleAdd = () => {
        setEditingId(null);
        setForm(initialForm);
        setShowModal(true);
    };

    // Mở form chỉnh sửa
    const handleEdit = (category) => {
        setEditingId(category.CategoryID);

        setForm({
            categoryName: category.CategoryName || '',
            description: category.Description || '',
            parentId: category.ParentID || '',
            isActive: Boolean(category.IsActive)
        });

        setShowModal(true);
    };

    // Thay đổi dữ liệu form
    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    // Lưu danh mục
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.categoryName.trim()) {
            alert('Vui lòng nhập tên danh mục.');
            return;
        }

        const payload = {
            categoryName: form.categoryName.trim(),
            description: form.description.trim(),
            parentId: form.parentId || null,
            isActive: form.isActive
        };

        try {
            if (editingId) {
                await api.put(`/categories/${editingId}`, payload);
                alert('Cập nhật danh mục thành công!');
            } else {
                await api.post('/categories', payload);
                alert('Thêm danh mục thành công!');
            }

            setShowModal(false);
            setForm(initialForm);
            setEditingId(null);

            fetchCategories();

        } catch (err) {
            alert(
                err.response?.data?.message ||
                'Không thể lưu danh mục.'
            );
        }
    };

    // Xóa danh mục
    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            'Bạn có chắc chắn muốn xóa danh mục này?'
        );

        if (!confirmed) return;

        try {
            await api.delete(`/categories/${id}`);

            alert('Xóa danh mục thành công!');
            fetchCategories();

        } catch (err) {
            alert(
                err.response?.data?.message ||
                'Không thể xóa danh mục.'
            );
        }
    };

    // Bật / tắt trạng thái
    const handleToggleStatus = async (category) => {
        try {
            await api.put(`/categories/${category.CategoryID}`, {
                categoryName: category.CategoryName,
                description: category.Description || '',
                parentId: category.ParentID || null,
                isActive: !(category.IsActive === true || category.IsActive === 1)
            });

            fetchCategories();

        } catch (err) {
            alert(
                err.response?.data?.message ||
                'Không thể thay đổi trạng thái.'
            );
        }
    };

    return (
        <div className="admin-categories">

            {/* Tiêu đề */}
            <div className="category-page-heading">
                <div>
                    <h1>Quản lý danh mục</h1>
                    <p>Quản lý và phân loại sản phẩm trong hệ thống ShopTT.</p>
                </div>

                <button className="category-add-btn" onClick={handleAdd}>
                    <Plus size={17} />
                    Thêm danh mục
                </button>
            </div>

            {/* Thống kê */}
            <div className="category-summary">

                <div className="category-summary-card">
                    <div className="category-summary-icon">
                        <Tags size={21} />
                    </div>
                    <div>
                        <span>Tổng danh mục</span>
                        <h3>{categories.length}</h3>
                    </div>
                </div>

                <div className="category-summary-card">
                    <div className="category-summary-icon active">
                        <Tags size={21} />
                    </div>
                    <div>
                        <span>Đang hoạt động</span>
                        <h3>{activeCount}</h3>
                    </div>
                </div>

                <div className="category-summary-card">
                    <div className="category-summary-icon products">
                        <Package size={21} />
                    </div>
                    <div>
                        <span>Sản phẩm thuộc danh mục</span>
                        <h3>{totalProducts}</h3>
                    </div>
                </div>

            </div>

            {/* Danh sách */}
            <div className="category-list-container">

                <div className="category-toolbar">

                    <div className="category-search">
                        <Search size={17} />

                        <input
                            type="text"
                            placeholder="Tìm kiếm danh mục..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <button
                        className="category-refresh-btn"
                        onClick={fetchCategories}
                        title="Làm mới"
                    >
                        <RefreshCw size={16} />
                    </button>

                </div>

                <div className="category-table-heading">
                    <h3>Danh sách danh mục</h3>
                    <span>{filteredCategories.length} danh mục</span>
                </div>

                {error && (
                    <div className="category-error">
                        {error}
                    </div>
                )}

                <div className="category-table-wrapper">
                    <table className="category-table">

                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>TÊN DANH MỤC</th>
                                <th>MÔ TẢ</th>
                                <th>DANH MỤC CHA</th>
                                <th>SẢN PHẨM</th>
                                <th>TRẠNG THÁI</th>
                                <th>THAO TÁC</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="category-empty">
                                        Đang tải dữ liệu...
                                    </td>
                                </tr>
                            ) : filteredCategories.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="category-empty">
                                        Không tìm thấy danh mục nào.
                                    </td>
                                </tr>
                            ) : (
                                filteredCategories.map((category) => {
                                    const isActive =
                                        category.IsActive === true ||
                                        category.IsActive === 1;

                                    return (
                                        <tr key={category.CategoryID}>

                                            <td>#{category.CategoryID}</td>

                                            <td>
                                                <div className="category-name">
                                                    <div className="category-name-icon">
                                                        <Tags size={17} />
                                                    </div>

                                                    <strong>
                                                        {category.CategoryName}
                                                    </strong>
                                                </div>
                                            </td>

                                            <td className="category-description">
                                                {category.Description || 'Chưa có mô tả'}
                                            </td>

                                            <td>
                                                {category.ParentName || 'Danh mục gốc'}
                                            </td>

                                            <td>
                                                <span className="category-product-count">
                                                    {category.ProductCount || 0}
                                                </span>
                                            </td>

                                            <td>
                                                <button
                                                    className={`category-status ${isActive ? 'active' : 'inactive'}`}
                                                    onClick={() => handleToggleStatus(category)}
                                                    title="Nhấn để thay đổi trạng thái"
                                                >
                                                    {isActive ? 'Hoạt động' : 'Ngừng hoạt động'}
                                                </button>
                                            </td>

                                            <td>
                                                <div className="category-actions">

                                                    <button
                                                        onClick={() => handleEdit(category)}
                                                        title="Chỉnh sửa"
                                                    >
                                                        <Edit size={16} />
                                                    </button>

                                                    <button
                                                        className="delete"
                                                        onClick={() => handleDelete(category.CategoryID)}
                                                        title="Xóa"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>

                                                </div>
                                            </td>

                                        </tr>
                                    );
                                })
                            )}

                        </tbody>

                    </table>
                </div>

            </div>

            {/* Modal thêm / sửa */}
            {showModal && (
                <div
                    className="category-modal-overlay"
                    onClick={() => setShowModal(false)}
                >
                    <div
                        className="category-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <div className="category-modal-header">
                            <div>
                                <h2>
                                    {editingId ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
                                </h2>
                                <p>Nhập thông tin danh mục sản phẩm.</p>
                            </div>

                            <button onClick={() => setShowModal(false)}>
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>

                            <div className="category-form-group">
                                <label>Tên danh mục *</label>

                                <input
                                    type="text"
                                    name="categoryName"
                                    value={form.categoryName}
                                    onChange={handleChange}
                                    placeholder="Ví dụ: Áo nam"
                                    required
                                />
                            </div>

                            <div className="category-form-group">
                                <label>Mô tả</label>

                                <textarea
                                    name="description"
                                    value={form.description}
                                    onChange={handleChange}
                                    placeholder="Nhập mô tả danh mục..."
                                    rows="4"
                                />
                            </div>

                            <div className="category-form-group">
                                <label>Danh mục cha</label>

                                <select
                                    name="parentId"
                                    value={form.parentId}
                                    onChange={handleChange}
                                >
                                    <option value="">Không có</option>

                                    {categories
                                        .filter((item) => item.CategoryID !== editingId)
                                        .map((item) => (
                                            <option
                                                key={item.CategoryID}
                                                value={item.CategoryID}
                                            >
                                                {item.CategoryName}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <label className="category-checkbox">
                                <input
                                    type="checkbox"
                                    name="isActive"
                                    checked={form.isActive}
                                    onChange={handleChange}
                                />

                                <span>Danh mục đang hoạt động</span>
                            </label>

                            <div className="category-modal-actions">

                                <button
                                    type="button"
                                    className="category-cancel-btn"
                                    onClick={() => setShowModal(false)}
                                >
                                    Hủy
                                </button>

                                <button
                                    type="submit"
                                    className="category-save-btn"
                                >
                                    {editingId ? 'Lưu thay đổi' : 'Thêm danh mục'}
                                </button>

                            </div>

                        </form>

                    </div>
                </div>
            )}

        </div>
    );
}

export default CategoryList;
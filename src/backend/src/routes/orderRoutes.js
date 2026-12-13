const express = require('express');
const router = express.Router();

const controller = require('../controllers/orderController');
const auth = require('../middlewares/authMiddleware');

// Kiểm tra quyền Admin
const requireAdmin = (req, res, next) => {
    const role = req.user?.role || req.user?.Role;

    if (String(role).toLowerCase() !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Bạn không có quyền truy cập.'
        });
    }

    next();
};

// Tất cả API đơn hàng đều yêu cầu đăng nhập
router.use(auth);

// CUSTOMER
router.post('/', controller.create);
router.get('/my-orders', controller.getMine);
router.get('/my-orders/:id', controller.getMyOrderById);

// ADMIN
router.get('/', requireAdmin, controller.getAll);
router.get('/:id', requireAdmin, controller.getById);
router.put('/:id/status', requireAdmin, controller.updateStatus);
router.put('/:id/confirm-payment', requireAdmin, controller.confirmPayment);

module.exports = router;
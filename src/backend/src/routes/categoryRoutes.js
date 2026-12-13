const express = require('express');
const router = express.Router();

const controller = require('../controllers/categoryController');
const auth = require('../middlewares/authMiddleware');

const requireAdmin = (req, res, next) => {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Bạn không có quyền quản trị.'
        });
    }

    next();
};

router.get('/', auth, requireAdmin, controller.getAll);
router.post('/', auth, requireAdmin, controller.create);
router.put('/:id', auth, requireAdmin, controller.update);
router.delete('/:id', auth, requireAdmin, controller.remove);

module.exports = router;
const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const controller = require('../controllers/adminUserController');
const requireAdmin = (req, res, next) => {
  if (String(req.user?.role || req.user?.Role || '').toLowerCase() !== 'admin') {
    return res.status(403).json({ success: false, message: 'Bạn không có quyền quản trị.' });
  }
  next();
};
router.use(auth, requireAdmin);
router.get('/customers', controller.getCustomers);
router.get('/admins', controller.getAdmins);
router.post('/admins', controller.createAdmin);
module.exports = router;

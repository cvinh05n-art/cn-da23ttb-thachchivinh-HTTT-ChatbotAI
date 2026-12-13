const express = require('express');
const router = express.Router();
const auth = require('../middlewares/authMiddleware');
const controller = require('../controllers/dashboardController');

router.use(auth);
router.use((req, res, next) => {
  if (String(req.user?.role || '').toLowerCase() !== 'admin') {
    return res.status(403).json({ success: false, message: 'Bạn không có quyền truy cập.' });
  }
  next();
});
router.get('/summary', controller.getSummary);
module.exports = router;

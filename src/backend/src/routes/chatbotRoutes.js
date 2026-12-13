const router = require('express').Router();
const controller = require('../controllers/chatbotController');
router.post('/', controller.chat);
module.exports = router;

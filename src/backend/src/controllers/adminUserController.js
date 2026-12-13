const { poolPromise } = require('../config/database');
const bcrypt = require('bcryptjs');

exports.getCustomers = async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT UserID, FullName, Email, Phone, Role, CreatedAt
      FROM Users WHERE Role = 'Customer' ORDER BY CreatedAt DESC
    `);
    res.json({ success: true, data: result.recordset });
  } catch (error) {
    console.error('GET CUSTOMERS ERROR:', error);
    res.status(500).json({ success: false, message: 'Không thể tải danh sách khách hàng.' });
  }
};

exports.getAdmins = async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT UserID, FullName, Email, Phone, Role, CreatedAt
      FROM Users WHERE Role = 'Admin' ORDER BY CreatedAt DESC
    `);
    res.json({ success: true, data: result.recordset });
  } catch (error) {
    console.error('GET ADMINS ERROR:', error);
    res.status(500).json({ success: false, message: 'Không thể tải danh sách tài khoản quản trị.' });
  }
};

exports.createAdmin = async (req, res) => {
  try {
    const { fullName, email, phone, password } = req.body;
    if (!fullName?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập họ tên, email và mật khẩu.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Mật khẩu phải có ít nhất 8 ký tự.' });
    }
    const pool = await poolPromise;
    const normalizedEmail = email.trim().toLowerCase();
    const exists = await pool.request().input('email', normalizedEmail)
      .query('SELECT UserID FROM Users WHERE Email = @email');
    if (exists.recordset.length) {
      return res.status(409).json({ success: false, message: 'Email đã được sử dụng.' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.request()
      .input('fullName', fullName.trim())
      .input('email', normalizedEmail)
      .input('phone', phone || null)
      .input('passwordHash', passwordHash)
      .query(`INSERT INTO Users (FullName, Email, Phone, PasswordHash, Role)
              OUTPUT INSERTED.UserID, INSERTED.FullName, INSERTED.Email, INSERTED.Phone, INSERTED.Role, INSERTED.CreatedAt
              VALUES (@fullName, @email, @phone, @passwordHash, 'Admin')`);
    res.status(201).json({ success: true, message: 'Tạo tài khoản quản trị thành công.', data: result.recordset[0] });
  } catch (error) {
    console.error('CREATE ADMIN ERROR:', error);
    res.status(500).json({ success: false, message: 'Không thể tạo tài khoản quản trị.' });
  }
};

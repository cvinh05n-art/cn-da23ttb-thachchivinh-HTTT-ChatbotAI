const AuthService = require("../services/authService");
const generateToken = require("../utils/generateToken");

// =========================
// REGISTER
// =========================

exports.register = async (req, res) => {
    try {
        const { fullName, email, password, phone } = req.body;

        // Kiểm tra dữ liệu
        if (!fullName || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập đầy đủ thông tin"
            });
        }

        if (
            typeof fullName !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Dữ liệu không hợp lệ"
            });
        }

        if (fullName.trim().length === 0) {
            return res.status(400).json({
                success: false,
                message: "Họ tên không được để trống"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Mật khẩu phải có ít nhất 8 ký tự"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Đăng ký tài khoản
        const user = await AuthService.register({
            fullName: fullName.trim(),
            email: normalizedEmail,
            password,
            phone
        });

        // Tạo JWT
        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: "Đăng ký tài khoản thành công",
            data: {
                user,
                token
            }
        });

    } catch (error) {
        console.error("REGISTER ERROR:", error);

        return res.status(400).json({
            success: false,
            message: error.message || "Đăng ký thất bại"
        });
    }
};

// =========================
// LOGIN
// =========================

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Kiểm tra dữ liệu
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập email và mật khẩu"
            });
        }

        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Dữ liệu đăng nhập không hợp lệ"
            });
        }

        // Chuẩn hóa email
        const normalizedEmail = email.trim().toLowerCase();

        // Xác thực tài khoản
        const user = await AuthService.login(
            normalizedEmail,
            password
        );

        // Tạo JWT
        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Đăng nhập thành công",
            data: {
                user,
                token
            }
        });

    } catch (error) {
        console.error("LOGIN ERROR:", error);

        return res.status(401).json({
            success: false,
            message: error.message || "Đăng nhập thất bại"
        });
    }
};

// =========================
// GET CURRENT USER
// =========================

exports.getMe = async (req, res) => {
    try {
        const user = await AuthService.getUserById(
            req.user.userId
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy người dùng"
            });
        }

        return res.status(200).json({
            success: true,
            data: user
        });

    } catch (error) {
        console.error("GET ME ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể lấy thông tin người dùng"
        });
    }
};

// CẬP NHẬT PROFILE
exports.updateProfile = async (req, res) => {
    try {
        const user = await AuthService.updateProfile(req.user.userId, req.body);
        if (!user) return res.status(404).json({ success: false, message: "Không tìm thấy người dùng" });
        return res.json({ success: true, message: "Cập nhật thông tin thành công", data: user });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message || "Cập nhật thất bại" });
    }
};

// ĐỔI MẬT KHẨU
exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body;
        if (newPassword !== confirmPassword) {
            return res.status(400).json({ success: false, message: "Mật khẩu xác nhận không khớp" });
        }
        await AuthService.changePassword(req.user.userId, currentPassword, newPassword);
        return res.json({ success: true, message: "Đổi mật khẩu thành công" });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message || "Đổi mật khẩu thất bại" });
    }
};

const { poolPromise } = require("../config/database");
const bcrypt = require("bcryptjs");

class AuthService {

    // =========================
    // REGISTER
    // =========================

    static async register(data) {
        const pool = await poolPromise;

        const fullName = data.fullName.trim();
        const email = data.email.trim().toLowerCase();
        const password = data.password;
        const phone = data.phone || null;

        // Kiểm tra email tồn tại
        const checkEmail = await pool.request()
            .input("email", email)
            .query(`
                SELECT UserID
                FROM Users
                WHERE LOWER(Email) = @email
            `);

        if (checkEmail.recordset.length > 0) {
            throw new Error("Email đã được sử dụng");
        }

        // Mã hóa mật khẩu bằng BCrypt
        const passwordHash = await bcrypt.hash(password, 12);

        // Thêm người dùng
        const result = await pool.request()
            .input("fullName", fullName)
            .input("email", email)
            .input("passwordHash", passwordHash)
            .input("phone", phone)
            .query(`
                INSERT INTO Users (
                    FullName,
                    Email,
                    PasswordHash,
                    Phone,
                    Role,
                    CreatedAt
                )
                OUTPUT
                    INSERTED.UserID,
                    INSERTED.FullName,
                    INSERTED.Email,
                    INSERTED.Phone,
                    INSERTED.Role,
                    INSERTED.CreatedAt
                VALUES (
                    @fullName,
                    @email,
                    @passwordHash,
                    @phone,
                    'Customer',
                    GETDATE()
                )
            `);

        return result.recordset[0];
    }

    // =========================
    // LOGIN
    // =========================

    static async login(email, password) {
        const pool = await poolPromise;

        // Kiểm tra dữ liệu đầu vào
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            throw new Error("Email hoặc mật khẩu không chính xác");
        }

        // Chuẩn hóa email
        const normalizedEmail = email.trim().toLowerCase();

        // Tìm tài khoản
        const result = await pool.request()
            .input("email", normalizedEmail)
            .query(`
                SELECT
                    UserID,
                    FullName,
                    Email,
                    PasswordHash,
                    Phone,
                    Role,
                    CreatedAt
                FROM Users
                WHERE LOWER(Email) = @email
            `);

        if (result.recordset.length === 0) {
            throw new Error("Email hoặc mật khẩu không chính xác");
        }

        const user = result.recordset[0];

        // Kiểm tra mật khẩu
        const isMatch = await bcrypt.compare(
            password,
            user.PasswordHash
        );

        if (!isMatch) {
            throw new Error("Email hoặc mật khẩu không chính xác");
        }

        // Không trả PasswordHash về Frontend
        delete user.PasswordHash;

        return user;
    }

    // =========================
    // GET USER BY ID
    // =========================

    static async getUserById(userId) {
        const pool = await poolPromise;

        const result = await pool.request()
            .input("userId", userId)
            .query(`
                SELECT
                    UserID,
                    FullName,
                    Email,
                    Phone,
                    Role,
                    CreatedAt
                FROM Users
                WHERE UserID = @userId
            `);

        return result.recordset[0] || null;
    }

    // CẬP NHẬT THÔNG TIN CÁ NHÂN
    static async updateProfile(userId, data) {
        const pool = await poolPromise;
        const fullName = String(data.fullName || "").trim();
        const email = String(data.email || "").trim().toLowerCase();
        const phone = data.phone ? String(data.phone).trim() : null;

        if (!fullName || !email) throw new Error("Họ tên và email không được để trống");
        if (phone && !/^(0|\+84)[0-9]{9,10}$/.test(phone.replace(/\s/g, ""))) {
            throw new Error("Số điện thoại không hợp lệ");
        }

        const duplicate = await pool.request()
            .input("email", email)
            .input("userId", userId)
            .query("SELECT UserID FROM Users WHERE LOWER(Email) = @email AND UserID <> @userId");
        if (duplicate.recordset.length) throw new Error("Email đã được tài khoản khác sử dụng");

        const result = await pool.request()
            .input("userId", userId)
            .input("fullName", fullName)
            .input("email", email)
            .input("phone", phone)
            .query(`UPDATE Users SET FullName=@fullName, Email=@email, Phone=@phone
                    OUTPUT INSERTED.UserID, INSERTED.FullName, INSERTED.Email, INSERTED.Phone, INSERTED.Role, INSERTED.CreatedAt
                    WHERE UserID=@userId`);
        return result.recordset[0] || null;
    }

    // ĐỔI MẬT KHẨU
    static async changePassword(userId, currentPassword, newPassword) {
        const pool = await poolPromise;
        if (!currentPassword || !newPassword || newPassword.length < 8) {
            throw new Error("Mật khẩu mới phải có ít nhất 8 ký tự");
        }
        const result = await pool.request().input("userId", userId)
            .query("SELECT PasswordHash FROM Users WHERE UserID=@userId");
        if (!result.recordset.length) throw new Error("Không tìm thấy tài khoản");
        const matched = await bcrypt.compare(currentPassword, result.recordset[0].PasswordHash);
        if (!matched) throw new Error("Mật khẩu hiện tại không chính xác");
        const hash = await bcrypt.hash(newPassword, 12);
        await pool.request().input("userId", userId).input("passwordHash", hash)
            .query("UPDATE Users SET PasswordHash=@passwordHash WHERE UserID=@userId");
        return true;
    }

}

module.exports = AuthService;
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const { poolPromise } = require("./config/database");

const supplierRoutes = require("./routes/supplierRoutes");
const purchaseOrderRoutes = require("./routes/purchaseOrderRoutes");
const productRoutes = require("./routes/productRoutes");
const categoryRoutes = require("./routes/categoryRoutes");

const orderRoutes = require("./routes/orderRoutes");
const adminUserRoutes = require("./routes/adminUserRoutes");
const chatbotRoutes = require("./routes/chatbotRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Trang mặc định
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to ShopTT API",
        version: "1.0.0"
    });
});

// Kiểm tra kết nối SQL Server
app.get("/api/health", async (req, res) => {
    try {
        const pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT
                DB_NAME() AS databaseName,
                SUSER_SNAME() AS currentLogin,
                CONNECTIONPROPERTY('net_transport') AS networkProtocol,
                GETDATE() AS serverTime
        `);

        res.status(200).json({
            success: true,
            message: "Backend and SQL Server are working!",
            data: result.recordset[0]
        });

    } catch (error) {
        console.error("Health Check Error:", error);

        res.status(500).json({
            success: false,
            message: "Database connection failed",
            error: error.message
        });
    }
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/purchase-orders", purchaseOrderRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin-users", adminUserRoutes);
app.use("/api/chatbot", chatbotRoutes);
app.use("/api/admin/dashboard", dashboardRoutes);
// Không tìm thấy API
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found"
    });
});

// Xử lý lỗi chung
app.use((err, req, res, next) => {
    console.error("Server Error:", err);

    res.status(500).json({
        success: false,
        message: "Internal Server Error"
    });
});

module.exports = app;
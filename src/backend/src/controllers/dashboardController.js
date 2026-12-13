const { poolPromise } = require('../config/database');

exports.getSummary = async (req, res) => {
  try {
    const pool = await poolPromise;
    const [stats, recentOrders, topProducts, revenueByMonth] = await Promise.all([
      pool.request().query(`
        SELECT
          ISNULL((SELECT SUM(TotalAmount) FROM Orders WHERE PaymentStatus = 'Paid'), 0) AS totalRevenue,
          (SELECT COUNT(*) FROM Orders) AS totalOrders,
          (SELECT COUNT(*) FROM Users WHERE Role = 'Customer') AS totalCustomers,
          (SELECT COUNT(*) FROM Products) AS totalProducts,
          (SELECT COUNT(*) FROM Orders WHERE OrderStatus = 'Pending') AS pendingOrders
      `),
      pool.request().query(`
        SELECT TOP 6 o.OrderID, u.FullName AS CustomerName, o.TotalAmount,
          o.OrderStatus, o.PaymentStatus, o.CreatedAt
        FROM Orders o LEFT JOIN Users u ON u.UserID = o.UserID
        ORDER BY o.CreatedAt DESC
      `),
      pool.request().query(`
        SELECT TOP 5 oi.ProductNameSnapshot AS ProductName,
          SUM(oi.Quantity) AS UnitsSold
        FROM OrderItems oi
        JOIN Orders o ON o.OrderID = oi.OrderID
        WHERE o.OrderStatus <> 'Cancelled'
        GROUP BY oi.ProductNameSnapshot
        ORDER BY SUM(oi.Quantity) DESC
      `),
      pool.request().query(`
        SELECT MONTH(CreatedAt) AS [Month],
          SUM(CASE WHEN PaymentStatus = 'Paid' THEN TotalAmount ELSE 0 END) AS Revenue
        FROM Orders
        WHERE YEAR(CreatedAt) = YEAR(GETDATE())
        GROUP BY MONTH(CreatedAt)
        ORDER BY MONTH(CreatedAt)
      `)
    ]);
    res.json({ success: true, data: {
      stats: stats.recordset[0],
      recentOrders: recentOrders.recordset,
      topProducts: topProducts.recordset,
      revenueByMonth: revenueByMonth.recordset
    }});
  } catch (error) {
    console.error('GET ADMIN DASHBOARD ERROR:', error);
    res.status(500).json({ success: false, message: 'Không thể tải dữ liệu tổng quan.' });
  }
};

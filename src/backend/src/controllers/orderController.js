const { poolPromise } = require('../config/database');
const sql = require('mssql');


// CUSTOMER: TẠO ĐƠN HÀNG TỪ CHECKOUT
exports.create = async (req, res) => {
    const transaction = new sql.Transaction(await poolPromise);
    try {
        const userId = Number(req.user?.userId);
        const { recipientName, phone, shippingAddress, paymentMethod, items } = req.body;
        const selectedPaymentMethod = paymentMethod || 'cod';
        if (!['cod', 'bank'].includes(selectedPaymentMethod)) {
            return res.status(400).json({ success:false, message:'Phương thức thanh toán không hợp lệ.' });
        }
        if (!Number.isInteger(userId) || userId <= 0) return res.status(401).json({ success:false, message:'Phiên đăng nhập không hợp lệ.' });
        if (!recipientName?.trim() || !phone?.trim() || !shippingAddress?.trim()) return res.status(400).json({ success:false, message:'Vui lòng nhập đầy đủ thông tin nhận hàng.' });
        if (!Array.isArray(items) || !items.length) return res.status(400).json({ success:false, message:'Đơn hàng chưa có sản phẩm.' });

        await transaction.begin();
        const resolvedItems=[];
        let subtotal=0;
        // Gộp các dòng trùng VariantID trước khi khóa và trừ tồn kho.
        const normalizedItems = new Map();
        for (const item of items) {
            const variantId = Number(item.variantId), quantity = Number(item.quantity);
            if (!Number.isInteger(variantId) || variantId <= 0 || !Number.isInteger(quantity) || quantity <= 0) throw new Error('Thông tin biến thể hoặc số lượng không hợp lệ. Vui lòng tải lại giỏ hàng.');
            normalizedItems.set(variantId, (normalizedItems.get(variantId) || 0) + quantity);
        }
        for (const [variantId, quantity] of normalizedItems) {
            if (!Number.isInteger(variantId)||variantId<=0||!Number.isInteger(quantity)||quantity<=0) throw new Error('Thông tin biến thể hoặc số lượng không hợp lệ. Vui lòng tải lại giỏ hàng.');
            const result=await new sql.Request(transaction)
                .input('variantId',sql.Int,variantId)
                .query(`SELECT pv.VariantID,pv.Price,p.ProductName,ISNULL(i.Quantity,0) AS Stock,
                    STRING_AGG(CONCAT(a.AttributeName,N': ',av.ValueName),N' | ') AS VariantDescription
                    FROM ProductVariants pv WITH (UPDLOCK,HOLDLOCK)
                    JOIN Products p ON p.ProductID=pv.ProductID
                    LEFT JOIN Inventory i WITH (UPDLOCK,HOLDLOCK) ON i.VariantID=pv.VariantID
                    LEFT JOIN VariantAttributeValues vav ON vav.VariantID=pv.VariantID
                    LEFT JOIN AttributeValues av ON av.AttributeValueID=vav.AttributeValueID
                    LEFT JOIN Attributes a ON a.AttributeID=av.AttributeID
                    WHERE pv.VariantID=@variantId AND pv.IsActive=1 AND p.Status='Active'
                    GROUP BY pv.VariantID,pv.Price,p.ProductName,i.Quantity`);
            if(!result.recordset.length) throw new Error(`Không tìm thấy biến thể có mã ${variantId}, hoặc sản phẩm đã ngừng bán.`);
            const v=result.recordset[0];
            if(Number(v.Stock)<quantity) throw new Error(`${v.ProductName} (${v.VariantDescription||'Biến thể'}) chỉ còn ${v.Stock} sản phẩm.`);
            const unitPrice=Number(v.Price); subtotal+=unitPrice*quantity;
            resolvedItems.push({...v,quantity,unitPrice});
        }
        const shippingFee=subtotal>=500000?0:30000, totalAmount=subtotal+shippingFee;
        const orderResult=await new sql.Request(transaction)
            .input('userId',sql.Int,userId).input('recipientName',sql.NVarChar(100),recipientName.trim())
            .input('phone',sql.VarChar(15),phone.trim()).input('shippingAddress',sql.NVarChar(500),shippingAddress.trim())
            .input('totalAmount',sql.Decimal(18,2),totalAmount).input('paymentMethod',sql.VarChar(30),selectedPaymentMethod)
            .input('initialPaymentStatus', sql.VarChar(30), selectedPaymentMethod === 'bank' ? 'Pending' : 'Unpaid')
            .query(`INSERT INTO Orders(UserID,RecipientName,Phone,ShippingAddress,TotalAmount,OrderStatus,PaymentMethod,PaymentStatus)
              OUTPUT INSERTED.OrderID,INSERTED.CreatedAt VALUES(@userId,@recipientName,@phone,@shippingAddress,@totalAmount,'Pending',@paymentMethod,@initialPaymentStatus)`);
        const order=orderResult.recordset[0];
        // Tạo bản ghi thanh toán tương ứng. Chuyển khoản cần được quản trị viên xác nhận thủ công.
        await new sql.Request(transaction)
            .input('orderId', sql.Int, order.OrderID)
            .input('method', sql.VarChar(30), selectedPaymentMethod)
            .input('amount', sql.Decimal(18,2), totalAmount)
            .input('status', sql.VarChar(30), selectedPaymentMethod === 'bank' ? 'Pending' : 'Unpaid')
            .query(`INSERT INTO Payments(OrderID, PaymentMethod, Amount, PaymentStatus)
                    VALUES(@orderId, @method, @amount, @status)`);

        for(const item of resolvedItems){
            const stockUpdate=await new sql.Request(transaction).input('vid',sql.Int,item.VariantID).input('qty',sql.Int,item.quantity)
                .query(`UPDATE Inventory SET Quantity=Quantity-@qty,UpdatedAt=SYSDATETIME() WHERE VariantID=@vid AND Quantity>=@qty; SELECT @@ROWCOUNT AS affected`);
            if(!stockUpdate.recordset[0].affected) throw new Error(`${item.ProductName} vừa hết hàng hoặc không đủ tồn kho. Vui lòng thử lại.`);
            await new sql.Request(transaction).input('oid',sql.Int,order.OrderID).input('vid',sql.Int,item.VariantID)
                .input('name',sql.NVarChar(200),item.ProductName).input('description',sql.NVarChar(500),item.VariantDescription||'')
                .input('price',sql.Decimal(18,2),item.unitPrice).input('qty',sql.Int,item.quantity)
                .query(`INSERT INTO OrderItems(OrderID,VariantID,ProductNameSnapshot,VariantSnapshot,UnitPrice,Quantity)
                  VALUES(@oid,@vid,@name,@description,@price,@qty)`);
        }
        await transaction.commit();
        const orderCode = `ST${order.OrderID}`;
        let bankTransfer = null;
        if (selectedPaymentMethod === 'bank') {
            const bankBin = process.env.BANK_BIN || '';
            const accountNo = process.env.BANK_ACCOUNT_NO || '';
            const accountName = process.env.BANK_ACCOUNT_NAME || '';
            const transferDescription = `SHOPTT ${orderCode}`;
            const qrUrl = bankBin && accountNo
                ? `https://img.vietqr.io/image/${encodeURIComponent(bankBin)}-${encodeURIComponent(accountNo)}-compact2.png?amount=${encodeURIComponent(totalAmount)}&addInfo=${encodeURIComponent(transferDescription)}&accountName=${encodeURIComponent(accountName)}`
                : null;
            bankTransfer = { bankBin, accountNo, accountName, amount: totalAmount, transferDescription, qrUrl };
        }
        return res.status(201).json({success:true,message:selectedPaymentMethod === 'bank' ? 'Đơn hàng đã được tạo. Vui lòng chuyển khoản và chờ cửa hàng xác nhận.' : 'Đơn hàng đã được tạo. Bạn sẽ thanh toán khi nhận hàng.',data:{orderId:order.OrderID,orderCode,totalAmount,createdAt:order.CreatedAt,paymentMethod:selectedPaymentMethod,paymentStatus:selectedPaymentMethod === 'bank' ? 'Pending' : 'Unpaid',bankTransfer}});
    } catch(error){
        try{await transaction.rollback()}catch(_){}
        console.error('CREATE CUSTOMER ORDER ERROR:',error);
        return res.status(400).json({success:false,message:error.message||'Không thể tạo đơn hàng.'});
    }
};

// ========================================
// ADMIN: LẤY TẤT CẢ ĐƠN HÀNG
// ========================================

exports.getAll = async (req, res) => {
    try {
        const pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT
                o.OrderID,
                o.UserID,
                u.FullName AS CustomerName,
                u.Email,
                o.RecipientName,
                o.Phone,
                o.ShippingAddress,
                o.TotalAmount,
                o.OrderStatus,
                o.PaymentMethod,
                o.PaymentStatus,
                o.CreatedAt
            FROM Orders o
            LEFT JOIN Users u ON o.UserID = u.UserID
            ORDER BY o.CreatedAt DESC
        `);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error('GET ALL ORDERS ERROR:', error);

        res.status(500).json({
            success: false,
            message: 'Không thể tải danh sách đơn hàng.'
        });
    }
};


// ========================================
// CUSTOMER: LẤY ĐƠN HÀNG CỦA CHÍNH MÌNH
// ========================================

exports.getMine = async (req, res) => {
    try {
        const pool = await poolPromise;

        // Lấy UserID từ JWT đã xác thực
        const userId = req.user.userId;

        const result = await pool.request()
            .input('userId', userId)
            .query(`
                SELECT
                    o.OrderID,
                    o.UserID,
                    o.RecipientName,
                    o.Phone,
                    o.ShippingAddress,
                    o.TotalAmount,
                    o.OrderStatus,
                    o.PaymentMethod,
                    o.PaymentStatus,
                    o.CreatedAt
                FROM Orders o
                WHERE o.UserID = @userId
                ORDER BY o.CreatedAt DESC
            `);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error('GET MY ORDERS ERROR:', error);

        res.status(500).json({
            success: false,
            message: 'Không thể tải đơn hàng của bạn.'
        });
    }
};


// ========================================
// ADMIN: XEM CHI TIẾT ĐƠN HÀNG
// ========================================

exports.getById = async (req, res) => {
    try {
        const pool = await poolPromise;
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Mã đơn hàng không hợp lệ.'
            });
        }

        const orderResult = await pool.request()
            .input('id', id)
            .query(`
                SELECT
                    o.*,
                    u.FullName AS CustomerName,
                    u.Email
                FROM Orders o
                LEFT JOIN Users u ON o.UserID = u.UserID
                WHERE o.OrderID = @id
            `);

        if (!orderResult.recordset.length) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy đơn hàng.'
            });
        }

        const itemsResult = await pool.request()
            .input('id', id)
            .query(`
                SELECT
                    OrderItemID,
                    ProductNameSnapshot,
                    VariantSnapshot,
                    SizeSnapshot,
                    ColorSnapshot,
                    UnitPrice,
                    Quantity,
                    UnitPrice * Quantity AS Subtotal
                FROM OrderItems
                WHERE OrderID = @id
            `);

        res.json({
            success: true,
            data: {
                order: orderResult.recordset[0],
                items: itemsResult.recordset
            }
        });

    } catch (error) {
        console.error('GET ORDER DETAIL ERROR:', error);

        res.status(500).json({
            success: false,
            message: 'Không thể tải chi tiết đơn hàng.'
        });
    }
};


// ========================================
// CUSTOMER: XEM CHI TIẾT ĐƠN CỦA MÌNH
// ========================================

exports.getMyOrderById = async (req, res) => {
    try {
        const pool = await poolPromise;

        const id = Number(req.params.id);
        const userId = req.user.userId;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Mã đơn hàng không hợp lệ.'
            });
        }

        const orderResult = await pool.request()
            .input('id', id)
            .input('userId', userId)
            .query(`
                SELECT
                    OrderID,
                    UserID,
                    RecipientName,
                    Phone,
                    ShippingAddress,
                    TotalAmount,
                    OrderStatus,
                    PaymentMethod,
                    PaymentStatus,
                    CreatedAt
                FROM Orders
                WHERE OrderID = @id
                AND UserID = @userId
            `);

        if (!orderResult.recordset.length) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy đơn hàng.'
            });
        }

        const itemsResult = await pool.request()
            .input('id', id)
            .query(`
                SELECT
                    OrderItemID,
                    ProductNameSnapshot,
                    VariantSnapshot,
                    SizeSnapshot,
                    ColorSnapshot,
                    UnitPrice,
                    Quantity,
                    UnitPrice * Quantity AS Subtotal
                FROM OrderItems
                WHERE OrderID = @id
            `);

        res.json({
            success: true,
            data: {
                order: orderResult.recordset[0],
                items: itemsResult.recordset
            }
        });

    } catch (error) {
        console.error('GET MY ORDER DETAIL ERROR:', error);

        res.status(500).json({
            success: false,
            message: 'Không thể tải chi tiết đơn hàng.'
        });
    }
};


// ========================================
// ADMIN: CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
// ========================================

exports.updateStatus = async (req, res) => {
    try {
        const pool = await poolPromise;

        const id = Number(req.params.id);
        const { orderStatus } = req.body;

        const allowedStatuses = [
            'Pending',
            'Confirmed',
            'Processing',
            'Shipped',
            'Delivered',
            'Cancelled'
        ];

        if (!allowedStatuses.includes(orderStatus)) {
            return res.status(400).json({
                success: false,
                message: 'Trạng thái đơn hàng không hợp lệ.'
            });
        }

        const result = await pool.request()
            .input('id', id)
            .input('status', orderStatus)
            .query(`
                UPDATE Orders
                SET OrderStatus = @status
                WHERE OrderID = @id;

                SELECT @@ROWCOUNT AS affected;
            `);

        if (!result.recordset[0].affected) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy đơn hàng.'
            });
        }

        res.json({
            success: true,
            message: 'Cập nhật trạng thái thành công.'
        });

    } catch (error) {
        console.error('UPDATE ORDER STATUS ERROR:', error);

        res.status(500).json({
            success: false,
            message: 'Không thể cập nhật trạng thái.'
        });
    }
};

// ADMIN: XÁC NHẬN ĐÃ NHẬN TIỀN CHUYỂN KHOẢN
exports.confirmPayment = async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ success:false, message:'Mã đơn hàng không hợp lệ.' });
    }
    const transaction = new sql.Transaction(await poolPromise);
    try {
        await transaction.begin();
        const order = await new sql.Request(transaction)
            .input('id', sql.Int, id)
            .query(`SELECT OrderID, PaymentMethod, PaymentStatus FROM Orders WITH (UPDLOCK,HOLDLOCK) WHERE OrderID=@id`);
        if (!order.recordset.length) {
            await transaction.rollback();
            return res.status(404).json({ success:false, message:'Không tìm thấy đơn hàng.' });
        }
        if (String(order.recordset[0].PaymentMethod).toLowerCase() !== 'bank') {
            await transaction.rollback();
            return res.status(400).json({ success:false, message:'Đơn hàng này không sử dụng chuyển khoản.' });
        }
        if (String(order.recordset[0].PaymentStatus).toLowerCase() === 'paid') {
            await transaction.rollback();
            return res.status(409).json({ success:false, message:'Đơn hàng này đã được xác nhận thanh toán trước đó.' });
        }
        const payment = await new sql.Request(transaction)
            .input('id', sql.Int, id)
            .query(`SELECT TOP 1 PaymentID FROM Payments WITH (UPDLOCK,HOLDLOCK)
                    WHERE OrderID=@id AND LOWER(PaymentMethod)='bank'`);
        if (!payment.recordset.length) {
            await transaction.rollback();
            return res.status(409).json({ success:false, message:'Không tìm thấy bản ghi thanh toán chuyển khoản của đơn hàng.' });
        }
        await new sql.Request(transaction)
            .input('id', sql.Int, id)
            .query(`UPDATE Orders SET PaymentStatus='Paid' WHERE OrderID=@id;
                    UPDATE Payments SET PaymentStatus='Paid', PaidAt=SYSDATETIME()
                    WHERE OrderID=@id AND LOWER(PaymentMethod)='bank';`);
        await transaction.commit();
        return res.json({ success:true, message:'Đã xác nhận thanh toán chuyển khoản.' });
    } catch (error) {
        try { await transaction.rollback(); } catch (_) {}
        console.error('CONFIRM BANK PAYMENT ERROR:', error);
        return res.status(500).json({ success:false, message:'Không thể xác nhận thanh toán.' });
    }
};

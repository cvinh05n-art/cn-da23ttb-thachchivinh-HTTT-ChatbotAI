const { poolPromise } = require('../config/database');

// Lấy danh sách danh mục
exports.getAll = async (req, res) => {
    try {
        const pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT
                c.CategoryID,
                c.CategoryName,
                c.Description,
                c.ParentID,
                c.IsActive,
                c.CreatedAt,
                p.CategoryName AS ParentName,
                (
                    SELECT COUNT(*)
                    FROM Products pr
                    WHERE pr.CategoryID = c.CategoryID
                ) AS ProductCount
            FROM Categories c
            LEFT JOIN Categories p
                ON p.CategoryID = c.ParentID
            ORDER BY c.CategoryID DESC
        `);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Thêm danh mục
exports.create = async (req, res) => {
    try {
        const {
            categoryName,
            description,
            parentId,
            isActive = true
        } = req.body;

        if (!categoryName?.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Tên danh mục không được để trống.'
            });
        }

        const pool = await poolPromise;

        const result = await pool.request()
            .input('name', categoryName.trim())
            .input('description', description || null)
            .input('parentId', parentId || null)
            .input('isActive', isActive ? 1 : 0)
            .query(`
                INSERT INTO Categories (
                    CategoryName,
                    Description,
                    ParentID,
                    IsActive
                )
                OUTPUT
                    INSERTED.CategoryID,
                    INSERTED.CategoryName,
                    INSERTED.Description,
                    INSERTED.ParentID,
                    INSERTED.IsActive,
                    INSERTED.CreatedAt
                VALUES (
                    @name,
                    @description,
                    @parentId,
                    @isActive
                )
            `);

        res.status(201).json({
            success: true,
            data: result.recordset[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Cập nhật danh mục
exports.update = async (req, res) => {
    try {
        const id = Number(req.params.id);

        const {
            categoryName,
            description,
            parentId,
            isActive
        } = req.body;

        if (!categoryName?.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Tên danh mục không được để trống.'
            });
        }

        if (Number(parentId) === id) {
            return res.status(400).json({
                success: false,
                message: 'Danh mục không thể là danh mục cha của chính nó.'
            });
        }

        const pool = await poolPromise;

        const result = await pool.request()
            .input('id', id)
            .input('name', categoryName.trim())
            .input('description', description || null)
            .input('parentId', parentId || null)
            .input('isActive', isActive ? 1 : 0)
            .query(`
                UPDATE Categories
                SET
                    CategoryName = @name,
                    Description = @description,
                    ParentID = @parentId,
                    IsActive = @isActive
                WHERE CategoryID = @id;

                SELECT
                    CategoryID,
                    CategoryName,
                    Description,
                    ParentID,
                    IsActive,
                    CreatedAt
                FROM Categories
                WHERE CategoryID = @id;
            `);

        if (!result.recordset.length) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy danh mục.'
            });
        }

        res.json({
            success: true,
            data: result.recordset[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Xóa danh mục
exports.remove = async (req, res) => {
    try {
        const pool = await poolPromise;
        const id = Number(req.params.id);

        const used = await pool.request()
            .input('id', id)
            .query(`
                SELECT COUNT(*) AS total
                FROM Products
                WHERE CategoryID = @id
            `);

        const children = await pool.request()
            .input('id', id)
            .query(`
                SELECT COUNT(*) AS total
                FROM Categories
                WHERE ParentID = @id
            `);

        if (
            used.recordset[0].total ||
            children.recordset[0].total
        ) {
            return res.status(409).json({
                success: false,
                message: 'Không thể xóa danh mục đang có sản phẩm hoặc danh mục con. Hãy ngừng hoạt động thay thế.'
            });
        }

        const result = await pool.request()
            .input('id', id)
            .query(`
                DELETE FROM Categories
                WHERE CategoryID = @id
            `);

        if (!result.rowsAffected[0]) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy danh mục.'
            });
        }

        res.json({
            success: true,
            message: 'Đã xóa danh mục.'
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
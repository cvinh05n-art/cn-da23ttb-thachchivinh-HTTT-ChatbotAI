const { poolPromise } = require('../config/database');
const sql = require('mssql');

const slug = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toUpperCase().slice(0, 32) || 'VAR';

exports.getAllProducts = async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT p.ProductID, p.ProductName, p.Description, p.BasePrice, p.Status,
             p.CategoryID, c.CategoryName,
             (SELECT TOP 1 ImageURL FROM ProductImages i WHERE i.ProductID=p.ProductID ORDER BY IsPrimary DESC, ImageID) AS ImageURL,
             ISNULL((SELECT SUM(inv.Quantity) FROM ProductVariants v JOIN Inventory inv ON inv.VariantID=v.VariantID WHERE v.ProductID=p.ProductID AND v.IsActive=1),0) AS Stock
      FROM Products p LEFT JOIN Categories c ON c.CategoryID=p.CategoryID
      ORDER BY p.CreatedAt DESC`);
    res.json({ success: true, count: result.recordset.length, data: result.recordset });
  } catch (e) { console.error(e); res.status(500).json({ success:false, message:'Không thể tải sản phẩm', error:e.message }); }
};

exports.getProductById = async (req, res) => {
  try {
    const pool = await poolPromise;
    const id = Number(req.params.id);
    const p = await pool.request().input('id',sql.Int,id).query(`SELECT p.*, c.CategoryName FROM Products p LEFT JOIN Categories c ON c.CategoryID=p.CategoryID WHERE p.ProductID=@id`);
    if (!p.recordset.length) return res.status(404).json({success:false,message:'Không tìm thấy sản phẩm'});
    const images = await pool.request().input('id',sql.Int,id).query('SELECT * FROM ProductImages WHERE ProductID=@id ORDER BY IsPrimary DESC, ImageID');
    const variants = await pool.request().input('id',sql.Int,id).query(`
      SELECT pv.VariantID, pv.ProductID, pv.SKU, pv.Price, pv.IsActive,
             ISNULL(i.Quantity,0) AS Stock,
             av.AttributeValueID, av.ValueName, a.AttributeID, a.AttributeName
      FROM ProductVariants pv
      LEFT JOIN Inventory i ON i.VariantID=pv.VariantID
      LEFT JOIN VariantAttributeValues vav ON vav.VariantID=pv.VariantID
      LEFT JOIN AttributeValues av ON av.AttributeValueID=vav.AttributeValueID
      LEFT JOIN Attributes a ON a.AttributeID=av.AttributeID
      WHERE pv.ProductID=@id AND pv.IsActive=1
      ORDER BY pv.VariantID, a.AttributeID`);
    const grouped = new Map();
    for (const row of variants.recordset) {
      if (!grouped.has(row.VariantID)) grouped.set(row.VariantID, { VariantID:row.VariantID, ProductID:row.ProductID, SKU:row.SKU, Price:Number(row.Price), Stock:row.Stock, Attributes:[] });
      if (row.AttributeID) grouped.get(row.VariantID).Attributes.push({ AttributeID:row.AttributeID, AttributeName:row.AttributeName, AttributeValueID:row.AttributeValueID, ValueName:row.ValueName });
    }
    const variantList = [...grouped.values()];
    const attributes = new Map();
    variantList.forEach(v => v.Attributes.forEach(a => {
      if (!attributes.has(a.AttributeID)) attributes.set(a.AttributeID,{AttributeID:a.AttributeID,AttributeName:a.AttributeName,Values:[]});
      const entry=attributes.get(a.AttributeID);
      if (!entry.Values.some(x=>x.AttributeValueID===a.AttributeValueID)) entry.Values.push({AttributeValueID:a.AttributeValueID,ValueName:a.ValueName});
    }));
    res.json({success:true,data:{...p.recordset[0],Images:images.recordset,Variants:variantList,Attributes:[...attributes.values()]}});
  } catch(e) { console.error(e); res.status(500).json({success:false,message:e.message}); }
};

// Tạo sản phẩm cùng các thuộc tính và tổ hợp biến thể động.
exports.createProduct = async (req,res) => {
  const { name, code, categoryId, description, price, image, status, attributes = [], variants = [] } = req.body;
  if (!name?.trim() || !Number(categoryId) || !(Number(price)>0)) return res.status(400).json({success:false,message:'Tên, danh mục và giá bán là bắt buộc'});
  if (!Array.isArray(attributes) || !Array.isArray(variants) || !variants.length) return res.status(400).json({success:false,message:'Cần khai báo ít nhất một biến thể sản phẩm.'});
  const pool=await poolPromise, tx=new sql.Transaction(pool);
  try {
    await tx.begin();
    const inserted=await new sql.Request(tx).input('cat',sql.Int,Number(categoryId)).input('name',sql.NVarChar(200),name.trim()).input('desc',sql.NVarChar(sql.MAX),description||'').input('price',sql.Decimal(18,2),Number(price)).input('status',sql.VarChar(20),status==='Ngừng bán'?'Inactive':'Active').query(`INSERT INTO Products(CategoryID,ProductName,Description,BasePrice,Status) OUTPUT INSERTED.ProductID VALUES(@cat,@name,@desc,@price,@status)`);
    const productId=inserted.recordset[0].ProductID;
    const attrValueIds={};
    for (const attr of attributes) {
      const attrName=String(attr.name||'').trim();
      if (!attrName || !Array.isArray(attr.values)) continue;
      const a=await new sql.Request(tx).input('n',sql.NVarChar(100),attrName).query(`IF NOT EXISTS(SELECT 1 FROM Attributes WHERE AttributeName=@n) INSERT INTO Attributes(AttributeName,IsVariantAttribute) VALUES(@n,1); SELECT AttributeID FROM Attributes WHERE AttributeName=@n`);
      const attributeId=a.recordset[0].AttributeID; attrValueIds[attrName]={};
      for (const raw of attr.values) {
        const value=String(raw).trim(); if(!value) continue;
        const v=await new sql.Request(tx).input('aid',sql.Int,attributeId).input('v',sql.NVarChar(100),value).query(`IF NOT EXISTS(SELECT 1 FROM AttributeValues WHERE AttributeID=@aid AND ValueName=@v) INSERT INTO AttributeValues(AttributeID,ValueName) VALUES(@aid,@v); SELECT AttributeValueID FROM AttributeValues WHERE AttributeID=@aid AND ValueName=@v`);
        attrValueIds[attrName][value]=v.recordset[0].AttributeValueID;
      }
    }
    for(let index=0;index<variants.length;index++){
      const variant=variants[index];
      const variantPrice=Number(variant.price||price), stock=Number(variant.stock||0);
      if(!(variantPrice>0)||!Number.isInteger(stock)||stock<0) throw new Error(`Giá hoặc tồn kho của biến thể ${index+1} không hợp lệ.`);
      const sku=String(variant.sku||`${code||'SP'}-${productId}-${index+1}`).replace(/\s/g,'-').slice(0,50);
      const created=await new sql.Request(tx).input('pid',sql.Int,productId).input('sku',sql.VarChar(50),`${slug(sku)}-${productId}-${index+1}`).input('price',sql.Decimal(18,2),variantPrice).query(`INSERT INTO ProductVariants(ProductID,SizeID,ColorID,SKU,Price,IsActive) OUTPUT INSERTED.VariantID VALUES(@pid,NULL,NULL,@sku,@price,1)`);
      const variantId=created.recordset[0].VariantID;
      const selections=variant.attributes||{};
      for(const [attrName,value] of Object.entries(selections)){
        const valueId=attrValueIds[attrName]?.[String(value)];
        if(!valueId) throw new Error(`Giá trị thuộc tính ${attrName}: ${value} chưa được khai báo.`);
        await new sql.Request(tx).input('vid',sql.Int,variantId).input('avid',sql.Int,valueId).query('INSERT INTO VariantAttributeValues(VariantID,AttributeValueID) VALUES(@vid,@avid)');
      }
      await new sql.Request(tx).input('vid',sql.Int,variantId).input('qty',sql.Int,stock).query('INSERT INTO Inventory(VariantID,Quantity) VALUES(@vid,@qty)');
    }
    if(image) await new sql.Request(tx).input('pid',sql.Int,productId).input('url',sql.NVarChar(500),image).query('INSERT INTO ProductImages(ProductID,ImageURL,IsPrimary) VALUES(@pid,@url,1)');
    await tx.commit(); res.status(201).json({success:true,message:'Thêm sản phẩm và biến thể thành công',data:{ProductID:productId}});
  } catch(e){try{await tx.rollback()}catch{} console.error(e);res.status(400).json({success:false,message:e.message||'Không thể thêm sản phẩm'});}
};


// Bổ sung biến thể cho sản phẩm đã tồn tại, không xóa/sửa biến thể cũ.
exports.addProductVariants = async (req, res) => {
  const { attributes = [], variants = [] } = req.body;
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId) || productId <= 0 || !Array.isArray(attributes) || !Array.isArray(variants) || !variants.length) {
    return res.status(400).json({ success: false, message: 'Vui lòng khai báo thuộc tính và ít nhất một tổ hợp biến thể.' });
  }
  const pool = await poolPromise;
  const tx = new sql.Transaction(pool);
  try {
    await tx.begin();
    const product = await new sql.Request(tx).input('id', sql.Int, productId).query('SELECT ProductID, BasePrice FROM Products WHERE ProductID=@id');
    if (!product.recordset.length) throw new Error('Không tìm thấy sản phẩm.');
    const attrValueIds = {};
    for (const attr of attributes) {
      const name = String(attr.name || '').trim();
      if (!name || !Array.isArray(attr.values) || !attr.values.length) throw new Error('Tên thuộc tính và giá trị không được để trống.');
      const a = await new sql.Request(tx).input('name', sql.NVarChar(100), name).query(`IF NOT EXISTS(SELECT 1 FROM Attributes WHERE AttributeName=@name) INSERT INTO Attributes(AttributeName,IsVariantAttribute) VALUES(@name,1); SELECT AttributeID FROM Attributes WHERE AttributeName=@name`);
      const attributeId = a.recordset[0].AttributeID;
      attrValueIds[name] = {};
      for (const raw of attr.values) {
        const value = String(raw || '').trim();
        if (!value) continue;
        const v = await new sql.Request(tx).input('aid', sql.Int, attributeId).input('value', sql.NVarChar(100), value).query(`IF NOT EXISTS(SELECT 1 FROM AttributeValues WHERE AttributeID=@aid AND ValueName=@value) INSERT INTO AttributeValues(AttributeID,ValueName) VALUES(@aid,@value); SELECT AttributeValueID FROM AttributeValues WHERE AttributeID=@aid AND ValueName=@value`);
        attrValueIds[name][value] = v.recordset[0].AttributeValueID;
      }
    }
    for (let index = 0; index < variants.length; index++) {
      const variant = variants[index];
      const selections = variant.attributes || {};
      const selectedIds = Object.entries(selections).map(([name, value]) => attrValueIds[name]?.[String(value)]).filter(Boolean);
      if (!selectedIds.length || selectedIds.length !== attributes.length) throw new Error(`Tổ hợp biến thể ${index + 1} chưa chọn đủ thuộc tính.`);
      const variantPrice = Number(variant.price || product.recordset[0].BasePrice);
      const stock = Number(variant.stock ?? 0);
      if (!(variantPrice > 0) || !Number.isInteger(stock) || stock < 0) throw new Error(`Giá hoặc tồn kho của biến thể ${index + 1} không hợp lệ.`);
      const duplicate = await new sql.Request(tx).input('pid', sql.Int, productId).input('ids', sql.VarChar(sql.MAX), selectedIds.join(',')).query(`
        SELECT TOP 1 pv.VariantID FROM ProductVariants pv
        WHERE pv.ProductID=@pid AND pv.IsActive=1
          AND (SELECT COUNT(*) FROM VariantAttributeValues x WHERE x.VariantID=pv.VariantID)=${selectedIds.length}
          AND NOT EXISTS (SELECT 1 FROM STRING_SPLIT(@ids, ',') wanted WHERE NOT EXISTS (SELECT 1 FROM VariantAttributeValues x WHERE x.VariantID=pv.VariantID AND x.AttributeValueID=TRY_CAST(wanted.value AS INT)))`);
      if (duplicate.recordset.length) throw new Error(`Tổ hợp biến thể ${index + 1} đã tồn tại.`);
      const sku = `${slug(variant.sku || `SP-${productId}-${Date.now()}-${index + 1}`)}-${productId}-${Date.now()}-${index + 1}`.slice(0, 50);
      const created = await new sql.Request(tx).input('pid', sql.Int, productId).input('sku', sql.VarChar(50), sku).input('price', sql.Decimal(18, 2), variantPrice).query('INSERT INTO ProductVariants(ProductID,SizeID,ColorID,SKU,Price,IsActive) OUTPUT INSERTED.VariantID VALUES(@pid,NULL,NULL,@sku,@price,1)');
      const variantId = created.recordset[0].VariantID;
      for (const valueId of selectedIds) await new sql.Request(tx).input('vid', sql.Int, variantId).input('avid', sql.Int, valueId).query('INSERT INTO VariantAttributeValues(VariantID,AttributeValueID) VALUES(@vid,@avid)');
      await new sql.Request(tx).input('vid', sql.Int, variantId).input('qty', sql.Int, stock).query('INSERT INTO Inventory(VariantID,Quantity) VALUES(@vid,@qty)');
    }
    await tx.commit();
    res.status(201).json({ success: true, message: `Đã thêm ${variants.length} biến thể cho sản phẩm.` });
  } catch (e) {
    try { await tx.rollback(); } catch {}
    console.error(e);
    res.status(400).json({ success: false, message: e.message || 'Không thể thêm biến thể.' });
  }
};

exports.updateProduct = async (req,res) => {
  try {
    const {name,categoryId,description,price,status,image}=req.body; const pool=await poolPromise; const id=Number(req.params.id);
    await pool.request().input('id',sql.Int,id).input('name',sql.NVarChar(200),name).input('cat',sql.Int,Number(categoryId)).input('desc',sql.NVarChar(sql.MAX),description||'').input('price',sql.Decimal(18,2),Number(price)).input('status',sql.VarChar(20),status==='Ngừng bán'?'Inactive':'Active').query(`UPDATE Products SET ProductName=@name,CategoryID=@cat,Description=@desc,BasePrice=@price,Status=@status,UpdatedAt=SYSDATETIME() WHERE ProductID=@id`);
    if(image) await pool.request().input('id',sql.Int,id).input('url',sql.NVarChar(500),image).query(`IF EXISTS(SELECT 1 FROM ProductImages WHERE ProductID=@id AND IsPrimary=1) UPDATE ProductImages SET ImageURL=@url WHERE ProductID=@id AND IsPrimary=1 ELSE INSERT INTO ProductImages(ProductID,ImageURL,IsPrimary) VALUES(@id,@url,1)`);
    res.json({success:true,message:'Cập nhật thông tin sản phẩm thành công'});
  } catch(e){console.error(e);res.status(500).json({success:false,message:e.message});}
};

exports.deleteProduct = async (req,res) => {
  try { const pool=await poolPromise; const id=Number(req.params.id);
    const check=await pool.request().input('id',sql.Int,id).query('SELECT COUNT(*) AS n FROM OrderItems oi JOIN ProductVariants pv ON pv.VariantID=oi.VariantID WHERE pv.ProductID=@id');
    if(check.recordset[0].n) return res.status(409).json({success:false,message:'Sản phẩm đã phát sinh đơn hàng, hãy chuyển sang Ngừng bán.'});
    await pool.request().input('id',sql.Int,id).query(`DELETE FROM Inventory WHERE VariantID IN(SELECT VariantID FROM ProductVariants WHERE ProductID=@id); DELETE FROM VariantAttributeValues WHERE VariantID IN(SELECT VariantID FROM ProductVariants WHERE ProductID=@id); DELETE FROM ProductImages WHERE ProductID=@id; DELETE FROM ProductVariants WHERE ProductID=@id; DELETE FROM ProductAttributeValues WHERE ProductID=@id; DELETE FROM Products WHERE ProductID=@id`);
    res.json({success:true,message:'Đã xóa sản phẩm'});
  } catch(e){console.error(e);res.status(500).json({success:false,message:e.message});}
};

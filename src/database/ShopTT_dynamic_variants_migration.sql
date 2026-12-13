/* Chạy một lần trên database ShopTT hiện có bằng SSMS.
   Mở rộng biến thể theo thuộc tính động, giữ nguyên dữ liệu Size/Color cũ. */
USE ShopTT;
GO
IF OBJECT_ID('dbo.Attributes','U') IS NULL
BEGIN
  CREATE TABLE dbo.Attributes (
    AttributeID INT IDENTITY(1,1) PRIMARY KEY,
    AttributeName NVARCHAR(100) NOT NULL UNIQUE,
    IsVariantAttribute BIT NOT NULL CONSTRAINT DF_Attributes_IsVariantAttribute DEFAULT 1
  );
END;
GO
IF OBJECT_ID('dbo.AttributeValues','U') IS NULL
BEGIN
  CREATE TABLE dbo.AttributeValues (
    AttributeValueID INT IDENTITY(1,1) PRIMARY KEY,
    AttributeID INT NOT NULL,
    ValueName NVARCHAR(100) NOT NULL,
    CONSTRAINT FK_AttributeValues_Attributes FOREIGN KEY(AttributeID) REFERENCES dbo.Attributes(AttributeID),
    CONSTRAINT UQ_AttributeValues UNIQUE(AttributeID,ValueName)
  );
END;
GO
IF OBJECT_ID('dbo.VariantAttributeValues','U') IS NULL
BEGIN
  CREATE TABLE dbo.VariantAttributeValues (
    VariantID INT NOT NULL,
    AttributeValueID INT NOT NULL,
    CONSTRAINT PK_VariantAttributeValues PRIMARY KEY(VariantID,AttributeValueID),
    CONSTRAINT FK_VariantAttributeValues_Variants FOREIGN KEY(VariantID) REFERENCES dbo.ProductVariants(VariantID),
    CONSTRAINT FK_VariantAttributeValues_Values FOREIGN KEY(AttributeValueID) REFERENCES dbo.AttributeValues(AttributeValueID)
  );
END;
GO
IF COL_LENGTH('dbo.ProductVariants','SizeID') IS NOT NULL AND EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID('dbo.ProductVariants') AND name='SizeID' AND is_nullable=0)
  ALTER TABLE dbo.ProductVariants ALTER COLUMN SizeID INT NULL;
GO
IF COL_LENGTH('dbo.ProductVariants','ColorID') IS NOT NULL AND EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID('dbo.ProductVariants') AND name='ColorID' AND is_nullable=0)
  ALTER TABLE dbo.ProductVariants ALTER COLUMN ColorID INT NULL;
GO
IF COL_LENGTH('dbo.OrderItems','VariantSnapshot') IS NULL
  ALTER TABLE dbo.OrderItems ADD VariantSnapshot NVARCHAR(500) NULL;
GO
/* Chuyển Size/Color hiện hữu thành thuộc tính động để sản phẩm cũ vẫn hiển thị được. */
IF EXISTS(SELECT 1 FROM sys.tables WHERE name='Sizes')
BEGIN
  IF NOT EXISTS(SELECT 1 FROM dbo.Attributes WHERE AttributeName=N'Kích thước') INSERT dbo.Attributes(AttributeName,IsVariantAttribute) VALUES(N'Kích thước',1);
  INSERT dbo.AttributeValues(AttributeID,ValueName)
  SELECT a.AttributeID,s.SizeName FROM dbo.Sizes s CROSS JOIN dbo.Attributes a
  WHERE a.AttributeName=N'Kích thước' AND NOT EXISTS(SELECT 1 FROM dbo.AttributeValues av WHERE av.AttributeID=a.AttributeID AND av.ValueName=s.SizeName);
  INSERT dbo.VariantAttributeValues(VariantID,AttributeValueID)
  SELECT pv.VariantID,av.AttributeValueID FROM dbo.ProductVariants pv JOIN dbo.Sizes s ON s.SizeID=pv.SizeID
  JOIN dbo.Attributes a ON a.AttributeName=N'Kích thước' JOIN dbo.AttributeValues av ON av.AttributeID=a.AttributeID AND av.ValueName=s.SizeName
  WHERE NOT EXISTS(SELECT 1 FROM dbo.VariantAttributeValues x WHERE x.VariantID=pv.VariantID AND x.AttributeValueID=av.AttributeValueID);
END;
GO
IF EXISTS(SELECT 1 FROM sys.tables WHERE name='Colors')
BEGIN
  IF NOT EXISTS(SELECT 1 FROM dbo.Attributes WHERE AttributeName=N'Màu sắc') INSERT dbo.Attributes(AttributeName,IsVariantAttribute) VALUES(N'Màu sắc',1);
  INSERT dbo.AttributeValues(AttributeID,ValueName)
  SELECT a.AttributeID,c.ColorName FROM dbo.Colors c CROSS JOIN dbo.Attributes a
  WHERE a.AttributeName=N'Màu sắc' AND NOT EXISTS(SELECT 1 FROM dbo.AttributeValues av WHERE av.AttributeID=a.AttributeID AND av.ValueName=c.ColorName);
  INSERT dbo.VariantAttributeValues(VariantID,AttributeValueID)
  SELECT pv.VariantID,av.AttributeValueID FROM dbo.ProductVariants pv JOIN dbo.Colors c ON c.ColorID=pv.ColorID
  JOIN dbo.Attributes a ON a.AttributeName=N'Màu sắc' JOIN dbo.AttributeValues av ON av.AttributeID=a.AttributeID AND av.ValueName=c.ColorName
  WHERE NOT EXISTS(SELECT 1 FROM dbo.VariantAttributeValues x WHERE x.VariantID=pv.VariantID AND x.AttributeValueID=av.AttributeValueID);
END;
GO
INSERT INTO dbo.Inventory(VariantID,Quantity)
SELECT pv.VariantID,0 FROM dbo.ProductVariants pv
WHERE NOT EXISTS(SELECT 1 FROM dbo.Inventory i WHERE i.VariantID=pv.VariantID);
GO
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE name='IX_VariantAttributeValues_ValueID' AND object_id=OBJECT_ID('dbo.VariantAttributeValues'))
  CREATE INDEX IX_VariantAttributeValues_ValueID ON dbo.VariantAttributeValues(AttributeValueID);
GO
PRINT N'Đã cập nhật cấu trúc biến thể động cho ShopTT.';
GO

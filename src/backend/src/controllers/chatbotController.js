const { poolPromise } = require('../config/database');
const sql = require('mssql');

exports.chat = async (req, res) => {
  const message = String(req.body?.message || '').trim();
  let sessionId = Number(req.body?.sessionId) || null;
  if (!message) return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung cần tư vấn.' });
  if (message.length > 2000) return res.status(400).json({ success: false, message: 'Tin nhắn tối đa 2.000 ký tự.' });

  try {
    const pool = await poolPromise;
    if (sessionId) {
      const exists = await pool.request().input('id', sql.Int, sessionId)
        .query('SELECT SessionID FROM ChatSessions WHERE SessionID=@id');
      if (!exists.recordset.length) sessionId = null;
    }
    if (!sessionId) {
      const created = await pool.request().query('INSERT INTO ChatSessions(UserID) OUTPUT INSERTED.SessionID VALUES(NULL)');
      sessionId = created.recordset[0].SessionID;
    }

    // Dữ liệu tư vấn luôn lấy từ SQL Server, không dùng giá/tồn kho do người dùng gửi lên.
    const catalog = await pool.request().input('term', sql.NVarChar(200), `%${message.slice(0, 100)}%`).query(`
      SELECT TOP 12 p.ProductID,p.ProductName,p.Description,p.BasePrice,
        c.CategoryName,b.BrandName,
        (SELECT TOP 1 ImageURL FROM ProductImages pi WHERE pi.ProductID=p.ProductID ORDER BY IsPrimary DESC,ImageID) AS ImageURL,
        ISNULL((SELECT SUM(i.Quantity) FROM ProductVariants pv JOIN Inventory i ON i.VariantID=pv.VariantID WHERE pv.ProductID=p.ProductID AND pv.IsActive=1),0) AS Stock
      FROM Products p LEFT JOIN Categories c ON c.CategoryID=p.CategoryID
      LEFT JOIN Brands b ON b.BrandID=p.BrandID
      WHERE p.Status='Active' AND (p.ProductName LIKE @term OR c.CategoryName LIKE @term OR b.BrandName LIKE @term)
      ORDER BY p.ProductName`);

    await pool.request().input('sid', sql.Int, sessionId).input('content', sql.NVarChar(sql.MAX), message)
      .query("INSERT INTO ChatMessages(SessionID,Sender,MessageContent) VALUES(@sid,'User',@content)");

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      const answer = catalog.recordset.length
        ? `Mình tìm thấy ${catalog.recordset.length} sản phẩm phù hợp trong ShopTT:\n${catalog.recordset.map(p => `• ${p.ProductName} | ${Number(p.BasePrice).toLocaleString('vi-VN')}đ | Tồn kho: ${p.Stock}`).join('\n')}\n\nBạn cho mình biết thêm ngân sách hoặc kiểu sản phẩm muốn tìm nhé.`
        : 'Mình chưa tìm thấy sản phẩm khớp trực tiếp với từ khóa. Bạn thử cho biết loại sản phẩm, thương hiệu hoặc ngân sách nhé.';
      await pool.request().input('sid', sql.Int, sessionId).input('content', sql.NVarChar(sql.MAX), answer)
        .query("INSERT INTO ChatMessages(SessionID,Sender,MessageContent) VALUES(@sid,'Assistant',@content)");
      return res.json({ success: true, sessionId, answer, mode: 'catalog-fallback', aiConfigured: false });
    }

    const history = await pool.request().input('sid', sql.Int, sessionId).query(`
      SELECT TOP 10 Sender,MessageContent FROM ChatMessages WHERE SessionID=@sid
      ORDER BY MessageID DESC`);
    const messages = [
      { role: 'system', content: 'Bạn là trợ lý tư vấn mua sắm của ShopTT. Trả lời bằng tiếng Việt, ngắn gọn, thân thiện. Chỉ khẳng định giá, tồn kho, tên sản phẩm dựa trên dữ liệu catalog được cung cấp. Nếu không có dữ liệu thì nói rõ chưa tra cứu được, không tự bịa.' },
      { role: 'system', content: `Dữ liệu sản phẩm hiện tìm được từ ShopTT (JSON): ${JSON.stringify(catalog.recordset)}` },
      ...history.recordset.reverse().map(row => ({ role: row.Sender === 'User' ? 'user' : 'assistant', content: row.MessageContent }))
    ];
    const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', messages, temperature: 0.4 })
    });
    const payload = await response.json();
    if (!response.ok) {
  console.error('GEMINI API RESPONSE:', response.status, JSON.stringify(payload));
  throw new Error(payload.error?.message || `AI provider trả về HTTP ${response.status}`);
}
    const answer = payload.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error('AI không trả về nội dung.');
    await pool.request().input('sid', sql.Int, sessionId).input('content', sql.NVarChar(sql.MAX), answer)
      .query("INSERT INTO ChatMessages(SessionID,Sender,MessageContent) VALUES(@sid,'Assistant',@content)");
    return res.json({ success: true, sessionId, answer, mode: 'ai', aiConfigured: true });
  } catch (error) {
    console.error('CHATBOT ERROR:', error);
    return res.status(500).json({ success: false, message: 'Chatbot hiện chưa thể trả lời. Vui lòng thử lại sau.' });
  }
};

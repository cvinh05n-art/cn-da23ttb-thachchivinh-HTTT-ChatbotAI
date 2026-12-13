import { useState } from 'react';
import { MessageCircle, X, Send, Bot } from 'lucide-react';
import api from '../services/api';
import './Chatbot.css';

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([{ role: 'assistant', content: 'Xin chào! Mình có thể giúp bạn tìm sản phẩm, kiểm tra giá và tư vấn lựa chọn tại ShopTT.' }]);

  const send = async (event) => {
    event?.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    setText('');
    setMessages(current => [...current, { role: 'user', content }]);
    setBusy(true);
    try {
      const { data } = await api.post('/chatbot', { message: content, sessionId });
      setSessionId(data.sessionId);
      setMessages(current => [...current, { role: 'assistant', content: data.answer }]);
    } catch (error) {
      setMessages(current => [...current, { role: 'assistant', content: error.response?.data?.message || 'Không thể kết nối chatbot lúc này.' }]);
    } finally { setBusy(false); }
  };

  return <div className="shoptt-chatbot">
    {open && <section className="chatbot-panel" aria-label="Chatbot ShopTT">
      <header><div><Bot size={20}/><span><strong>Trợ lý ShopTT</strong><small>Tư vấn sản phẩm</small></span></div><button onClick={() => setOpen(false)} aria-label="Đóng"><X size={19}/></button></header>
      <div className="chatbot-messages">{messages.map((message, index) => <div key={index} className={`chatbot-message ${message.role}`}>{message.content}</div>)}{busy && <div className="chatbot-message assistant">Đang tìm câu trả lời...</div>}</div>
      <form onSubmit={send}><input value={text} onChange={e => setText(e.target.value)} placeholder="Bạn cần tư vấn gì?" maxLength={2000}/><button disabled={busy || !text.trim()} aria-label="Gửi"><Send size={18}/></button></form>
    </section>}
    <button className="chatbot-launcher" onClick={() => setOpen(value => !value)} aria-label="Mở chatbot">{open ? <X/> : <MessageCircle/>}</button>
  </div>;
}

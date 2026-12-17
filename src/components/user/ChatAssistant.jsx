import {
  Bot,
  CalendarDays,
  ChevronRight,
  Clock3,
  MapPin,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { sendBookingChat } from '../../services/courtApi';

const quickPrompts = [
  'Mai tôi rảnh sau 18 giờ, sân nào rẻ?',
  'Nếu trời mưa thì giờ nào chơi tốt hơn?',
  'Thanh toán chuyển khoản như thế nào?',
];

const firstMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Chào bạn! Bạn cứ gõ câu hỏi theo cách tự nhiên. Các nút gợi ý bên dưới chỉ là ví dụ, không bắt buộc. Mình có thể tìm giờ trống, so sánh giá, xem thời tiết và hướng dẫn đặt sân hoặc thanh toán.',
  suggestions: [],
};

const emptyContext = {
  court_id: null,
  last_court_id: null,
  date: null,
  duration: null,
  period: 'any',
  earliest_time: null,
  max_price: null,
};

function money(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function contextLabel(context) {
  const parts = [];

  if (context?.date) {
    parts.push(new Date(`${context.date}T00:00:00`).toLocaleDateString('vi-VN'));
  }

  if (context?.court_id) {
    parts.push(`sân đang xem #${context.court_id}`);
  }

  if (context?.duration) {
    parts.push(`${context.duration} giờ`);
  }

  const periods = {
    morning: 'buổi sáng',
    afternoon: 'buổi chiều',
    evening: 'buổi tối',
  };

  if (context?.period && context.period !== 'any') {
    parts.push(periods[context.period]);
  }

  if (context?.earliest_time) {
    parts.push(`từ ${context.earliest_time}`);
  }

  if (context?.max_price) {
    parts.push(`tổng tối đa ${money(context.max_price)}đ`);
  }

  return parts.join(' · ');
}

export function ChatAssistant({ open, onOpen, onClose, onChoose, seedContext }) {
  const [messages, setMessages] = useState([firstMessage]);
  const [input, setInput] = useState('');
  const [context, setContext] = useState(emptyContext);
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!open) {
      previousFocusRef.current?.focus?.();
      return;
    }

    previousFocusRef.current = document.activeElement;

    if (seedContext) {
      setContext({
        ...emptyContext,
        court_id: seedContext.court_id ?? null,
        date: seedContext.date ?? null,
        duration: seedContext.duration ?? null,
      });
    }

    inputRef.current?.focus();
  }, [open, seedContext?.court_id, seedContext?.date, seedContext?.duration]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', closeOnEscape);

    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, sending]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function resetConversation() {
    abortRef.current?.abort();
    setMessages([firstMessage]);
    setContext(emptyContext);
    setInput('');
    setSending(false);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  async function sendMessage(value = input) {
    const text = value.trim();

    if (!text || sending) {
      return;
    }

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      suggestions: [],
    };
    const nextMessages = [...messages, userMessage];

    setMessages(nextMessages);
    setInput('');
    setSending(true);
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    try {
      const data = await sendBookingChat(
        {
          message: text,
          context,
          history: messages.slice(-8).map((item) => ({
            role: item.role,
            content: item.text,
          })),
        },
        abortRef.current.signal,
      );

      setContext((current) => ({
        ...current,
        ...(data.context || {}),
      }));
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: data.message,
          suggestions: data.suggestions || [],
          weather: data.weather || null,
          mode: data.mode,
          meta: data.meta || null,
        },
      ]);
    } catch (error) {
      if (error.name !== 'AbortError') {
        setMessages((current) => [
          ...current,
          {
            id: `error-${Date.now()}`,
            role: 'assistant',
            text:
              error instanceof TypeError
                ? 'Mình chưa kết nối được máy chủ. Bạn kiểm tra backend rồi thử lại nhé.'
                : error.message ||
                  'Mình chưa kết nối được dữ liệu sân. Bạn thử lại sau nhé.',
            suggestions: [],
            error: true,
          },
        ]);
      }
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        className="chat-launcher"
        onClick={onOpen}
        aria-label="Mở trợ lý tìm sân"
      >
        <MessageCircle size={23} />
        <span>Hỏi trợ lý</span>
      </button>
    );
  }

  return (
    <aside className="chat-panel" role="dialog" aria-label="Trợ lý tìm sân">
      <header className="chat-header">
        <div className="chat-avatar">
          <Bot size={21} />
        </div>
        <div>
          <strong>Trợ lý tìm sân</strong>
          <span>
            <i /> Hỏi tự nhiên · dùng dữ liệu lịch sân thật
          </span>
        </div>
        <div className="chat-header-actions">
          <button
            type="button"
            onClick={resetConversation}
            aria-label="Xóa cuộc trò chuyện và các điều kiện"
            title="Làm lại từ đầu"
          >
            <RotateCcw size={17} />
          </button>
          <button type="button" onClick={onClose} aria-label="Đóng trợ lý">
            <X size={19} />
          </button>
        </div>
      </header>

      {contextLabel(context) && (
        <div className="chat-context">
          <Sparkles size={14} />
          Đang tìm: {contextLabel(context)}
        </div>
      )}

      <div
        className="chat-messages"
        ref={listRef}
        aria-live="polite"
        aria-relevant="additions"
      >
        {messages.map((message) => (
          <div className={`chat-message ${message.role}`} key={message.id}>
            <div className={`chat-bubble ${message.error ? 'error' : ''}`}>
              {message.text}
            </div>

            {message.weather && (
              <div className="chat-weather">
                <b>{message.weather.headline}</b>
                <span>{message.weather.message}</span>
                {message.weather.suggestions?.[0] && (
                  <small>
                    <Clock3 size={12} />
                    {message.weather.suggestions[0].start_time} –{' '}
                    {message.weather.suggestions[0].end_time}
                    {' · '}
                    {message.weather.suggestions[0].condition}
                    {' · mưa '}
                    {message.weather.suggestions[0].rain_probability}%
                  </small>
                )}
                {message.weather.location && (
                  <small>
                    <MapPin size={12} /> {message.weather.location}
                  </small>
                )}
              </div>
            )}

            {message.suggestions?.map((suggestion) => (
              <article
                className="chat-suggestion"
                key={`${suggestion.court_id}-${suggestion.date}-${suggestion.start_time}`}
              >
                <div>
                  <strong>
                    {suggestion.court_code} - {suggestion.court_name}
                  </strong>
                  <span>
                    <MapPin size={13} /> {suggestion.area}
                  </span>
                </div>
                <p>
                  <span>
                    <CalendarDays size={14} />{' '}
                    {new Date(`${suggestion.date}T00:00:00`).toLocaleDateString(
                      'vi-VN',
                    )}
                  </span>
                  <span>
                    <Clock3 size={14} /> {suggestion.start_time} – {suggestion.end_time}
                  </span>
                </p>
                <footer>
                  <b>{money(suggestion.total_price)}đ</b>
                  <button type="button" onClick={() => onChoose(suggestion)}>
                    Chọn lịch <ChevronRight size={14} />
                  </button>
                </footer>
              </article>
            ))}
          </div>
        ))}

        {sending && (
          <div className="chat-message assistant">
            <div className="chat-bubble chat-typing">
              <i />
              <i />
              <i /> Đang hiểu yêu cầu và kiểm tra dữ liệu...
            </div>
          </div>
        )}
      </div>

      {messages.length === 1 && (
        <div className="chat-quick-start">
          <span>Ví dụ để bắt đầu · bạn vẫn có thể gõ câu khác</span>
          <div className="chat-quick-prompts">
            {quickPrompts.map((prompt) => (
              <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        className="chat-input"
        onSubmit={(event) => {
          event.preventDefault();
          sendMessage();
        }}
      >
        <input
          ref={inputRef}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Nhập chat...?"
          aria-label="Nhập câu hỏi cho trợ lý tìm sân"
          maxLength={500}
          disabled={sending}
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Gửi câu hỏi"
        >
          <Send size={18} />
        </button>
      </form>

      <small className="chat-note">
        Không cần dùng câu mẫu · trợ lý chỉ gợi ý, không tự tạo đơn.
      </small>
    </aside>
  );
}

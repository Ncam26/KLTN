import {
  BellRing,
  Bot,
  CalendarDays,
  ChevronRight,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { CourtCard } from './CourtCard';
import { CourtFilters } from './CourtFilters';
import { useState } from 'react';

export function HomePage({
  search,
  setSearch,
  courts,
  selectCourt,
  favorites,
  setFavorites,
  onOpenChat,
}) {
  const [filterResults, setFilterResults] = useState(null);
  const visibleCourts = filterResults
    ? courts.filter((court) => filterResults.some((result) => result.id === court.id))
    : courts;
  function toggleFavorite(id) {
    setFavorites(
      favorites.includes(id)
        ? favorites.filter((item) => item !== id)
        : [...favorites, id],
    );
  }

  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">SÂN CẦU LÔNG MINH TIẾN</p>
          <h1>Tìm sân cầu lông</h1>
          <p className="hero-copy">
            Chọn sân để xem giá thuê và giờ còn trống theo ngày bạn muốn chơi.
          </p>
          <div className="search-box">
            <Search size={20} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nhập tên sân hoặc khu vực"
            />
            <button
              onClick={() =>
                document
                  .getElementById('court-list')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              Tìm sân
            </button>
          </div>
        </div>

        <div className="hero-visual">
          <div className="mini-court">
            <div className="court-line one" />
            <div className="court-line two" />
            <div className="court-line three" />
            <span>MINH TIẾN</span>
          </div>
        </div>
      </section>

      <section className="ai-box">
        <div className="ai-icon">
          <Bot size={25} />
        </div>
        <div>
          <p className="eyebrow green">TRỢ LÝ TÌM SÂN</p>
          <h2>Hỏi để tìm lịch chơi phù hợp</h2>
          <p>
            Cứ hỏi bằng câu tự nhiên về ngày, giờ, mức giá, thời tiết hoặc cách thanh
            toán. Trợ lý sẽ đối chiếu dữ liệu thật trước khi gợi ý.
          </p>
        </div>
        <button onClick={onOpenChat}>
          Hỏi trợ lý <ChevronRight size={16} />
        </button>
      </section>

      <section className="court-section" id="court-list">
        <div className="section-heading">
          <div>
            <h2>Danh sách sân</h2>
          </div>
          <p>{visibleCourts.length} sân đang hiển thị</p>
        </div>
        <CourtFilters onResults={setFilterResults} />
        <div className="court-grid">
          {visibleCourts.map((item) => (
            <CourtCard
              key={item.id}
              court={item}
              selectCourt={selectCourt}
              favorite={favorites.includes(item.id)}
              toggleFavorite={toggleFavorite}
            />
          ))}
        </div>
        {!visibleCourts.length && (
          <p className="no-result">
            Không tìm thấy sân phù hợp. Bạn thử tên khu vực khác nhé.
          </p>
        )}
      </section>

      <section className="how-it-works">
        <div>
          <p className="eyebrow light">NHANH, GỌN, DỄ</p>
          <h2>3 bước để vào sân</h2>
          <p>Không cần gọi điện, không cần chờ đợi.</p>
        </div>
        <div className="steps">
          {[
            [Search, 'Tìm sân', 'Xem sân gần bạn và mức giá.'],
            [CalendarDays, 'Chọn giờ', 'Xem lịch trống và chọn khung giờ.'],
            [BellRing, 'Nhận nhắc lịch', 'Hệ thống gửi nhắc lịch trước giờ chơi.'],
          ].map(([Icon, title, text], index) => (
            <article key={title}>
              <b>0{index + 1}</b>
              <Icon />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

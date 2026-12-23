import { HistorySuggestions } from './HistorySuggestions';
import { WeeklySchedule, weeklySlots, RateSummary } from './WeeklySchedule';
import { CourtImage } from '../CourtImage';
import './BookingPreview.css';
import {
  Banknote,
  CalendarDays,
  ChevronRight,
  Clock3,
  CloudRain,
  Copy,
  Landmark,
  MapPin,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createBooking,
  previewBooking,
  getAvailableTimes,
  getWeatherRecommendation,
  submitBankTransfer,
} from '../../services/courtApi';
import { formatDate, isMaintenance } from '../../utils';

function dateValue(addDays = 0) {
  const date = new Date();

  date.setDate(date.getDate() + addDays);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function displayDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getBookableStartTimes(slotList, duration) {
  return slotList
    .filter((slot, index) => {
      if (!slot.available) {
        return false;
      }

      for (let position = index; position < index + duration; position += 1) {
        const current = slotList[position];
        const previous = slotList[position - 1];

        if (!current?.available) {
          return false;
        }

        if (position > index && previous?.end_time !== current.start_time) {
          return false;
        }
      }

      return true;
    })
    .map((slot) => slot.start_time);
}

export function BookingPage({
  customerId,
  courts,
  court,
  setCourt,
  isUser,
  openAuth,
  onBookingCreated,
  showNotice,
  requestedSelection,
  onSelectionConsumed,
  onAssistantContextChange,
}) {
  const [selectedDate, setSelectedDate] = useState(dateValue());

  const [duration, setDuration] = useState(1);

  const [slots, setSlots] = useState([]);
  const [selectedStart, setSelectedStart] = useState('');

  const [loadingSlots, setLoadingSlots] = useState(false);

  const [weatherAdvice, setWeatherAdvice] = useState(null);

  const [loadingWeather, setLoadingWeather] = useState(false);

  const loadRequest = useRef(0);
  const pendingSelection = useRef(null);
  const [selectionRequestId, setSelectionRequestId] = useState(null);

  const [booking, setBooking] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState('pay_at_court');
  const [bookingType, setBookingType] = useState('single');
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [weekdays, setWeekdays] = useState([]);
  const [settings, setSettings] = useState({});
  const monthly = bookingType === 'monthly';
  const schedule = weeklySlots(weekdays, settings, slots, selectedStart, duration);
  const invalidPlan = !schedule.length || schedule.some(row => !row.end_time);
  useEffect(() => setSettings({}), [court?.id]);
  const previewVersion = useRef(0);
  useEffect(() => {
    previewVersion.current += 1;
    setPreview(null);
  }, [
    court?.id,
    selectedDate,
    selectedStart,
    duration,
    bookingType,
    weekdays,
    settings,
    paymentMethod,
  ]);

  const [bankInfo, setBankInfo] = useState(null);

  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  const closed = isMaintenance(court, selectedDate);

  useEffect(() => {
    if (
      !requestedSelection ||
      Number(requestedSelection.courtId) !== Number(court?.id)
    ) {
      return;
    }

    loadRequest.current += 1;
    pendingSelection.current = requestedSelection;
    setSelectionRequestId(requestedSelection.requestId);
    setLoadingSlots(false);
    setLoadingWeather(false);
    setSelectedDate(requestedSelection.date);
    setDuration(Number(requestedSelection.duration || 1));
  }, [requestedSelection?.requestId, court?.id]);

  useEffect(() => {
    if (!court?.id) {
      return;
    }

    if (
      pendingSelection.current &&
      (pendingSelection.current.date !== selectedDate ||
        Number(pendingSelection.current.duration || 1) !== duration)
    ) {
      return;
    }

    loadAvailableTimes();
  }, [court?.id, selectedDate, duration, selectionRequestId]);

  useEffect(
    () => () => {
      loadRequest.current += 1;
    },
    [],
  );

  useEffect(() => {
    setSelectedStart('');
  }, [duration]);

  useEffect(() => {
    if (!court?.id) {
      return;
    }

    onAssistantContextChange?.({
      court_id: Number(court.id),
      date: selectedDate,
      duration,
    });
  }, [court?.id, selectedDate, duration, onAssistantContextChange]);

  async function loadAvailableTimes() {
    const requestId = loadRequest.current + 1;
    loadRequest.current = requestId;

    setLoadingSlots(true);
    setLoadingWeather(true);
    setSlots([]);
    setSelectedStart('');
    setWeatherAdvice(null);

    try {
      const data = await getAvailableTimes(court.id, selectedDate);

      if (requestId !== loadRequest.current) {
        return;
      }

      const nextSlots = data.slots || [];
      const bookableTimes = getBookableStartTimes(nextSlots, duration);

      setSlots(nextSlots);
      setLoadingSlots(false);

      const requested = pendingSelection.current;

      if (
        requested &&
        Number(requested.courtId) === Number(court.id) &&
        requested.date === selectedDate &&
        Number(requested.duration || 1) === duration
      ) {
        if (bookableTimes.includes(requested.startTime)) {
          setSelectedStart(requested.startTime);
          showNotice(`Đã kiểm tra lại và chọn khung ${requested.startTime}.`);
        } else {
          showNotice('Khung giờ được gợi ý vừa thay đổi. Vui lòng chọn giờ khác.');
        }

        pendingSelection.current = null;
        onSelectionConsumed?.();
      }

      if (bookableTimes.length === 0) {
        setWeatherAdvice({
          status: 'no_available_slots',
          headline: 'Chưa tìm thấy giờ phù hợp',
          message:
            'Sân chưa còn đủ khung giờ liên tiếp cho thời lượng bạn chọn. Hãy thử đổi thời lượng, ngày hoặc sân khác.',
          suggestions: [],
        });
        return;
      }

      try {
        const advice = await getWeatherRecommendation(court.id, selectedDate, duration);

        if (requestId === loadRequest.current) {
          setWeatherAdvice(advice);
        }
      } catch {
        if (requestId === loadRequest.current) {
          setWeatherAdvice({
            status: 'temporarily_unavailable',
            headline: 'Chưa tải được thời tiết',
            message: 'Bạn vẫn có thể chọn khung giờ và đặt sân bình thường.',
            suggestions: [],
          });
        }
      }
    } catch (error) {
      if (requestId === loadRequest.current) {
        setSlots([]);
        setWeatherAdvice(null);
        showNotice(error.message);
      }
    } finally {
      if (requestId === loadRequest.current) {
        setLoadingSlots(false);
        setLoadingWeather(false);
      }
    }
  }

  function pickCourt(item) {
    loadRequest.current += 1;
    pendingSelection.current = null;
    onSelectionConsumed?.();
    setCourt(item);
    setSelectedStart('');
  }

  function changeDate(value) {
    loadRequest.current += 1;
    pendingSelection.current = null;
    onSelectionConsumed?.();
    setSelectedDate(value);
  }

  function changeDuration(value) {
    loadRequest.current += 1;
    pendingSelection.current = null;
    onSelectionConsumed?.();
    setDuration(value);
  }

  function pickSuggestedTime(startTime, source = 'thời tiết') {
    const index = slots.findIndex((slot) => slot.start_time === startTime);

    if (index < 0 || !canChooseSlot(index)) {
      showNotice('Khung giờ này vừa thay đổi. Vui lòng chọn giờ khác.');
      return;
    }

    setSelectedStart(startTime);
    showNotice(`Đã chọn giờ ${startTime} theo gợi ý ${source}.`);
  }

  function canChooseSlot(index) {
    if (!slots[index]?.available) {
      return false;
    }

    if (index + duration > slots.length) {
      return false;
    }

    for (let position = index; position < index + duration; position += 1) {
      if (!slots[position]?.available) {
        return false;
      }

      if (position > index) {
        const previous = slots[position - 1];
        const current = slots[position];

        if (previous.end_time !== current.start_time) {
          return false;
        }
      }
    }

    return true;
  }

  const selectedIndex = useMemo(
    () => slots.findIndex((slot) => slot.start_time === selectedStart),
    [slots, selectedStart],
  );

  const selectedEnd =
    selectedIndex >= 0 ? slots[selectedIndex + duration - 1]?.end_time : '';

  function isInsideSelection(index) {
    return (
      selectedIndex >= 0 && index >= selectedIndex && index < selectedIndex + duration
    );
  }

  async function confirmBooking() {
    if (!isUser) {
      showNotice('Vui lòng đăng nhập trước khi đặt sân.');

      openAuth();
      return;
    }

    if (
      loadingSlots || (monthly ? invalidPlan || !preview : !selectedStart || !selectedEnd || selectedIndex < 0 || !canChooseSlot(selectedIndex))
    ) {
      showNotice('Vui lòng chọn khung giờ còn trống.');
      return;
    }

    setBooking(true);

    try {
      const data = await createBooking({
        ...payload,
        quoted_total: totalPrice,
      });

      onBookingCreated({
        id: data.booking.id,
        court: court.name,
        day: monthly ? data.session_count + " buổi" : displayDate(selectedDate),
        time: monthly ? 'Lịch linh hoạt' : `${selectedStart} – ${selectedEnd}`,
        price: data.total_price,
        status: 'Chờ admin duyệt — chưa giữ sân',
      });

      showNotice(data.message);

      if (data.bank_transfer) {
        setBankInfo(data.bank_transfer);
      }

      setPreview(null);
      setSelectedStart('');
      await loadAvailableTimes();
    } catch (error) {
      showNotice(error.message);

      /*
       * Nếu người khác vừa đặt cùng giờ,
       * tải lại lịch để khóa khung giờ đó.
       */
      if (error.status === 409) {
        await loadAvailableTimes();
      }
    } finally {
      setBooking(false);
    }
  }

  async function copyText(text, message) {
    try {
      await navigator.clipboard.writeText(text);
      showNotice(message);
    } catch {
      showNotice('Không sao chép được. Bạn hãy sao chép thủ công.');
    }
  }

  async function confirmTransferSubmitted() {
    if (!bankInfo?.booking_id) {
      return;
    }

    try {
      setSubmittingTransfer(true);

      const data = await submitBankTransfer(bankInfo.booking_id);

      showNotice(data.message);
      setBankInfo(null);
    } catch (error) {
      showNotice(error.message);
    } finally {
      setSubmittingTransfer(false);
    }
  }

  if (!court) {
    return (
      <main className="page">
        <div className="empty">
          <div className="empty-icon">
            <CalendarDays size={33} />
          </div>
          <h2>Chưa có sân nào để đặt</h2>
          <p>Danh sách sân đang được cập nhật. Bạn vui lòng thử lại sau.</p>
        </div>
      </main>
    );
  }

  const payload = {
    court_id: court.id,
    booking_date: selectedDate,
    start_time: monthly ? schedule[0]?.start_time : selectedStart,
    end_time: monthly ? schedule[0]?.end_time : selectedEnd,
    booking_type: bookingType,
    payment_method: paymentMethod,
    ...(monthly ? { weekdays, weekly_slots: schedule } : {}),
  };
  const totalPrice = preview?.total_price ?? (monthly || !selectedEnd ? null :
    slots.slice(selectedIndex, selectedIndex + duration)
      .reduce((sum, slot) => sum + Number(slot.price ?? court.price), 0));

  return (
    <main className="page">
      <div className="page-label">
        TRANG CHỦ
        <ChevronRight size={13} />
        ĐẶT SÂN
      </div>

      <div className="page-title">
        <div>
          <p className="eyebrow green">ĐẶT SÂN ONLINE</p>

          <h1>Chọn lịch chơi của bạn</h1>
        </div>

        <span>⚡ Khung giờ được cập nhật trực tiếp</span>
      </div>

      <div className="booking-layout">
        <aside className="court-list">
          {courts.map((item) => (
            <button
              type="button"
              key={item.id}
              className={court.id === item.id ? 'selected' : ''}
              onClick={() => pickCourt(item)}
            >
<CourtImage src={item.image} alt={item.name} code={item.code} />

              <span>
                <b>{item.code ? `${item.code} - ${item.name}` : item.name}</b>

                <small>
                  <MapPin size={12} />
                  {item.area.split(',')[0]}
                </small>

                <strong>
                  {item.price.toLocaleString('vi-VN')}
                  đ/giờ
                </strong>
              </span>
            </button>
          ))}
        </aside>

        <section className="booking-card">
          <div className="booking-cover">
<CourtImage src={court.image} alt={court.name} code={court.code} />

            <span>{closed ? 'Bảo trì trong ngày đã chọn' : 'Đang nhận đặt sân'}</span>
          </div>

          <div className="booking-title">
            <div>
              <h2>{court.code ? `${court.code} - ${court.name}` : court.name}</h2>

              <p>
                <MapPin size={15} />
                {court.area}
              </p>

              <p className="court-open-time">
                <Clock3 size={14} />
                Mở cửa {court.openingTime}
                {' – '}
                {court.closingTime}
              </p>
            </div>

            <div className="rating">
              <Star size={14} fill="currentColor" />
              {court.rating}
            </div>
          </div>

          {closed && court.maintenance && (
            <div className="maintenance-banner">
              <Wrench size={18} />

              <div>
                <b>{court.maintenance.reason}</b>

                <p>
                  {court.maintenance.description || 'Sân tạm ngưng nhận đặt.'}

                  {' Thời gian: '}

                  {formatDate(court.maintenance.startDate)}

                  {' – '}

                  {formatDate(court.maintenance.endDate)}
                </p>
              </div>
            </div>
          )}

          <div className="booking-options">
            <label className="booking-date-picker">
              <span>Chọn ngày chơi</span>

              <input
                type="date"
                min={dateValue()}
                max={dateValue(30)}
                value={selectedDate}
                onChange={(event) => changeDate(event.target.value)}
              />
            </label>

            <div className="duration-picker">
              <span>Thời lượng</span>

              <div>
                {[1, 2, 3].map((hour) => (
                  <button
                    type="button"
                    key={hour}
                    className={duration === hour ? 'chosen' : ''}
                    onClick={() => changeDuration(hour)}
                  >
                    {hour} giờ
                  </button>
                ))}
              </div>
            </div>
          </div>

          <section
            className={`weather-advisor ${weatherAdvice?.status || 'loading'}`}
            aria-live="polite"
          >
            <div className="weather-advisor-avatar">
              <CloudRain size={23} />
            </div>

            <div className="weather-advisor-content">
              <div className="weather-advisor-heading">
                <div>
                  <strong>Thời tiết tại sân</strong>
                  <span>Thông tin bổ sung trước khi đặt</span>
                </div>
              </div>

              {loadingWeather ? (
                <div className="weather-thinking">
                  <i />
                  <i />
                  <i />
                  Đang tải dự báo theo vị trí sân...
                </div>
              ) : weatherAdvice ? (
                <>
                  <b>{weatherAdvice.headline}</b>
                  <p>{weatherAdvice.message}</p>

                  {weatherAdvice.suggestions?.length > 0 && (
                    <div className="weather-suggestions">
                      {weatherAdvice.suggestions.map((suggestion) => (
                        <button
                          type="button"
                          key={suggestion.start_time}
                          onClick={() => pickSuggestedTime(suggestion.start_time)}
                        >
                          <span>
                            {suggestion.start_time}
                            {' – '}
                            {suggestion.end_time}
                          </span>

                          <small>
                            {suggestion.condition}
                            {' · '}
                            {suggestion.temperature}°C
                            {' · mưa '}
                            {suggestion.rain_probability}%
                            {suggestion.risky ? ' · cần cân nhắc' : ''}
                          </small>
                        </button>
                      ))}
                    </div>
                  )}

                  {weatherAdvice.fetched_at && weatherAdvice.source && (
                    <small className="weather-source">
                      Dữ liệu:{' '}
                      {weatherAdvice.source_url ? (
                        <a
                          href={weatherAdvice.source_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {weatherAdvice.source}
                        </a>
                      ) : (
                        weatherAdvice.source
                      )}
                      {weatherAdvice.location ? ` · ${weatherAdvice.location}` : ''}
                      {weatherAdvice.coordinates
                        ? ` · ${weatherAdvice.coordinates.latitude.toFixed(4)}, ${weatherAdvice.coordinates.longitude.toFixed(4)}`
                        : ''}
                    </small>
                  )}

                  {!weatherAdvice.fetched_at && weatherAdvice.location && (
                    <small className="weather-source">
                      Địa chỉ đang lưu: {weatherAdvice.location}
                      {weatherAdvice.coordinates
                        ? ` · ${weatherAdvice.coordinates.latitude.toFixed(4)}, ${weatherAdvice.coordinates.longitude.toFixed(4)}`
                        : ' · chưa có tọa độ'}
                    </small>
                  )}

                  {weatherAdvice.fetched_at && weatherAdvice.disclaimer && (
                    <small className="weather-disclaimer">
                      {weatherAdvice.disclaimer}
                    </small>
                  )}
                </>
              ) : null}
            </div>
          </section>

          <RateSummary court={court} />
          {isUser && customerId && !monthly && !closed && (
            <HistorySuggestions
              key={customerId}
              courtId={court.id}
              date={selectedDate}
              duration={duration}
              slots={slots}
              selected={selectedStart}
              onSelect={time => pickSuggestedTime(time, 'từ lịch sử đặt sân')}
            />
          )}
          <h3>Khung giờ ngày {displayDate(selectedDate)}</h3>

          {loadingSlots ? (
            <div className="booking-loading">Đang tải lịch trống...</div>
          ) : (
            <div className="times real-times">
              {slots.map((slot, index) => {
                const canChoose = canChooseSlot(index);

                const selected = isInsideSelection(index);

                return (
                  <button
                    type="button"
                    key={slot.start_time}
                    disabled={!canChoose}
                    className={
                      selected
                        ? 'chosen selected-range'
                        : !slot.available
                          ? 'booked-slot'
                          : ''
                    }
                    title={
                      slot.reason ||
                      (canChoose
                        ? 'Khung giờ còn trống'
                        : `Không đủ ${duration} giờ liên tiếp`)
                    }
                    onClick={() => setSelectedStart(slot.start_time)}
                  >
                    <Clock3 size={15} />

                    <span>
                      {slot.start_time}
                      {' – '}
                      {slot.end_time}

                      {slot.available && court.rate_bands?.length > 0 && (
                        <small>{Number(slot.price).toLocaleString('vi-VN')}đ</small>
                      )}
                      {!slot.available && <small>{slot.reason}</small>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {!loadingSlots && slots.length === 0 && (
            <div className="booking-empty-time">Không có khung giờ cho ngày này.</div>
          )}

          <div className="slot-note">
            <span className="slot-dot available" />
            Còn trống
            <span className="slot-dot selected" />
            Đang chọn
            <span className="slot-dot unavailable" />
            Đã đặt hoặc không khả dụng
          </div>

          <div className="payment-method-picker">
            <h3>Hình thức đặt sân</h3>
            <div className="payment-method-options">
              <button
                type="button"
                className={bookingType === 'single' ? 'chosen' : ''}
                onClick={() => setBookingType('single')}
              >
                Đặt lẻ
              </button>
              <button
                type="button"
                className={bookingType === 'monthly' ? 'chosen' : ''}
                onClick={() => setBookingType('monthly')}
              >
                Đặt cố định theo tháng
              </button>
            </div>
            {bookingType === 'monthly' && (
              <WeeklySchedule days={weekdays} setDays={setWeekdays} settings={settings}
                setSettings={setSettings} slots={slots} schedule={schedule} duration={duration} />
            )}
            <button
              type="button"
              className="booking-preview-button"
              disabled={
                previewing ||
                booking ||
                loadingSlots || (monthly ? invalidPlan : !selectedStart || !selectedEnd)
              }
              onClick={async () => {
                if (!isUser) {
                  openAuth();
                  return;
                }
                const version = previewVersion.current;
                setPreviewing(true);
                setPreview(null);
                try {
                  const result = await previewBooking(payload);
                  if (version === previewVersion.current) setPreview(result);
                } catch (error) {
                  showNotice(error.message);
                } finally {
                  setPreviewing(false);
                }
              }}
            >
              {previewing ? 'Đang kiểm tra các buổi…' : 'Xem lịch & tạm tính'}
            </button>
            {preview && (
              <div className="booking-preview-result">
                <div className="booking-preview-total" role="status">
                  <span>Tạm tính · {preview.session_count} buổi</span>
                  <strong>
                    {Number(preview.total_price).toLocaleString('vi-VN')}đ
                  </strong>
                </div>
                <small>Chưa gửi yêu cầu · Chưa giữ sân</small>
                <details>
                  <summary>Xem từng buổi</summary>
                  {preview.bookings.map((item) => (
                    <p key={item.booking_date}>
                      {displayDate(String(item.booking_date).slice(0, 10))} ·{' '}
                      {String(item.start_time).slice(0, 5)}–
                      {String(item.end_time).slice(0, 5)} ·{' '}
                      {Number(item.total_price).toLocaleString('vi-VN')}đ
                    </p>
                  ))}
                </details>
              </div>
            )}

            <h3>Phương thức thanh toán</h3>
            <div className="payment-method-options">
              <button
                type="button"
                className={paymentMethod === 'pay_at_court' ? 'chosen' : ''}
                onClick={() => setPaymentMethod('pay_at_court')}
              >
                <Banknote size={20} />

                <span>
                  <b>Thanh toán tại sân</b>
                  <small>Trả tiền khi đến chơi</small>
                </span>
              </button>

              <button
                type="button"
                className={paymentMethod === 'bank_transfer' ? 'chosen' : ''}
                onClick={() => setPaymentMethod('bank_transfer')}
              >
                <Landmark size={20} />

                <span>
                  <b>Chuyển khoản ACB</b>
                  <small>Nhận QR trong lịch sử sau khi admin duyệt</small>
                </span>
              </button>
            </div>

            <p>
              {paymentMethod === 'bank_transfer'
                ? 'Chờ admin duyệt mới giữ sân. Chưa chuyển khoản khi yêu cầu chưa được duyệt.'
                : 'Đặt chỗ chưa thanh toán: chờ admin duyệt mới giữ sân, trả tiền khi đến chơi.'}
            </p>
          </div>

          <div className="summary">
            <div>
              <span>Thời gian đã chọn</span>

              <b>
                {monthly ? (preview ? preview.session_count + ' buổi trong tháng' : 'Xem lịch để tính tổng tiền') : selectedStart && selectedEnd
                  ? `${displayDate(selectedDate)} · ${selectedStart} – ${selectedEnd}`
                  : 'Chưa chọn khung giờ'}
              </b>
            </div>

            <strong>{totalPrice == null ? '—' : Number(totalPrice).toLocaleString('vi-VN') + 'đ'}</strong>

            <button
              type="button"
              disabled={
                (monthly ? invalidPlan || !preview : closed || !selectedStart || !selectedEnd) || loadingSlots || previewing ||
                booking
              }
              onClick={confirmBooking}
            >
              {booking
                ? 'Đang tạo phiếu...'
                : closed && !monthly
                  ? 'Sân đang bảo trì'
                  : 'Gửi yêu cầu chờ duyệt'}

              {!booking && !closed && <ChevronRight size={16} />}
            </button>
          </div>
        </section>
      </div>

      {bankInfo && (
        <div className="overlay" onClick={() => setBankInfo(null)}>
          <section
            className="bank-transfer-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="close" onClick={() => setBankInfo(null)}>
              <X size={18} />
            </button>

            <p className="eyebrow green">CHUYỂN KHOẢN NGÂN HÀNG</p>

            <h2>Đang giữ chỗ, chưa xác nhận đặt sân</h2>

            <p className="bank-transfer-hint">
              Khung giờ chỉ đang được giữ tạm thời. Chuyển đúng số tiền và nội dung để
              admin kiểm tra.
            </p>

            <img
              className="bank-qr-image"
              src={bankInfo.qr_url}
              alt="Mã QR chuyển khoản ACB"
            />

            <div className="bank-transfer-details">
              <div>
                <span>Ngân hàng</span>
                <b>{bankInfo.bank_name}</b>
              </div>

              <div>
                <span>Số tài khoản</span>
                <b>{bankInfo.account_number}</b>
                <button
                  type="button"
                  onClick={() =>
                    copyText(bankInfo.account_number, 'Đã sao chép số tài khoản.')
                  }
                >
                  <Copy size={15} />
                </button>
              </div>

              <div>
                <span>Chủ tài khoản</span>
                <b>{bankInfo.account_name}</b>
              </div>

              <div>
                <span>Số tiền</span>
                <b>{Number(bankInfo.amount).toLocaleString('vi-VN')}đ</b>
              </div>

              <div>
                <span>Nội dung chuyển khoản</span>
                <b>{bankInfo.transfer_content}</b>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      bankInfo.transfer_content,
                      'Đã sao chép nội dung chuyển khoản.',
                    )
                  }
                >
                  <Copy size={15} />
                </button>
              </div>
            </div>

            <div className="bank-transfer-warning">
              Mã giữ chỗ có hiệu lực 15 phút. Sau khi chuyển tiền, hãy bấm nút bên dưới
              để admin biết và kiểm tra giao dịch.
            </div>

            <button
              type="button"
              className="bank-transfer-done"
              disabled={submittingTransfer}
              onClick={confirmTransferSubmitted}
            >
              {submittingTransfer ? 'Đang gửi thông báo...' : 'Tôi đã chuyển khoản'}
            </button>
          </section>
        </div>
      )}
    </main>
  );
}

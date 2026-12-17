import { useEffect, useRef, useState } from 'react';
import { getAdminBookings } from '../../services/bookingAdminApi';

export function needsBankCheck(item) {
  return (
    item.payment_method === 'bank_transfer' &&
    item.payment_status === 'pending' &&
    ['confirmed', 'in_use', 'completed'].includes(item.status)
  );
}

export function useAdminBookings(showNotice) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const previousReports = useRef(null);
  const latestRequest = useRef(0);

  useEffect(() => {
    loadBookings();

    // Tải lại để admin thấy yêu cầu đặt sân mới.
    const timer = setInterval(() => {
      loadBookings();
    }, 15000);

    return () => {
      clearInterval(timer);
      latestRequest.current++;
    };
  }, []);

  async function loadBookings() {
    const request = ++latestRequest.current;
    try {
      setLoading(true);

      const data = await getAdminBookings();

      if (request !== latestRequest.current) return;
      const reports = data.filter(needsBankCheck);
      const fresh = reports.filter(
        (item) => previousReports.current && !previousReports.current.has(item.id),
      );
      previousReports.current = new Set(reports.map((item) => item.id));
      setBookings(data);
      if (fresh.length) {
        const item = fresh[0];
        showNotice(
          `Khách ${item.user?.name || 'chưa rõ tên'} báo chuyển khoản · ${item.court?.name || 'Sân #' + item.court_id} · Phiếu #${item.id}${fresh.length > 1 ? ' (và ' + (fresh.length - 1) + ' phiếu khác)' : ''}`,
        );
      }
    } catch (error) {
      if (request === latestRequest.current) showNotice(error.message);
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }

  return { bookings, loading, loadBookings };
}

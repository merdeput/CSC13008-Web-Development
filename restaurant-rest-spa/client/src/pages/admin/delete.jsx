import React from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, dateTime, money, useLoad } from '../../api.js';
import { STATUS_LABEL } from '../../constants.js';
import { ErrorState, Loading } from '../../components/ui.jsx';
import { pathFor, RESOURCES } from './resources.js';

function AdminDeletePage({ resource }) {
  const config = RESOURCES[resource];
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const listingPath = `/admin/${resource}`;
  const requestedReturnTo = location.state?.from;
  const returnTo = typeof requestedReturnTo === 'string' && (requestedReturnTo === listingPath || requestedReturnTo.startsWith(`${listingPath}?`)) ? requestedReturnTo : listingPath;
  const successParams = new URLSearchParams(returnTo.split('?')[1] || '');
  successParams.delete('page');
  const successQuery = successParams.toString();
  const successReturnTo = `${listingPath}${successQuery ? `?${successQuery}` : ''}`;
  const state = useLoad(id ? `${pathFor(resource)}/${id}` : null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState(false);
  const requestLocked = React.useRef(false);
  const dialogRef = React.useRef(null);
  const closeRef = React.useRef(null);

  React.useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  function close() {
    if (!busy && !success) navigate(returnTo, { replace: true });
  }

  function handleDialogKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
    if (event.key !== 'Tab') return;
    const buttons = [...dialogRef.current.querySelectorAll('button:not(:disabled)')];
    if (!buttons.length) return;
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  React.useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(() => {
      navigate(successReturnTo, { replace: true, state: { notice: `Đã xóa ${config.label.toLowerCase()} “${state.data?.name || state.data?.referenceCode || ''}”.`, deletedId: id } });
    }, 850);
    return () => window.clearTimeout(timer);
  }, [config.label, navigate, state.data, success, successReturnTo]);

  async function confirmDelete() {
    if (requestLocked.current || !state.data) return;
    requestLocked.current = true;
    setBusy(true);
    setError('');
    try {
      await api(`${pathFor(resource)}/${id}`, { method: 'DELETE' });
      setSuccess(true);
    } catch (requestError) {
      requestLocked.current = false;
      setBusy(false);
      setError(requestError.message);
    }
  }

  const item = state.data;
  const details = item ? adminDeleteDetails(resource, item) : [];
  return createPortal(<div className="admin-delete-overlay" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <section className="admin-panel admin-delete-panel" role="dialog" aria-modal="true" aria-labelledby="admin-delete-title" ref={dialogRef} onKeyDown={handleDialogKeyDown}>
      <button className="admin-delete-close" type="button" aria-label="Đóng cửa sổ xác nhận" disabled={busy || success} onClick={close} ref={closeRef}>×</button>
      {state.loading ? <><h2 id="admin-delete-title">Xóa {config.label.toLowerCase()}</h2><Loading label={`Đang tải thông tin ${config.label.toLowerCase()}…`} /></> : state.error ? <><h2 id="admin-delete-title">Không thể xác minh mục cần xóa</h2><ErrorState message={state.error} onRetry={state.reload} /></> : item ? <>
        <div className="admin-delete-warning"><span className="admin-delete-icon" aria-hidden="true">!</span><div><p className="eyebrow">THAO TÁC KHÔNG THỂ HOÀN TÁC</p><h2 id="admin-delete-title">Bạn có chắc muốn xóa mục này?</h2><p>{adminDeleteConsequence(resource)}</p></div></div>
        <div className="admin-delete-record"><h3>{item.name || item.referenceCode}</h3>{resource === 'dishes' && item.description && <p className="admin-delete-description">{item.description}</p>}<dl className="admin-delete-details">{details.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl></div>
        {error && <div className="form-error-summary admin-delete-error" role="alert"><strong>Không thể xóa mục này.</strong><p>{error}</p></div>}
        {success && <p className="admin-delete-success" role="status">Đã xóa thành công. Đang chuyển về danh sách…</p>}
      </> : <h2 id="admin-delete-title">Không tìm thấy mục cần xóa.</h2>}
      <div className="admin-delete-actions"><button className="admin-secondary-button" type="button" disabled={busy || success} onClick={close}>Hủy</button>{item && !state.error && <button className="admin-danger-button" type="button" disabled={busy || success} onClick={confirmDelete}>{busy ? 'Đang xóa…' : success ? 'Đã xóa' : 'Xác nhận xóa'}</button>}</div>
    </section>
  </div>, document.body);
}

function adminDeleteDetails(resource, item) {
  if (resource === 'dishes') return [
    { label: 'Danh mục', value: item.category?.name },
    { label: 'Giá bán', value: money(item.price) },
    { label: 'Đầu bếp', value: item.chef?.name || 'Chưa gán' },
    { label: 'Nguyên liệu', value: item.ingredients?.length ? item.ingredients.map(({ ingredient }) => ingredient?.name).filter(Boolean).join(', ') : 'Chưa có nguyên liệu' },
    { label: 'Trạng thái', value: item.isPublished ? 'Đã công khai' : 'Bản nháp' }
  ];
  if (resource === 'chefs') return [
    { label: 'Chức danh', value: item.title },
    { label: 'Sở trường', value: item.specialty },
    { label: 'Món phụ trách', value: item.dishes?.length ? item.dishes.map((dish) => dish.name).join(', ') : 'Chưa gán món' },
    { label: 'Hồ sơ', value: item.isPublished ? 'Công khai' : 'Bản nháp' }
  ];
  if (resource === 'ingredients') return [
    { label: 'Đang dùng trong món', value: item.dishes?.length ? item.dishes.map(({ dish }) => dish?.name).filter(Boolean).join(', ') : 'Chưa được sử dụng' }
  ];
  return [
    { label: 'Mã yêu cầu', value: item.referenceCode },
    { label: 'Khách', value: item.customerName },
    { label: 'Điện thoại', value: item.phone },
    { label: 'Email', value: item.email },
    { label: 'Thời gian', value: dateTime(item.startsAt) },
    { label: 'Số khách', value: item.guestCount },
    { label: 'Trạng thái', value: STATUS_LABEL[item.status] || item.status },
    ...(item.customerNote ? [{ label: 'Lời nhắn', value: item.customerNote }] : [])
  ];
}

function adminDeleteConsequence(resource) {
  if (resource === 'dishes') return 'Món ăn sẽ bị xóa khỏi hệ thống và website; các liên kết nguyên liệu của món cũng sẽ được gỡ.';
  if (resource === 'chefs') return 'Hồ sơ đầu bếp sẽ bị xóa. Các món đang gán vẫn được giữ lại nhưng sẽ không còn đầu bếp phụ trách.';
  if (resource === 'ingredients') return 'Nguyên liệu sẽ bị xóa khỏi danh sách. Nếu nguyên liệu vẫn được dùng trong món, máy chủ sẽ từ chối thao tác.';
  return 'Yêu cầu đặt bàn cùng thông tin liên hệ và ghi chú sẽ bị xóa khỏi hệ thống.';
}

export { AdminDeletePage };

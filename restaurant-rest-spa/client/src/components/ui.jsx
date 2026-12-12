import { STATUS_LABEL } from '../constants.js';

function Loading({ label = 'Đang tải dữ liệu…' }) { return <p className="api-state" role="status"><span className="api-spinner" aria-hidden="true" />{label}</p>; }
function ErrorState({ message, onRetry }) { return <div className="api-error" role="alert"><p>{message}</p>{onRetry && <button className="admin-secondary-button" type="button" onClick={onRetry}>Thử lại</button>}</div>; }
function EmptyState({ children = 'Chưa có nội dung để hiển thị.' }) { return <p className="empty-state">{children}</p>; }
function ReservationStatusBadge({ status }) {
  const knownStatus = typeof status === 'string' && Object.hasOwn(STATUS_LABEL, status);
  return <span className={`status-badge ${knownStatus ? `status-${status.toLowerCase()}` : 'status-cancelled'}`}>{knownStatus ? STATUS_LABEL[status] : 'Chưa cập nhật'}</span>;
}

export { Loading, ErrorState, EmptyState, ReservationStatusBadge };

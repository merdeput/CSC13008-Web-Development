import React from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { dateTime, money, useLoad } from '../../api.js';
import { FALLBACK, STATUS_LABEL } from '../../constants.js';
import { ErrorState, Loading, ReservationStatusBadge } from '../../components/ui.jsx';
import { RESOURCES } from './resources.js';
import { useAuth } from '../../auth/context.jsx';
import { CategoryManager } from './form.jsx';

const ADMIN_LIST_SORTS = {
  dishes: { by: 'updatedAt', direction: 'desc' },
  chefs: { by: 'sortOrder', direction: 'asc' },
  ingredients: { by: 'name', direction: 'asc' },
  reservations: { by: 'startsAt', direction: 'desc' }
};

function SortHeader({ label, field, sortBy, sortDirection, onSort }) {
  const active = sortBy === field;
  return <th scope="col" aria-sort={active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <button className="admin-sort-button" type="button" onClick={() => onSort(field)}>
      {label}<span aria-hidden="true">{active ? (sortDirection === 'asc' ? '↑' : '↓') : '↕'}</span>
    </button>
  </th>;
}

function readAdminDishFilters(params) {
  const categoryIds = [...params.getAll('categoryIds'), ...params.getAll('categoryId')]
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter(Boolean);
  return {
    categoryIds: [...new Set(categoryIds)],
    isPublished: params.get('isPublished') || '',
    isAvailable: params.get('isAvailable') || '',
    isFeatured: params.get('isFeatured') || '',
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || ''
  };
}

function AdminDishFilterDialog({ categories, initialFilters, onClose, onApply }) {
  const [draft, setDraft] = React.useState(() => ({ ...initialFilters, categoryIds: [...initialFilters.categoryIds] }));
  const dialogRef = React.useRef(null);
  const closeButtonRef = React.useRef(null);
  const rangeInvalid = draft.minPrice !== '' && draft.maxPrice !== '' && Number(draft.minPrice) > Number(draft.maxPrice);
  const enteredPrice = Math.max(Number(draft.minPrice) || 0, Number(draft.maxPrice) || 0);
  const sliderMax = Math.max(500000, Math.ceil((enteredPrice + 1000) / 50000) * 50000);
  const sliderMinValue = Math.min(Number(draft.minPrice) || 0, sliderMax);
  const sliderMaxValue = Math.max(sliderMinValue, Math.min(draft.maxPrice === '' ? sliderMax : Number(draft.maxPrice), sliderMax));
  const sliderRangeStyle = {
    '--price-range-start': `${(sliderMinValue / sliderMax) * 100}%`,
    '--price-range-end': `${(sliderMaxValue / sliderMax) * 100}%`
  };

  React.useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function toggleCategory(categoryId) {
    setDraft((current) => ({
      ...current,
      categoryIds: current.categoryIds.includes(categoryId)
        ? current.categoryIds.filter((id) => id !== categoryId)
        : [...current.categoryIds, categoryId]
    }));
  }

  function updatePriceSlider(field, value) {
    const price = Number(value);
    if (field === 'minPrice') {
      const upperBound = draft.maxPrice === '' ? sliderMax : Number(draft.maxPrice);
      update(field, String(Math.min(price, upperBound)));
      return;
    }
    const lowerBound = draft.minPrice === '' ? 0 : Number(draft.minPrice);
    update(field, String(Math.max(price, lowerBound)));
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const focusable = [...dialogRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')];
    if (!focusable.length) return;
    if (event.shiftKey && document.activeElement === focusable[0]) {
      event.preventDefault();
      focusable.at(-1).focus();
    } else if (!event.shiftKey && document.activeElement === focusable.at(-1)) {
      event.preventDefault();
      focusable[0].focus();
    }
  }

  return createPortal(<div className="admin-filter-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="admin-panel admin-dish-filter-dialog" role="dialog" aria-modal="true" aria-labelledby="dish-filter-title" aria-describedby="dish-filter-description" ref={dialogRef} onKeyDown={handleKeyDown}>
      <header className="admin-dish-filter-dialog__heading">
        <div><p className="eyebrow">DANH SÁCH MÓN</p><h2 id="dish-filter-title">Lọc món ăn</h2><p id="dish-filter-description">Kết hợp nhiều điều kiện để thu hẹp danh sách.</p></div>
        <button className="admin-delete-close" type="button" aria-label="Đóng bộ lọc" onClick={onClose} ref={closeButtonRef}>×</button>
      </header>
      <div className="admin-dish-filter-dialog__body">
        <fieldset className="admin-dish-filter-group admin-dish-filter-group--categories">
          <legend>Danh mục</legend>
          {categories.length ? <div className="admin-dish-filter-categories">{categories.map((category) => <label className="admin-dish-filter-category" key={category.id}>
            <input type="checkbox" checked={draft.categoryIds.includes(category.id)} onChange={() => toggleCategory(category.id)} />
            <span>{category.name}</span>
          </label>)}</div> : <p className="admin-dish-filter-empty">Chưa có danh mục.</p>}
        </fieldset>
        <div className="admin-dish-filter-selects">
          <label className="admin-dish-filter-field" htmlFor="dish-filter-published"><span>Hiển thị</span><select id="dish-filter-published" value={draft.isPublished} onChange={(event) => update('isPublished', event.target.value)}><option value="">Tất cả</option><option value="true">Công khai</option><option value="false">Bản nháp</option></select></label>
          <label className="admin-dish-filter-field" htmlFor="dish-filter-available"><span>Phục vụ</span><select id="dish-filter-available" value={draft.isAvailable} onChange={(event) => update('isAvailable', event.target.value)}><option value="">Tất cả</option><option value="true">Đang phục vụ</option><option value="false">Tạm hết</option></select></label>
          <label className="admin-dish-filter-field" htmlFor="dish-filter-featured"><span>Nổi bật</span><select id="dish-filter-featured" value={draft.isFeatured} onChange={(event) => update('isFeatured', event.target.value)}><option value="">Tất cả</option><option value="true">Món nổi bật</option><option value="false">Không nổi bật</option></select></label>
        </div>
        <fieldset className="admin-dish-filter-group">
          <legend>Khoảng giá (₫)</legend>
          <div className="admin-dish-price-slider" style={sliderRangeStyle}>
            <div className="admin-dish-price-slider__track">
              <input type="range" min="0" max={sliderMax} step="1000" value={sliderMinValue} aria-label="Giá tối thiểu" aria-valuetext={draft.minPrice === '' ? 'Không giới hạn dưới' : money(draft.minPrice)} onChange={(event) => updatePriceSlider('minPrice', event.target.value)} />
              <input type="range" min="0" max={sliderMax} step="1000" value={sliderMaxValue} aria-label="Giá tối đa" aria-valuetext={draft.maxPrice === '' ? 'Không giới hạn trên' : money(draft.maxPrice)} onChange={(event) => updatePriceSlider('maxPrice', event.target.value)} />
            </div>
            <div className="admin-dish-price-slider__labels"><span>0 ₫</span><span>{money(sliderMax)}</span></div>
          </div>
          <div className="admin-dish-filter-prices">
            <label className="admin-dish-filter-field" htmlFor="dish-filter-min-price"><span>Từ</span><input id="dish-filter-min-price" type="number" min="0" max="999999999999" step="1" inputMode="numeric" value={draft.minPrice} onChange={(event) => update('minPrice', event.target.value)} placeholder="Không giới hạn" /></label>
            <label className="admin-dish-filter-field" htmlFor="dish-filter-max-price"><span>Đến</span><input id="dish-filter-max-price" type="number" min="0" max="999999999999" step="1" inputMode="numeric" value={draft.maxPrice} onChange={(event) => update('maxPrice', event.target.value)} placeholder="Không giới hạn" /></label>
          </div>
          {rangeInvalid && <p className="admin-dish-filter-error" role="alert">Giá tối đa phải bằng hoặc lớn hơn giá tối thiểu.</p>}
        </fieldset>
      </div>
      <footer className="admin-dish-filter-dialog__actions">
        <button className="admin-secondary-button" type="button" onClick={() => setDraft({ categoryIds: [], isPublished: '', isAvailable: '', isFeatured: '', minPrice: '', maxPrice: '' })}>Đặt lại</button>
        <div><button className="admin-secondary-button" type="button" onClick={onClose}>Hủy</button><button className="admin-primary-button" type="button" disabled={rangeInvalid} onClick={() => onApply({ ...draft, minPrice: draft.minPrice.trim(), maxPrice: draft.maxPrice.trim() })}>Áp dụng bộ lọc</button></div>
      </footer>
    </section>
  </div>, document.body);
}

function AdminDashboard() {
  const state = useLoad('/api/admin/dashboard');
  if (state.loading) return <Loading />;
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  const counts = state.data.counts;
  return <><section className="admin-page-heading"><div><p className="eyebrow">BẾP HỘI / TỔNG QUAN</p><h1>Chào mừng đến với căn bếp.</h1><p>Quản lý nội dung và các yêu cầu đặt bàn của nhà hàng.</p></div></section>
    <section className="admin-stats-grid" aria-label="Số liệu nhà hàng">{[['Món ăn', counts.dishCount, 'dishes', 'Xem danh sách món'], ['Đầu bếp', counts.chefCount, 'chefs', 'Xem hồ sơ bếp'], ['Nguyên liệu', counts.ingredientCount || 0, 'ingredients', 'Quản lý nguyên liệu'], ['Yêu cầu đặt bàn', counts.reservationCount, 'reservations', 'Xem tất cả yêu cầu']].map(([label, count, route, action]) => <Link className="admin-stat-card" to={`/admin/${route}`} key={route}><span>{label}</span><strong>{count}</strong><small>{action} <span aria-hidden="true">↗</span></small></Link>)}</section>
    <section className="admin-panel"><div className="admin-panel-heading"><div><p className="eyebrow">SẮP TỚI</p><h2>Yêu cầu cần theo dõi</h2></div><Link className="admin-text-link" to="/admin/reservations">Mở danh sách <span aria-hidden="true">↗</span></Link></div>{state.data.upcoming?.length ? <div className="admin-table-wrap" role="region" aria-label="Bảng yêu cầu đặt bàn sắp tới" tabIndex="0"><table className="admin-table"><thead><tr><th>Mã yêu cầu</th><th>Khách</th><th>Thời gian</th><th>Số khách</th><th>Trạng thái</th><th /></tr></thead><tbody>{state.data.upcoming.map((item) => <tr key={item.id}><td><Link className="table-primary-link" to={`/admin/reservations/${item.id}/edit`}>{item.referenceCode}</Link></td><td>{item.customerName}</td><td>{dateTime(item.startsAt)}</td><td>{item.guestCount}</td><td><ReservationStatusBadge status={item.status} /></td><td><Link className="table-action" to={`/admin/reservations/${item.id}/edit`}>Chi tiết</Link></td></tr>)}</tbody></table></div> : <p className="admin-empty">Chưa có yêu cầu sắp tới.</p>}</section>
  </>;
}

function AdminList({ resource }) {
  const { user } = useAuth();
  const canCreate = user?.role === 'admin' || user?.role === 'editor';
  const config = RESOURCES[resource];
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [notice, setNotice] = React.useState(location.state?.notice || '');
  const [dishFiltersOpen, setDishFiltersOpen] = React.useState(false);
  const dishFilterButtonRef = React.useRef(null);
  const query = params.toString();
  const path = `/api/admin/${config.endpoint}${query ? `?${query}` : ''}`;
  const state = useLoad(path);
  const categoryState = useLoad(resource === 'dishes' ? '/api/admin/categories' : null);
  const [dishCategories, setDishCategories] = React.useState([]);
  React.useEffect(() => {
    if (categoryState.data) setDishCategories(categoryState.data);
  }, [categoryState.data]);
  React.useEffect(() => {
    if (resource !== 'dishes' || params.get('sortBy') !== 'featured') return;
    const next = new URLSearchParams(params);
    next.delete('sortBy');
    next.delete('sortDirection');
    next.delete('page');
    setParams(next, { replace: true });
  }, [params, resource, setParams]);
  React.useEffect(() => {
    if (!location.state?.notice) return;
    setNotice(location.state.notice);
    if (location.state.deletedId) {
      state.mutate((data) => {
        if (!data?.items?.some((item) => item.id === location.state.deletedId)) return data;
        const total = Math.max(0, (data.total ?? data.items.length) - 1);
        return {
          ...data,
          items: data.items.filter((item) => item.id !== location.state.deletedId),
          total,
          pageCount: Math.max(1, Math.ceil(total / (data.pageSize || 10)))
        };
      });
    }
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location.key, location.pathname, location.search, location.state, navigate, state.mutate]);
  function filter(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams(params);
    for (const key of ['q', 'status', 'from', 'to']) {
      next.delete(key);
      if (form.get(key)) next.set(key, String(form.get(key)));
    }
    next.delete('page');
    setParams(next);
  }
  function closeDishFilters() {
    setDishFiltersOpen(false);
    window.requestAnimationFrame(() => dishFilterButtonRef.current?.focus());
  }
  function sortByField(field) {
    const defaults = ADMIN_LIST_SORTS[resource];
    const currentSortBy = params.get('sortBy') || state.data?.sortBy || defaults.by;
    const currentSortDirection = params.get('sortDirection') || state.data?.sortDirection || defaults.direction;
    const direction = currentSortBy === field && currentSortDirection === 'asc' ? 'desc' : 'asc';
    const next = new URLSearchParams(params);
    next.set('sortBy', field);
    next.set('sortDirection', direction);
    next.delete('page');
    setParams(next);
  }
  function chooseSortField(field) {
    const next = new URLSearchParams(params);
    if (field !== currentSortBy) next.set('sortDirection', 'asc');
    next.set('sortBy', field);
    next.delete('page');
    setParams(next);
  }
  function toggleSortDirection() {
    const next = new URLSearchParams(params);
    next.set('sortDirection', currentSortDirection === 'asc' ? 'desc' : 'asc');
    next.delete('page');
    setParams(next);
  }
  const result = state.data;
  const rows = result?.items || [];
  const defaults = ADMIN_LIST_SORTS[resource];
  const currentSortBy = params.get('sortBy') || result?.sortBy || defaults.by;
  const currentSortDirection = params.get('sortDirection') || result?.sortDirection || defaults.direction;
  const sortHeader = (label, field) => <SortHeader key={field} label={label} field={field} sortBy={currentSortBy} sortDirection={currentSortDirection} onSort={sortByField} />;
  const filterError = (field) => state.errorCode === 'VALIDATION_FAILED' ? state.fields[field] : '';
  if (resource === 'dishes') {
    const activeDishFilters = readAdminDishFilters(params);
    const selectedCategories = activeDishFilters.categoryIds.map((id) => dishCategories.find((category) => category.id === id)).filter(Boolean);
    const activeFilterCount = [
      activeDishFilters.categoryIds.length > 0,
      activeDishFilters.isPublished !== '',
      activeDishFilters.isAvailable !== '',
      activeDishFilters.isFeatured !== '',
      activeDishFilters.minPrice !== '' || activeDishFilters.maxPrice !== ''
    ].filter(Boolean).length;
    const filterChips = [
      ...activeDishFilters.categoryIds.map((id) => ({ field: 'categoryIds', value: id, label: dishCategories.find((category) => category.id === id)?.name || 'Danh mục' })),
      ...(activeDishFilters.isPublished !== '' ? [{ field: 'isPublished', label: activeDishFilters.isPublished === 'true' ? 'Công khai' : 'Bản nháp' }] : []),
      ...(activeDishFilters.isAvailable !== '' ? [{ field: 'isAvailable', label: activeDishFilters.isAvailable === 'true' ? 'Đang phục vụ' : 'Tạm hết' }] : []),
      ...(activeDishFilters.isFeatured !== '' ? [{ field: 'isFeatured', label: activeDishFilters.isFeatured === 'true' ? 'Món nổi bật' : 'Không nổi bật' }] : []),
      ...((activeDishFilters.minPrice !== '' || activeDishFilters.maxPrice !== '') ? [{
        field: 'priceRange',
        label: activeDishFilters.minPrice !== '' && activeDishFilters.maxPrice !== ''
          ? `Giá: ${money(activeDishFilters.minPrice)} – ${money(activeDishFilters.maxPrice)}`
          : activeDishFilters.minPrice !== '' ? `Giá từ ${money(activeDishFilters.minPrice)}` : `Giá đến ${money(activeDishFilters.maxPrice)}`
      }] : [])
    ];
    function applyDishFilters(filters) {
      const next = new URLSearchParams(params);
      for (const key of ['categoryId', 'categoryIds', 'isPublished', 'isAvailable', 'isFeatured', 'minPrice', 'maxPrice']) next.delete(key);
      if (filters.categoryIds.length) next.set('categoryIds', filters.categoryIds.join(','));
      for (const key of ['isPublished', 'isAvailable', 'isFeatured', 'minPrice', 'maxPrice']) {
        if (filters[key] !== '') next.set(key, filters[key]);
      }
      next.delete('page');
      setParams(next);
      closeDishFilters();
    }
    function removeDishFilter(field, value) {
      const next = new URLSearchParams(params);
      if (field === 'categoryIds') {
        const remaining = activeDishFilters.categoryIds.filter((id) => id !== value);
        next.delete('categoryId');
        next.delete('categoryIds');
        if (remaining.length) next.set('categoryIds', remaining.join(','));
      } else if (field === 'priceRange') {
        next.delete('minPrice');
        next.delete('maxPrice');
      } else {
        next.delete(field);
      }
      next.delete('page');
      setParams(next);
    }
    function clearDishFilters() {
      applyDishFilters({ categoryIds: [], isPublished: '', isAvailable: '', isFeatured: '', minPrice: '', maxPrice: '' });
    }
    const addCategory = (category) => {
      setDishCategories((current) => [...current.filter((item) => item.id !== category.id), category]);
    };
    const updateCategory = (category) => setDishCategories((current) => current.map((item) => item.id === category.id ? category : item));
    const removeCategory = (categoryId) => {
      setDishCategories((current) => current.filter((item) => item.id !== categoryId));
      if (activeDishFilters.categoryIds.includes(categoryId)) {
        applyDishFilters({ ...activeDishFilters, categoryIds: activeDishFilters.categoryIds.filter((id) => id !== categoryId) });
      }
    };
    const categoryHeading = selectedCategories.length === 1 ? selectedCategories[0].name : selectedCategories.length ? `${selectedCategories.length} danh mục đã chọn` : 'Tất cả món ăn';
    return <><section className="admin-page-heading"><div><p className="eyebrow">NỘI DUNG / QUẢN TRỊ</p><h1>Món ăn</h1><p>{result?.total ?? 0} món trong danh mục quản trị.</p></div>{canCreate && <Link className="admin-primary-button" to="/admin/dishes/new">+ Thêm món ăn</Link>}</section>
      <section className="admin-panel admin-panel--dishes">
        {categoryState.loading ? <Loading label="Đang tải danh mục món…" /> : categoryState.error ? <ErrorState message={categoryState.error} onRetry={categoryState.reload} /> : <div className="admin-dish-browser">
          <aside className="admin-dish-sidebar" aria-label="Quản lý danh mục và bộ lọc món ăn">
          <CategoryManager categories={dishCategories} onCreated={addCategory} onUpdated={updateCategory} onDeleted={removeCategory} selectable={false} title="Quản lý danh mục" createdMessage="vào danh sách danh mục." />
          <div className="admin-dish-sidebar-controls">
            <div className="admin-dish-sortbar" aria-label="Lọc và sắp xếp danh sách món ăn">
              <button className="admin-dish-filter-trigger" type="button" aria-haspopup="dialog" aria-expanded={dishFiltersOpen} aria-label={activeFilterCount ? `Bộ lọc món ăn, ${activeFilterCount} nhóm đang áp dụng` : 'Bộ lọc món ăn'} onClick={() => setDishFiltersOpen(true)} ref={dishFilterButtonRef}><span aria-hidden="true">☷</span> Bộ lọc{activeFilterCount > 0 && <span className="admin-dish-filter-count">{activeFilterCount}</span>}</button>
              <span>Sắp xếp món ăn</span>
              <label className="admin-dish-sort"><span className="visually-hidden">Tiêu chí sắp xếp</span><select value={currentSortBy} onChange={(event) => chooseSortField(event.target.value)} aria-label="Sắp xếp món ăn theo"><option value="updatedAt">Cập nhật gần đây</option><option value="name">Tên món</option><option value="category">Danh mục</option><option value="price">Giá bán</option><option value="visibility">Hiển thị</option><option value="availability">Phục vụ</option></select></label>
              <button className="admin-dish-sort-direction" type="button" onClick={toggleSortDirection} aria-label={`Đổi thứ tự sắp xếp ${currentSortDirection === 'asc' ? 'giảm dần' : 'tăng dần'}`}>{currentSortDirection === 'asc' ? '↑ Tăng dần' : '↓ Giảm dần'}</button>
            </div>
            {filterChips.length > 0 && <div className="admin-dish-active-filters" aria-label="Bộ lọc đang áp dụng"><span>Đang lọc:</span>{filterChips.map((chip) => <button className="admin-dish-filter-chip" type="button" key={`${chip.field}-${chip.value || chip.label}`} onClick={() => removeDishFilter(chip.field, chip.value)} aria-label={`Bỏ bộ lọc ${chip.label}`}>{chip.label}<span aria-hidden="true">×</span></button>)}<button className="admin-dish-filter-clear" type="button" onClick={clearDishFilters}>Xóa tất cả</button></div>}
          </div>
          </aside>
          <section className="admin-dish-results" aria-labelledby="admin-dish-results-title">
            <header className="admin-dish-results__heading"><div><p className="eyebrow">DANH SÁCH MÓN</p><h2 id="admin-dish-results-title">{categoryHeading}</h2><p>{result?.total ?? 0} món{selectedCategories.length ? ` thuộc ${selectedCategories.length} danh mục đã chọn` : ''}</p></div><span className="admin-count">{result?.total ?? 0} mục</span></header>
            <form className="admin-search admin-dish-search" onSubmit={filter} role="search" aria-label="Tìm món ăn"><div className="admin-search-field"><label htmlFor="adminSearch">Tìm món ăn</label><input id="adminSearch" type="search" name="q" defaultValue={params.get('q') || ''} placeholder="Tên món, nguyên liệu, đầu bếp…" /></div><button className="admin-primary-button" type="submit" disabled={state.loading}>Tìm kiếm</button></form>
            {notice && <div className="admin-notice" role="status"><span>{notice}</span><button className="admin-notice-dismiss" type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}>×</button></div>}
            {state.loading ? <Loading /> : state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : rows.length ? <AdminDishCards rows={rows} categories={dishCategories} location={location} params={params} setParams={setParams} result={result} /> : <p className="admin-empty">{params.get('q') ? 'Không tìm thấy món ăn phù hợp.' : 'Danh mục này chưa có món ăn.'}</p>}
          </section>
          {dishFiltersOpen && <AdminDishFilterDialog categories={dishCategories} initialFilters={activeDishFilters} onClose={closeDishFilters} onApply={applyDishFilters} />}
        </div>}
      </section>
    </>;
  }
  if (resource === 'chefs') {
    return <><section className="admin-page-heading"><div><p className="eyebrow">NỘI DUNG / QUẢN TRỊ</p><h1>Đầu bếp</h1><p>{result?.total ?? 0} hồ sơ trong danh mục quản trị.</p></div>{canCreate && <Link className="admin-primary-button" to="/admin/chefs/new">+ Thêm đầu bếp</Link>}</section>
      <section className="admin-panel admin-panel--chefs">
        <header className="admin-panel-heading"><div><p className="eyebrow">DANH SÁCH</p><h2>Người giữ bếp</h2></div><span className="admin-count">{result?.total ?? 0} mục</span></header>
        <form className="admin-search" onSubmit={filter} role="search" aria-label="Tìm đầu bếp"><div className="admin-search-field"><label htmlFor="adminSearch">Tìm đầu bếp</label><input id="adminSearch" type="search" name="q" defaultValue={params.get('q') || ''} placeholder="Tên, chức danh, sở trường…" /></div><button className="admin-primary-button" type="submit" disabled={state.loading}>Tìm kiếm</button></form>
        {notice && <div className="admin-notice" role="status"><span>{notice}</span><button className="admin-notice-dismiss" type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}>×</button></div>}
        {state.loading ? <Loading /> : state.error && state.errorCode !== 'VALIDATION_FAILED' ? <ErrorState message={state.error} onRetry={state.reload} /> : state.error ? <p className="api-error" role="alert">{state.error}</p> : rows.length ? <AdminChefCards rows={rows} result={result} location={location} params={params} setParams={setParams} sortBy={currentSortBy} sortDirection={currentSortDirection} onSortBy={chooseSortField} onToggleSort={toggleSortDirection} /> : <p className="admin-empty">{params.get('q') ? 'Không tìm thấy đầu bếp phù hợp.' : 'Chưa có hồ sơ đầu bếp nào.'}</p>}
      </section>
    </>;
  }
  return <><section className="admin-page-heading"><div><p className="eyebrow">NỘI DUNG / {resource === 'reservations' ? 'DỊCH VỤ' : 'QUẢN TRỊ'}</p><h1>{config.label === 'Đặt bàn' ? 'Yêu cầu đặt bàn' : config.label}</h1><p>{resource === 'reservations' ? 'Khách gửi yêu cầu trước; nhà hàng cần liên hệ để xác nhận.' : `${result?.total ?? 0} mục trong danh mục quản trị.`}</p></div>{canCreate && resource !== 'reservations' && <Link className="admin-primary-button" to={`/admin/${resource}/new`}>+ Thêm {config.label.toLowerCase()}</Link>}</section>
    <section className={`admin-panel${resource === 'ingredients' ? ' admin-panel--ingredients' : ''}`}><div className="admin-panel-heading"><div><p className="eyebrow">DANH SÁCH</p><h2>{resource === 'chefs' ? 'Người giữ bếp' : `Tất cả ${config.label.toLowerCase()}`}</h2></div><span className="admin-count">{result?.total ?? 0} mục</span></div>
    <form className="admin-search" onSubmit={filter} role="search" aria-label={`Tìm ${config.label.toLowerCase()}`}><div className="admin-search-field"><label htmlFor="adminSearch">{resource === 'reservations' ? 'Tìm yêu cầu đặt bàn' : `Tìm ${config.label.toLowerCase()}`}</label><input id="adminSearch" type="search" name="q" defaultValue={params.get('q') || ''} placeholder={`Tên, thông tin ${config.label.toLowerCase()}…`} /></div>{resource === 'reservations' && <><div className="admin-filters"><div className="form-field"><label htmlFor="statusFilter">Trạng thái</label><select id="statusFilter" name="status" defaultValue={params.get('status') || ''} aria-invalid={Boolean(filterError('status'))} aria-describedby={filterError('status') ? 'statusFilter-error' : undefined}><option value="">Tất cả trạng thái</option>{Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>{filterError('status') && <small id="statusFilter-error" className="field-error">{filterError('status')}</small>}</div><div className="form-field"><label htmlFor="fromFilter">Từ ngày</label><input id="fromFilter" type="date" name="from" defaultValue={params.get('from') || ''} aria-invalid={Boolean(filterError('from'))} aria-describedby={filterError('from') ? 'fromFilter-error' : undefined} />{filterError('from') && <small id="fromFilter-error" className="field-error">{filterError('from')}</small>}</div><div className="form-field"><label htmlFor="toFilter">Đến ngày</label><input id="toFilter" type="date" name="to" defaultValue={params.get('to') || ''} aria-invalid={Boolean(filterError('to'))} aria-describedby={filterError('to') ? 'toFilter-error' : undefined} />{filterError('to') && <small id="toFilter-error" className="field-error">{filterError('to')}</small>}</div></div></>}<button className="admin-primary-button" type="submit" disabled={state.loading}>Tìm kiếm</button></form>
    {notice && <div className="admin-notice" role="status"><span>{notice}</span><button className="admin-notice-dismiss" type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}>×</button></div>}{state.loading ? <Loading /> : state.error && state.errorCode !== 'VALIDATION_FAILED' ? <ErrorState message={state.error} onRetry={state.reload} /> : state.error ? <p className="api-error" role="alert">{state.error}</p> : rows.length ? (resource === 'ingredients' ? <AdminIngredientCards rows={rows} result={result} sortDirection={currentSortDirection} onSort={() => sortByField('name')} location={location} params={params} setParams={setParams} /> : <><div className="admin-table-wrap" role="region" aria-label={`Bảng ${config.label.toLowerCase()}`} tabIndex="0"><table className={`admin-table admin-table--${resource}`}><thead><tr>
      {resource === 'dishes' && <>{sortHeader('Món ăn', 'name')}{sortHeader('Danh mục', 'category')}{sortHeader('Giá', 'price')}<th scope="col">Đầu bếp</th>{sortHeader('Hiển thị', 'visibility')}{sortHeader('Phục vụ', 'availability')}{sortHeader('Cập nhật', 'updatedAt')}<th className="admin-actions-heading" scope="col">Thao tác</th></>}
      {resource === 'chefs' && <>{sortHeader('Họ tên', 'name')}{sortHeader('Chức danh', 'title')}{sortHeader('Sở trường', 'specialty')}<th scope="col">Món phụ trách</th>{sortHeader('Thứ tự', 'sortOrder')}{sortHeader('Hiển thị', 'visibility')}<th className="admin-actions-heading" scope="col">Thao tác</th></>}
      {resource === 'reservations' && <>{sortHeader('Mã yêu cầu', 'referenceCode')}{sortHeader('Khách', 'customerName')}<th scope="col">Điện thoại</th>{sortHeader('Thời gian', 'startsAt')}{sortHeader('Số khách', 'guestCount')}{sortHeader('Trạng thái', 'status')}<th className="admin-actions-heading" scope="col">Thao tác</th></>}
    </tr></thead><tbody>
      {resource === 'dishes' && rows.map((dish) => <tr key={dish.id}><td><Link className="table-primary-link" to={`/admin/dishes/${dish.id}/edit`}>{dish.name}</Link><small className="table-subline">ID: {dish.id}</small></td><td>{dish.category?.name || '—'}</td><td>{money(dish.price)}</td><td>{dish.chef?.name || 'Chưa gán đầu bếp'}</td><td><span className={`status-badge ${dish.isPublished ? 'status-confirmed' : 'status-cancelled'}`}>{dish.isPublished ? 'Đã công khai' : 'Bản nháp'}</span></td><td>{dish.isAvailable ? 'Đang có' : 'Tạm hết'}{dish.isFeatured ? ' · Nổi bật' : ''}</td><td>{dateTime(dish.updatedAt)}</td><td className="admin-actions-cell"><AdminRowActions resource={resource} row={dish} returnTo={`${location.pathname}${location.search}`} backgroundLocation={location} /></td></tr>)}
      {resource === 'chefs' && rows.map((chef) => <tr key={chef.id}><td><Link className="table-primary-link" to={`/admin/chefs/${chef.id}/edit`}>{chef.name}</Link></td><td>{chef.title}</td><td>{chef.specialty || '—'}</td><td>{chef.dishes?.length ? chef.dishes.map((dish) => dish.name).join(', ') : 'Chưa gán món'}</td><td>{chef.sortOrder}</td><td><span className={`status-badge ${chef.isPublished ? 'status-confirmed' : 'status-cancelled'}`}>{chef.isPublished ? 'Công khai' : 'Bản nháp'}</span></td><td className="admin-actions-cell"><AdminRowActions resource={resource} row={chef} returnTo={`${location.pathname}${location.search}`} backgroundLocation={location} /></td></tr>)}
      {resource === 'reservations' && rows.map((reservation) => <tr key={reservation.id}><td><Link className="table-primary-link" to={`/admin/reservations/${reservation.id}/edit`}>{reservation.referenceCode}</Link></td><td>{reservation.customerName}</td><td><a href={`tel:${reservation.phone}`}>{reservation.phone}</a></td><td>{dateTime(reservation.startsAt)}</td><td>{reservation.guestCount}</td><td><ReservationStatusBadge status={reservation.status} /></td><td className="admin-actions-cell"><AdminRowActions resource={resource} row={reservation} returnTo={`${location.pathname}${location.search}`} backgroundLocation={location} /></td></tr>)}
    </tbody></table></div><Pagination result={result} params={params} setParams={setParams} /></>) : <p className="admin-empty">{params.get('q') ? `Không tìm thấy ${config.label.toLowerCase()} phù hợp.` : `Chưa có ${config.label.toLowerCase()} nào.`}</p>}
    </section>
  </>;
}

function AdminIngredientCards({ rows, result, sortDirection, onSort, location, params, setParams }) {
  return <>
    <div className="admin-ingredient-toolbar">
      <span>Đang hiển thị {rows.length} / {result.total}</span>
      <button className="admin-sort-button admin-ingredient-sort" type="button" onClick={onSort} aria-label={`Sắp xếp tên ${sortDirection === 'asc' ? 'từ Z đến A' : 'từ A đến Z'}`}>
        Tên {sortDirection === 'asc' ? 'A–Z' : 'Z–A'} <span aria-hidden="true">{sortDirection === 'asc' ? '↑' : '↓'}</span>
      </button>
    </div>
    <div className="admin-ingredient-grid" role="list" aria-label="Danh sách nguyên liệu">
      {rows.map((ingredient) => {
        const dishCount = ingredient._count?.dishes ?? 0;
        return <article className="admin-ingredient-card" role="listitem" aria-label={`${ingredient.name}, dùng trong ${dishCount} món`} key={ingredient.id}>
          <div className="admin-ingredient-card__heading">
            <h3>{ingredient.name}</h3>
            <span className={`admin-ingredient-status ${dishCount ? 'is-used' : 'is-unused'}`}>{dishCount ? 'Đang dùng' : 'Chưa dùng'}</span>
          </div>
          <div className="admin-ingredient-card__footer">
            <span>{dishCount} món ăn</span>
            <AdminRowActions resource="ingredients" row={ingredient} returnTo={`${location.pathname}${location.search}`} backgroundLocation={location} />
          </div>
        </article>;
      })}
    </div>
    <Pagination result={result} params={params} setParams={setParams} />
  </>;
}

function AdminDishCards({ rows, categories, location, params, setParams, result }) {
  const categoriesById = new Map(categories.map((category) => [category.id, category]));
  return <>
    <div className="admin-dish-card-list" role="list" aria-label="Danh sách món ăn">
      {rows.map((dish) => {
        const category = categoriesById.get(dish.categoryId) || dish.category;
        return <article className="admin-dish-card" role="listitem" key={dish.id}>
          <Link className="admin-dish-card__image" to={`/admin/dishes/${dish.id}/edit`} aria-label={`Chỉnh sửa ${dish.name}`}>
            <img src={dish.imageUrl || FALLBACK} alt="" loading="lazy" onError={(event) => { event.currentTarget.src = FALLBACK; }} />
          </Link>
          <div className="admin-dish-card__content">
            <div className="admin-dish-card__title"><h3><Link to={`/admin/dishes/${dish.id}/edit`}>{dish.name}</Link></h3><strong>{money(dish.price)}</strong></div>
            <p className="admin-dish-card__description">{dish.description || 'Chưa có mô tả cho món ăn này.'}</p>
            <p className="admin-dish-card__meta">{category?.name || 'Chưa phân loại'}{dish.chef?.name ? ` · ${dish.chef.name}` : ''}</p>
            <div className="admin-dish-card__statuses"><span className={`status-badge ${dish.isPublished ? 'status-confirmed' : 'status-cancelled'}`}>{dish.isPublished ? 'Đã công khai' : 'Bản nháp'}</span><span className={`status-badge ${dish.isAvailable ? 'status-confirmed' : 'status-pending'}`}>{dish.isAvailable ? 'Đang phục vụ' : 'Tạm hết'}</span>{dish.isFeatured && <span className="admin-dish-featured">Nổi bật</span>}</div>
          </div>
          <div className="admin-dish-card__actions"><AdminRowActions resource="dishes" row={dish} returnTo={`${location.pathname}${location.search}`} backgroundLocation={location} /></div>
        </article>;
      })}
    </div>
    <Pagination result={result} params={params} setParams={setParams} />
  </>;
}

function AdminChefCards({ rows, result, location, params, setParams, sortBy, sortDirection, onSortBy, onToggleSort }) {
  return <>
    <div className="admin-chef-toolbar">
      <span>Đang hiển thị {rows.length} / {result.total}</span>
      <label className="admin-chef-sort"><span>Sắp xếp</span><select value={sortBy} onChange={(event) => onSortBy(event.target.value)} aria-label="Sắp xếp hồ sơ đầu bếp theo">
        <option value="sortOrder">Thứ tự</option><option value="name">Họ tên</option><option value="title">Chức danh</option><option value="specialty">Sở trường</option><option value="visibility">Hiển thị</option>
      </select><button className="admin-chef-sort-direction" type="button" onClick={onToggleSort} aria-label={`Đổi thứ tự sắp xếp ${sortDirection === 'asc' ? 'giảm dần' : 'tăng dần'}`}>{sortDirection === 'asc' ? '↑ Tăng dần' : '↓ Giảm dần'}</button></label>
    </div>
    <div className="admin-chef-card-grid" role="list" aria-label="Danh sách hồ sơ đầu bếp">
      {rows.map((chef) => <article className="admin-chef-card" role="listitem" key={chef.id}>
        <img className="admin-chef-card__image" src={chef.imageUrl || FALLBACK} alt={`Chân dung ${chef.name}`} loading="lazy" onError={(event) => { event.currentTarget.src = FALLBACK; }} />
        <div className="admin-chef-card__content">
          <div className="admin-chef-card__heading"><div><h3>{chef.name}</h3><p>{chef.title}</p></div><span className={`status-badge ${chef.isPublished ? 'status-confirmed' : 'status-cancelled'}`}>{chef.isPublished ? 'Công khai' : 'Bản nháp'}</span></div>
          {chef.specialty && <p className="admin-chef-card__specialty">{chef.specialty}</p>}
          {chef.bio && <p className="admin-chef-card__bio">{chef.bio}</p>}
          <p className="admin-chef-card__dishes"><strong>{chef.dishes?.length || 0} món phụ trách</strong>{chef.dishes?.length ? ` · ${chef.dishes.map((dish) => dish.name).join(', ')}` : ''}</p>
        </div>
        <footer className="admin-chef-card__actions"><span>Thứ tự {chef.sortOrder}</span><AdminRowActions resource="chefs" row={chef} returnTo={`${location.pathname}${location.search}`} backgroundLocation={location} /></footer>
      </article>)}
    </div>
    <Pagination result={result} params={params} setParams={setParams} />
  </>;
}

function AdminRowActions({ resource, row, returnTo, backgroundLocation }) {
  const { user } = useAuth();
  const canEdit = user?.role === 'admin' || (user?.role === 'editor' && resource === 'dishes' && user.chefId && row.chefId === user.chefId && !row.isPublished);
  return <div className="admin-row-actions">{canEdit && <Link className="table-action" to={`/admin/${resource}/${row.id}/edit`}>Edit</Link>}{user?.role === 'admin' && <Link className="table-action admin-row-delete" to={`/admin/${resource}/${row.id}/delete`} state={{ from: returnTo, backgroundLocation }}>Delete</Link>}</div>;
}


function Pagination({ result, params, setParams }) {
  if (!result || result.pageCount <= 1) return null;
  function move(page) { const next = new URLSearchParams(params); next.set('page', String(page)); setParams(next); }
  return <nav className="pagination" aria-label="Phân trang"><button className="admin-secondary-button" disabled={result.page <= 1} onClick={() => move(result.page - 1)}>← Trước</button><span>Trang {result.page} / {result.pageCount} · {result.total} mục</span><button className="admin-secondary-button" disabled={result.page >= result.pageCount} onClick={() => move(result.page + 1)}>Sau →</button></nav>;
}

export { AdminDashboard, AdminList };

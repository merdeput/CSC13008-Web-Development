import React from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, dateTimeInputs, useLoad } from '../../api.js';
import { STATUS_LABEL } from '../../constants.js';
import { ErrorState, Loading } from '../../components/ui.jsx';
import { useAuth } from '../../auth/context.jsx';
import { AdminField, CheckField, ChefPicker, clearFieldError, DishAssignmentPicker, IngredientPicker } from './fields.jsx';
import { pathFor, RESOURCES } from './resources.js';

function AdminForm({ resource }) {
  const { user } = useAuth();
  const config = RESOURCES[resource];
  const { id } = useParams();
  const navigate = useNavigate();
  const state = useLoad(id ? `${pathFor(resource)}/${id}` : null);
  const optionsState = useLoad(resource === 'dishes' ? '/api/admin/dishes/options' : resource === 'chefs' ? '/api/admin/chefs/options' : null);
  const [form, setForm] = React.useState(config.create);
  const [categoryOptions, setCategoryOptions] = React.useState(null);
  const [initialized, setInitialized] = React.useState(!id);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState({});
  React.useEffect(() => {
    if (optionsState.data?.categories) setCategoryOptions(optionsState.data.categories);
  }, [optionsState.data?.categories]);
  React.useEffect(() => {
    if (!id || !state.data || initialized) return;
    const item = state.data;
    if (resource === 'dishes') setForm({ ...item, price: String(item.price), chefId: item.chefId || '', ingredientIds: item.ingredients?.map((link) => link.ingredientId) || [] });
    else if (resource === 'reservations') setForm({ ...item, ...dateTimeInputs(item.startsAt), guestCount: String(item.guestCount), email: item.email || '', customerNote: item.customerNote || '', adminNote: item.adminNote || '' });
    else if (resource === 'chefs') setForm({ ...item, bio: item.bio || '', specialty: item.specialty || '', imageUrl: item.imageUrl || '', sortOrder: String(item.sortOrder ?? 0), dishIds: item.dishes?.map((dish) => dish.id) || [] });
    else setForm({ ...item, bio: item.bio || '', specialty: item.specialty || '', imageUrl: item.imageUrl || '', sortOrder: String(item.sortOrder ?? 0) });
    setInitialized(true);
  }, [id, state.data, initialized, resource]);
  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => current[field] ? clearFieldError(current, field) : current);
    setError('');
  }
  function categoryCreated(category) {
    setCategoryOptions((current) => {
      const items = current ?? optionsState.data?.categories ?? [];
      return items.some((item) => item.id === category.id) ? items : [...items, category];
    });
    change('categoryId', category.id);
  }
  function categoryUpdated(category) {
    setCategoryOptions((current) => (current ?? optionsState.data?.categories ?? []).map((item) => item.id === category.id ? category : item));
  }
  function categoryDeleted(categoryId) {
    const remaining = (categoryOptions ?? optionsState.data?.categories ?? []).filter((item) => item.id !== categoryId);
    setCategoryOptions(remaining);
    if (form.categoryId === categoryId) change('categoryId', remaining[0]?.id || '');
  }
  function toggleIngredient(ingredientId) { change('ingredientIds', form.ingredientIds.includes(ingredientId) ? form.ingredientIds.filter((item) => item !== ingredientId) : [...form.ingredientIds, ingredientId]); }
  async function submit(event) {
    event.preventDefault(); setError(''); setFieldErrors({}); setBusy(true);
    try {
      const body = { ...form };
      if (user?.role === 'editor' && resource === 'dishes') { delete body.chefId; delete body.isPublished; delete body.status; }
      if (user?.role === 'editor' && resource === 'chefs') delete body.dishIds;
      await api(id ? `${pathFor(resource)}/${id}` : pathFor(resource), { method: id ? 'PATCH' : 'POST', body });
      navigate(`/admin/${resource}`);
    } catch (requestError) { setError(requestError.message); setFieldErrors(requestError.fields || {}); }
    finally { setBusy(false); }
  }
  if (id && state.loading) return <Loading />;
  if (id && state.error) return <ErrorState message={state.error} />;
  if (['dishes', 'chefs'].includes(resource) && optionsState.loading) return <Loading label={resource === 'dishes' ? 'Đang tải danh mục và nguyên liệu…' : 'Đang tải danh sách món…'} />;
  if (['dishes', 'chefs'].includes(resource) && optionsState.error) return <ErrorState message={optionsState.error} onRetry={optionsState.reload} />;
  const canWrite = user?.role === 'admin' || (user?.role === 'editor' && (!id || (resource === 'dishes' && user.chefId && state.data?.chefId === user.chefId && !state.data?.isPublished)));
  const options = optionsState.data || { categories: [], ingredients: [], chefs: [], dishes: [] };
  const categories = categoryOptions ?? options.categories;
  return <><section className="admin-page-heading"><div><p className="eyebrow">NỘI DUNG / BIỂU MẪU</p><h1>{id ? 'Cập nhật' : 'Thêm'} {config.label.toLowerCase()}</h1><p>Thông tin sẽ được kiểm tra trước khi lưu.</p></div><Link className="admin-secondary-button" to={`/admin/${resource}`}>← Danh sách {config.label.toLowerCase()}</Link></section>
    <section className={`admin-panel admin-form-panel${resource === 'dishes' ? ' admin-form-panel--dish' : ''}`}>{error && <div className="form-error-summary" role="alert" aria-live="polite"><strong>Không thể lưu thay đổi:</strong><p>{error}</p></div>}
    <div className={resource === 'dishes' ? 'admin-dish-editor-layout' : undefined}><form className={`admin-form${resource === 'dishes' ? ' admin-dish-main-form' : ''}`} onSubmit={submit}>
      <fieldset disabled={!canWrite} className="admin-form-grid">
        {resource === 'dishes' && <>
          <AdminField id="name" label="Tên món" required error={fieldErrors.name}><input id="name" required maxLength="120" value={form.name || ''} onChange={(e) => change('name', e.target.value)} /></AdminField>
          <AdminField id="categoryId" label="Danh mục" required error={fieldErrors.categoryId}><select id="categoryId" required value={form.categoryId || ''} onChange={(e) => change('categoryId', e.target.value)}><option value="">Chọn danh mục</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></AdminField>
          <AdminField id="description" label="Mô tả" wide required error={fieldErrors.description}><textarea id="description" required maxLength="2400" rows="4" value={form.description || ''} onChange={(e) => change('description', e.target.value)} /></AdminField>
          <AdminField id="price" label="Giá nguyên VND" required error={fieldErrors.price}><div className="input-suffix"><input id="price" type="number" min="0" max="999999999999" step="1" inputMode="numeric" required value={form.price || ''} onChange={(e) => change('price', e.target.value)} /><span>₫</span></div></AdminField>
          <AdminField id="imageUrl" label="Đường dẫn ảnh" error={fieldErrors.imageUrl}><input id="imageUrl" type="url" maxLength="2048" value={form.imageUrl || ''} onChange={(e) => change('imageUrl', e.target.value)} placeholder="https://…" /></AdminField>
          {user?.role === 'admin' && <ChefPicker chefs={options.chefs} selectedId={form.chefId || ''} error={fieldErrors.chefId} onSelect={(chefId) => change('chefId', chefId)} />}
          <IngredientPicker ingredients={options.ingredients} selected={form.ingredientIds} error={fieldErrors.ingredientIds} onToggle={toggleIngredient} />
          <fieldset className="checkbox-fieldset form-field-wide"><legend>Trạng thái món ăn</legend>{user?.role === 'admin' && <CheckField label="Công khai trên website" description="Món chưa công khai không xuất hiện ở trang khách." value={form.isPublished} onChange={(v) => change('isPublished', v)} />}<CheckField label="Đang phục vụ" description="Món tạm hết vẫn có thể hiển thị nhãn trên thực đơn." value={form.isAvailable} onChange={(v) => change('isAvailable', v)} /><CheckField label="Món nổi bật" description="Món nổi bật có thể xuất hiện trên trang chủ." value={form.isFeatured} onChange={(v) => change('isFeatured', v)} /></fieldset>
        </>}
        {resource === 'chefs' && <>
          <AdminField id="name" label="Họ tên" required error={fieldErrors.name}><input id="name" required maxLength="120" value={form.name || ''} onChange={(e) => change('name', e.target.value)} /></AdminField><AdminField id="title" label="Chức danh" required error={fieldErrors.title}><input id="title" required maxLength="140" value={form.title || ''} onChange={(e) => change('title', e.target.value)} /></AdminField>
          <AdminField id="bio" label="Tiểu sử" wide error={fieldErrors.bio}><textarea id="bio" maxLength="2400" rows="4" value={form.bio || ''} onChange={(e) => change('bio', e.target.value)} /></AdminField><AdminField id="specialty" label="Sở trường" error={fieldErrors.specialty}><input id="specialty" maxLength="180" value={form.specialty || ''} onChange={(e) => change('specialty', e.target.value)} /></AdminField><AdminField id="chefImage" label="Đường dẫn ảnh" error={fieldErrors.imageUrl}><input id="chefImage" type="url" maxLength="2048" value={form.imageUrl || ''} onChange={(e) => change('imageUrl', e.target.value)} /></AdminField><AdminField id="sortOrder" label="Thứ tự hiển thị" error={fieldErrors.sortOrder}><input id="sortOrder" type="number" min="0" max="100000" value={form.sortOrder ?? '0'} onChange={(e) => change('sortOrder', e.target.value)} /></AdminField>
          {user?.role === 'admin' && <DishAssignmentPicker dishes={options.dishes} selected={form.dishIds || []} error={fieldErrors.dishIds} onToggle={(dishId) => change('dishIds', form.dishIds.includes(dishId) ? form.dishIds.filter((item) => item !== dishId) : [...form.dishIds, dishId])} />}
          <fieldset className="checkbox-fieldset form-field-wide"><legend>Trạng thái hồ sơ</legend><CheckField label="Công khai hồ sơ" value={form.isPublished} onChange={(v) => change('isPublished', v)} /></fieldset>
        </>}
        {resource === 'ingredients' && <AdminField id="name" label="Tên nguyên liệu" required error={fieldErrors.name}><input id="name" required maxLength="100" value={form.name || ''} onChange={(e) => change('name', e.target.value)} /></AdminField>}
        {resource === 'reservations' && <>
          <AdminField id="customerName" label="Họ tên khách" required error={fieldErrors.customerName}><input id="customerName" required maxLength="120" value={form.customerName || ''} onChange={(e) => change('customerName', e.target.value)} /></AdminField><AdminField id="phone" label="Điện thoại" required error={fieldErrors.phone}><input id="phone" required maxLength="40" value={form.phone || ''} onChange={(e) => change('phone', e.target.value)} /></AdminField><AdminField id="email" label="Email" error={fieldErrors.email}><input id="email" type="email" maxLength="254" value={form.email || ''} onChange={(e) => change('email', e.target.value)} /></AdminField><AdminField id="date" label="Ngày đến" required error={fieldErrors.date}><input id="date" required type="date" value={form.date || ''} onChange={(e) => change('date', e.target.value)} /></AdminField><AdminField id="time" label="Giờ đến" required error={fieldErrors.time}><input id="time" required type="time" value={form.time || ''} onChange={(e) => change('time', e.target.value)} /></AdminField><AdminField id="guestCount" label="Số khách" required error={fieldErrors.guestCount}><input id="guestCount" required type="number" min="1" max="12" value={form.guestCount || ''} onChange={(e) => change('guestCount', e.target.value)} /></AdminField><AdminField id="status" label="Trạng thái" error={fieldErrors.status}><select id="status" value={form.status || 'PENDING'} onChange={(e) => change('status', e.target.value)}>{Object.entries(STATUS_LABEL).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></AdminField><AdminField id="customerNote" label="Lời nhắn của khách" wide error={fieldErrors.customerNote}><textarea id="customerNote" rows="3" maxLength="1200" value={form.customerNote || ''} onChange={(e) => change('customerNote', e.target.value)} /></AdminField><AdminField id="adminNote" label="Ghi chú nội bộ" wide error={fieldErrors.adminNote}><textarea id="adminNote" rows="3" maxLength="1200" value={form.adminNote || ''} onChange={(e) => change('adminNote', e.target.value)} /></AdminField><p className="form-field-wide field-help">Mã yêu cầu: {form.referenceCode}</p>
        </>}
      </fieldset>
      {canWrite && <div className="admin-form-actions"><button className="admin-primary-button" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button><Link className="admin-secondary-button" to={`/admin/${resource}`}>Hủy</Link></div>}
    </form>{resource === 'dishes' && <CategoryManager categories={categories} selectedId={form.categoryId} onSelect={(categoryId) => change('categoryId', categoryId)} onCreated={categoryCreated} onUpdated={categoryUpdated} onDeleted={categoryDeleted} />}</div></section>
  </>;
}

export function CategoryManager({ categories, selectedId, onSelect, onCreated, onUpdated, onDeleted, allowAll = false, selectable = true, title = 'Danh mục món', createdMessage = 'và chọn cho món này.' }) {
  const { user } = useAuth();
  const [adding, setAdding] = React.useState(false);
  const [name, setName] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const [menuFor, setMenuFor] = React.useState('');
  const [editing, setEditing] = React.useState(null);
  const [editName, setEditName] = React.useState('');
  const [actionBusy, setActionBusy] = React.useState(false);
  const [actionError, setActionError] = React.useState('');
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const deleteDialogRef = React.useRef(null);

  React.useEffect(() => {
    if (deleteTarget) deleteDialogRef.current?.querySelector('button:not(:disabled)')?.focus();
  }, [deleteTarget]);
  React.useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  React.useEffect(() => {
    if (!menuFor) return undefined;
    function dismissMenu(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && event.target.closest?.('.admin-category-actions')) return;
      setMenuFor('');
    }
    document.addEventListener('pointerdown', dismissMenu);
    document.addEventListener('keydown', dismissMenu);
    return () => {
      document.removeEventListener('pointerdown', dismissMenu);
      document.removeEventListener('keydown', dismissMenu);
    };
  }, [menuFor]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    const cleanName = name.trim();
    if (!cleanName) { setError('Vui lòng nhập tên danh mục.'); return; }
    if (cleanName.length > 80) { setError('Tên danh mục tối đa 80 ký tự.'); return; }
    setBusy(true);
    try {
      const category = await api('/api/admin/categories', { method: 'POST', body: { name: cleanName } });
      onCreated(category);
      setName('');
      setAdding(false);
      setNotice(`Đã thêm “${category.name}” ${createdMessage}`);
    } catch (requestError) {
      setError(requestError.fields?.name || requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function startEditing(category) {
    setAdding(false);
    setMenuFor('');
    setEditing(category.id);
    setEditName(category.name);
    setActionError('');
    setNotice('');
  }

  async function saveEdit(event, category) {
    event.preventDefault();
    const cleanName = editName.trim();
    setActionError('');
    if (!cleanName) { setActionError('Vui lòng nhập tên danh mục.'); return; }
    if (cleanName.length > 80) { setActionError('Tên danh mục tối đa 80 ký tự.'); return; }
    setActionBusy(true);
    try {
      const updated = await api(`/api/admin/categories/${category.id}`, { method: 'PATCH', body: { name: cleanName } });
      onUpdated(updated);
      setEditing(null);
      setNotice(`Đã cập nhật danh mục “${updated.name}”.`);
    } catch (requestError) {
      setActionError(requestError.fields?.name || requestError.message);
    } finally {
      setActionBusy(false);
    }
  }

  function closeDeleteDialog() {
    if (!actionBusy) { setDeleteTarget(null); setActionError(''); }
  }

  async function confirmCategoryDelete() {
    if (!deleteTarget || actionBusy) return;
    setActionBusy(true);
    setActionError('');
    try {
      await api(`/api/admin/categories/${deleteTarget.id}`, { method: 'DELETE' });
      onDeleted(deleteTarget.id);
      setNotice(`Đã xóa danh mục “${deleteTarget.name}”.`);
      setDeleteTarget(null);
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setActionBusy(false);
    }
  }

  function handleDeleteDialogKeyDown(event) {
    if (event.key === 'Escape') { event.preventDefault(); closeDeleteDialog(); return; }
    if (event.key !== 'Tab' || !deleteDialogRef.current) return;
    const buttons = [...deleteDialogRef.current.querySelectorAll('button:not(:disabled)')];
    if (!buttons.length) return;
    if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
  }

  return <aside className="admin-category-panel" aria-labelledby="admin-category-title">
    <header className="admin-category-panel__heading">
      <h2 id="admin-category-title">{title}</h2>
    </header>
    {allowAll && selectable && <button className={`admin-category-all${selectedId ? '' : ' is-selected'}`} type="button" aria-pressed={!selectedId} onClick={() => onSelect('')}><span className="admin-category-option__mark" aria-hidden="true">{selectedId ? '·' : '✓'}</span><span>Tất cả món</span></button>}
    <div className="admin-category-list" role="list" aria-label="Danh mục hiện có">
      {categories.length ? categories.map((category) => <div className="admin-category-list__item" role="listitem" key={category.id}>
        {editing === category.id ? <form className="admin-category-edit" onSubmit={(event) => saveEdit(event, category)}>
          <label className="visually-hidden" htmlFor={`edit-category-${category.id}`}>Tên danh mục</label>
          <input id={`edit-category-${category.id}`} value={editName} maxLength="80" required autoFocus onChange={(event) => setEditName(event.target.value)} />
          {actionError && <p className="admin-category-error" role="alert">{actionError}</p>}
          <div className="admin-category-create__actions"><button className="admin-primary-button" type="submit" disabled={actionBusy}>{actionBusy ? 'Đang lưu…' : 'Lưu'}</button><button className="admin-secondary-button" type="button" disabled={actionBusy} onClick={() => { setEditing(null); setActionError(''); }}>Hủy</button></div>
        </form> : <div className="admin-category-row">
          {selectable ? <button className={`admin-category-option${selectedId === category.id ? ' is-selected' : ''}`} type="button" aria-pressed={selectedId === category.id} onClick={() => onSelect(category.id)}>
            <span className="admin-category-option__mark" aria-hidden="true">{selectedId === category.id ? '✓' : '·'}</span>
            <span>{category.name}</span>
          </button> : <span className="admin-category-option admin-category-option--static"><span className="admin-category-option__mark" aria-hidden="true">·</span><span>{category.name}</span></span>}
          {user?.role === 'admin' && <div className="admin-category-actions">
            <button className="admin-category-menu-trigger" type="button" aria-label={`Tùy chọn danh mục ${category.name}`} aria-expanded={menuFor === category.id} onClick={() => { setMenuFor(menuFor === category.id ? '' : category.id); setActionError(''); }}>•••</button>
            {menuFor === category.id && <div className="admin-category-menu" role="group" aria-label={`Thao tác với ${category.name}`}>
              <button type="button" onClick={() => startEditing(category)}>Sửa</button>
              <button className="is-danger" type="button" onClick={() => { setMenuFor(''); setActionError(''); setDeleteTarget(category); }}>Xóa</button>
            </div>}
          </div>}
        </div>}
      </div>) : <p className="admin-category-empty">Chưa có danh mục. Hãy thêm danh mục đầu tiên.</p>}
    </div>
    {notice && <p className="admin-category-notice" role="status">{notice}</p>}
    {user?.role !== 'viewer' && (adding ? <form className="admin-category-create" onSubmit={submit}>
      <label htmlFor="newCategoryName">Tên danh mục mới</label>
      <input id="newCategoryName" type="text" value={name} maxLength="80" required autoFocus onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Món khai vị" />
      {error && <p className="admin-category-error" role="alert">{error}</p>}
      <div className="admin-category-create__actions"><button className="admin-primary-button" type="submit" disabled={busy}>{busy ? 'Đang thêm…' : 'Thêm danh mục'}</button><button className="admin-secondary-button" type="button" disabled={busy} onClick={() => { setAdding(false); setError(''); }}>Hủy</button></div>
    </form> : <button className="admin-category-add" type="button" onClick={() => { setAdding(true); setEditing(null); setNotice(''); }}>+ Thêm danh mục</button>)}
    {deleteTarget && createPortal(<div className="admin-delete-overlay" onClick={(event) => { if (event.target === event.currentTarget) closeDeleteDialog(); }}>
      <section className="admin-panel admin-delete-panel admin-category-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="category-delete-title" aria-describedby="category-delete-description" ref={deleteDialogRef} onKeyDown={handleDeleteDialogKeyDown}>
        <button className="admin-delete-close" type="button" aria-label="Đóng cửa sổ xác nhận" disabled={actionBusy} onClick={closeDeleteDialog}>×</button>
        <div className="admin-delete-warning"><span className="admin-delete-icon" aria-hidden="true">!</span><div><p className="eyebrow">XÁC NHẬN THAO TÁC</p><h2 id="category-delete-title">Xóa danh mục này?</h2><p id="category-delete-description">Danh mục “{deleteTarget.name}” sẽ bị xóa nếu không còn món ăn nào sử dụng.</p></div></div>
        {actionError && <div className="form-error-summary admin-delete-error" role="alert"><strong>Không thể xóa danh mục.</strong><p>{actionError}</p></div>}
        <div className="admin-delete-actions"><button className="admin-secondary-button" type="button" disabled={actionBusy} onClick={closeDeleteDialog}>Hủy</button><button className="admin-danger-button" type="button" disabled={actionBusy} onClick={confirmCategoryDelete}>{actionBusy ? 'Đang xóa…' : 'Xác nhận xóa'}</button></div>
      </section>
    </div>, document.body)}
  </aside>;
}

export { AdminForm };

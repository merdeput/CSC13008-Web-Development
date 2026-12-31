import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, money, useLoad } from '../api.js';
import { FALLBACK } from '../constants.js';
import { ErrorState, Loading } from '../components/ui.jsx';

function DishCard({ dish, index = 0 }) {
  return <article className="dish-card reveal"><Link to={`/dishes/${dish.id}`} className="dish-card-image"><img src={dish.imageUrl || FALLBACK} alt={dish.name} loading="lazy" onError={(event) => { event.currentTarget.src = FALLBACK; }} /><span className="dish-card-index">{String(index + 1).padStart(2, '0')}</span>{dish.isAvailable === false && <span className="availability-ribbon">Tạm hết hôm nay</span>}</Link>
    <div className="dish-card-meta"><span>{dish.category?.name || 'Món Việt'}</span><span>{money(dish.price)}</span></div><h2><Link to={`/dishes/${dish.id}`}>{dish.name}</Link></h2><p>{dish.description}</p>
    <ul className="ingredient-list" aria-label="Nguyên liệu">{(dish.ingredients || []).map(({ ingredient, ingredientId }) => <li key={ingredientId}>{ingredient?.name}</li>)}</ul>
  </article>;
}

function HomePage() {
  const state = useLoad('/api/home');
  return <>
    <section className="home-hero paper-texture" data-lantern-section data-scroll-drift>
      <div className="hero-content wrap">
        <div className="hero-copy reveal reveal-copy" data-reveal-from="left"><p className="eyebrow"><span className="eyebrow-rule" /> MỘT GÓC BẾP BÊN SÔNG HOÀI</p><h1 className="home-brandline" aria-label="Vị nhà phố Hội"><HoverText>VỊ NHÀ</HoverText><br /><em><HoverText>PHỐ HỘI</HoverText></em></h1><p className="hero-intro">Từ nồi nước dùng thơm mùi quế hồi đến đĩa rau vườn còn đẫm sương — món Việt ở đây được nấu như một lời mời trở về.</p><div className="hero-actions"><Link className="button button-dark" to="/menu">Khám phá thực đơn <span aria-hidden="true">↗</span></Link><Link className="text-link" to="/reservations/new">Gửi yêu cầu đặt bàn</Link></div></div>
        <figure className="hero-photo reveal"><img src="https://danangfantasticity.com/wp-content/uploads/2024/04/tong-hop-cac-mon-an-nhat-dinh-phai-thu-khi-den-da-nang-hoi-an-CAO-LAU-1024x576.jpg" alt="Tô mì nóng với rau thơm và nước dùng trong" fetchPriority="high" /><span className="photo-stamp">BẾP<br />HỘI</span><figcaption><span>01 / MÓN NHÀ</span><span>CAO LẦU HỘI AN</span></figcaption></figure>
        <span className="hero-side-note" aria-hidden="true">HƯƠNG VỊ ĐI CÙNG KÝ ỨC</span>
      </div><div className="hero-bottom wrap"><span>HỘI AN · VIỆT NAM</span><span>CHẬM MỘT NHỊP, NGON MỘT ĐỜI</span><a href="#cau-chuyen">Cuộn xuống <span aria-hidden="true">↓</span></a></div><span className="hero-lantern" aria-hidden="true" />
    </section>
    <div className="marquee-band" aria-label="Bếp Hội — món Việt, vị phố Hội"><div className="marquee-track" aria-hidden="true"><span>MÓN VIỆT THÂN QUEN</span><i>✳</i><span>NẤU TỪ NGUYÊN LIỆU TƯƠI</span><i>✳</i><span>MỜI BẠN NGỒI LẠI</span><i>✳</i><span>MÓN VIỆT THÂN QUEN</span><i>✳</i><span>NẤU TỪ NGUYÊN LIỆU TƯƠI</span><i>✳</i></div></div>
    <section className="story-section section-pad" id="cau-chuyen" data-lantern-section data-scroll-drift><div className="wrap story-grid"><div className="story-art reveal reveal-paper" data-reveal-from="left"><img src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1100&q=85" alt="Không gian bàn ăn ấm cúng với ánh đèn vàng" loading="lazy" data-scroll-drift /><span className="story-art-label">BỮA CƠM<br />THÂN TÌNH</span></div><div className="story-copy"><p className="eyebrow reveal reveal-copy" data-reveal-from="left">01 / CHUYỆN CỦA BẾP</p><h2 className="reveal reveal-copy" data-reveal-from="left">Giữ vị cũ,<br /><em>mời vị mới.</em></h2><p className="reveal reveal-copy" data-reveal-from="right">Bếp Hội bắt đầu từ một câu hỏi giản dị: bữa ăn quê nhà có thể làm ta thấy bình yên đến đâu? Chúng tôi chọn nguyên liệu tươi từ những người trồng quen, giữ cách nêm nếm vừa tay và để mỗi món có chỗ cho câu chuyện riêng.</p><p className="reveal reveal-copy" data-reveal-from="right">Không cần vội. Một chiếc bàn gỗ, một nồi nước dùng nóng và những người mình thương — vậy là đủ cho một buổi tối đẹp.</p><Link className="text-link reveal reveal-copy" data-reveal-from="right" to="/chefs">Gặp những người giữ bếp <span aria-hidden="true">↗</span></Link></div></div><span className="section-lantern" aria-hidden="true" /></section>
    <section className="featured-section section-pad paper-texture" data-lantern-section data-scroll-drift><div className="wrap"><div className="section-heading reveal reveal-copy" data-reveal-from="left"><div><p className="eyebrow">02 / MÓN ĐƯỢC NHỚ</p><h2>Vừa quen,<br /><em>vừa thương.</em></h2></div><Link className="button button-outline" to="/menu">Xem toàn bộ thực đơn <span aria-hidden="true">↗</span></Link></div>
      {state.loading ? <Loading label="Đang chuẩn bị thực đơn…" /> : state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : state.data?.dishes?.length ? <div className="dish-card-grid">{state.data.dishes.map((dish, index) => <DishCard key={dish.id} dish={dish} index={index} />)}</div> : <div className="empty-state"><h2>Thực đơn đang được chuẩn bị.</h2><p>Mời bạn quay lại sau nhé.</p></div>}
    </div><span className="section-lantern section-lantern--left" aria-hidden="true" /></section>
    <section className="chef-preview section-pad" data-lantern-section><div className="wrap chef-preview-grid"><div className="chef-preview-copy reveal reveal-copy" data-reveal-from="right"><p className="eyebrow">03 / BÀN TAY SAU MỖI MÓN</p><h2>Người giữ lửa<br /><em>cho căn bếp.</em></h2><p>Mỗi người một miền ký ức, cùng gặp nhau bên chiếc chảo nóng và những bó rau thơm đầu ngày.</p><Link className="button button-dark" to="/chefs">Gặp người giữ bếp <span aria-hidden="true">↗</span></Link></div><div className="chef-mini-grid">{state.loading ? <Loading label="Đang giới thiệu đội ngũ bếp…" /> : state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : state.data?.chefs?.length ? state.data.chefs.map((chef, index) => <ChefMini key={chef.id} chef={chef} index={index} />) : <p className="empty-state">Những người giữ bếp sẽ sớm được giới thiệu.</p>}</div></div><span className="section-lantern" aria-hidden="true" /></section>
    <section className="reservation-cta paper-texture" data-lantern-section data-scroll-drift><div className="wrap reservation-cta-inner reveal reveal-copy" data-reveal-from="right"><p className="eyebrow">04 / BỮA ĂN ĐANG CHỜ BẠN</p><h2>Một chiếc bàn<br /><em>để ngồi thật lâu.</em></h2><p>Gửi lời nhắn cho bếp; chúng tôi sẽ liên hệ để xác nhận thời gian phù hợp. Yêu cầu gửi đi chưa phải là xác nhận chỗ ngồi.</p><Link className="button button-light" to="/reservations/new">Gửi yêu cầu đặt bàn <span aria-hidden="true">↗</span></Link></div><span className="cta-ornament" aria-hidden="true">❋</span><span className="section-lantern section-lantern--left" aria-hidden="true" /></section>
  </>;
}

function ChefMini({ chef, index }) {
  return <article className="chef-mini reveal"><div className="chef-mini-image"><img src={chef.imageUrl || FALLBACK} alt={`Chân dung ${chef.name}`} loading="lazy" onError={(event) => { event.currentTarget.src = FALLBACK; }} /><span>{String(index + 1).padStart(2, '0')}</span></div><p>{chef.title}</p><h3>{chef.name}</h3></article>;
}

function HoverText({ children }) {
  const pieces = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(children), ({ segment }) => segment)
    : Array.from(children);
  return <>{pieces.map((piece, index) => /^\s+$/u.test(piece) ? <React.Fragment key={index}>{piece}</React.Fragment> : <span className="hover-letter" aria-hidden="true" key={index}>{piece}</span>)}</>;
}

function MenuPage() {
  const [params, setParams] = useSearchParams();
  const searchMode = ['combined', 'basic', 'advanced', 'fulltext', 'fuzzy'].includes(params.get('mode')) ? params.get('mode') : 'combined';
  const awaitingQuery = (searchMode === 'fulltext' || searchMode === 'fuzzy') && !params.get('q')?.trim();
  const paginationMode = ['pages', 'load-more', 'infinite'].includes(params.get('view')) ? params.get('view') : 'pages';
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [pageSizeDraft, setPageSizeDraft] = React.useState('6');
  const [pageSizeError, setPageSizeError] = React.useState('');
  const [pageJumpDraft, setPageJumpDraft] = React.useState('1');
  const [pageJumpError, setPageJumpError] = React.useState('');
  const [menuState, setMenuState] = React.useState({ items: [], categories: [], total: 0, page: 1, pageSize: 6, pageCount: 1, loading: true, loadingMore: false, error: '' });
  const settingsRef = React.useRef(null);
  const infiniteSentinelRef = React.useRef(null);
  const menuRequestRef = React.useRef({ id: 0, controller: null });
  const requestedPage = Number(params.get('page'));
  const numberedPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const requestedPageSize = Number(params.get('pageSize') || 6);
  const selectedPageSize = Number.isSafeInteger(requestedPageSize) && requestedPageSize >= 1 && requestedPageSize <= 100 ? requestedPageSize : 6;
  const apiParams = new URLSearchParams();
  if (params.get('q')) apiParams.set('q', params.get('q'));
  if (params.get('category') || params.get('categoryId')) apiParams.set('categoryId', params.get('category') || params.get('categoryId'));
  apiParams.set('mode', searchMode);
  if (searchMode === 'advanced') {
    for (const field of ['minPrice', 'maxPrice', 'available']) {
      if (params.has(field)) apiParams.set(field, params.get(field));
    }
  }
  apiParams.set('pageSize', String(selectedPageSize));
  const query = apiParams.toString();
  const requestMenuPage = React.useCallback(async (targetPage, append = false) => {
    menuRequestRef.current.controller?.abort();
    const controller = new AbortController();
    const requestId = menuRequestRef.current.id + 1;
    menuRequestRef.current = { id: requestId, controller };
    setMenuState((current) => append
      ? { ...current, loadingMore: true, error: '' }
      : { ...current, items: [], page: targetPage, loading: true, loadingMore: false, error: '' });
    const requestParams = new URLSearchParams(query);
    requestParams.set('page', String(targetPage));
    try {
      const data = await api(`/api/menu?${requestParams.toString()}`, { signal: controller.signal });
      if (menuRequestRef.current.id !== requestId) return;
      setMenuState((current) => {
        const items = append
          ? [...current.items, ...data.items.filter((item) => !current.items.some((existing) => existing.id === item.id))]
          : data.items;
        return { ...current, ...data, items, loading: false, loadingMore: false, error: '' };
      });
    } catch (requestError) {
      if (requestError.name === 'AbortError' || menuRequestRef.current.id !== requestId) return;
      setMenuState((current) => ({ ...current, loading: false, loadingMore: false, error: requestError.message }));
    }
  }, [query]);
  React.useEffect(() => {
    if (awaitingQuery) {
      menuRequestRef.current.controller?.abort();
      setMenuState((current) => ({ ...current, items: [], total: 0, page: 1, pageCount: 1, loading: false, loadingMore: false, error: '' }));
      return undefined;
    }
    requestMenuPage(paginationMode === 'pages' ? numberedPage : 1);
    return () => menuRequestRef.current.controller?.abort();
  }, [awaitingQuery, numberedPage, paginationMode, requestMenuPage]);
  React.useEffect(() => {
    if (!settingsOpen) return undefined;
    function closeSettings(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && settingsRef.current?.contains(event.target)) return;
      setSettingsOpen(false);
    }
    document.addEventListener('pointerdown', closeSettings);
    document.addEventListener('keydown', closeSettings);
    return () => {
      document.removeEventListener('pointerdown', closeSettings);
      document.removeEventListener('keydown', closeSettings);
    };
  }, [settingsOpen]);
  React.useEffect(() => {
    setPageSizeDraft(String(selectedPageSize));
    setPageSizeError('');
  }, [selectedPageSize]);
  React.useEffect(() => {
    setPageJumpDraft(String(menuState.page));
    setPageJumpError('');
  }, [menuState.page]);
  React.useEffect(() => {
    if (paginationMode !== 'infinite' || menuState.loading || menuState.loadingMore || menuState.page >= menuState.pageCount || !infiniteSentinelRef.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) requestMenuPage(menuState.page + 1, true);
    }, { rootMargin: '240px 0px' });
    observer.observe(infiniteSentinelRef.current);
    return () => observer.disconnect();
  }, [menuState.loading, menuState.loadingMore, menuState.page, menuState.pageCount, paginationMode, requestMenuPage]);
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    const searchText = String(form.get('q') || '').trim();
    if (searchText) next.set('q', searchText);
    next.set('mode', searchMode);
    next.set('view', paginationMode);
    const category = searchMode === 'advanced' ? form.get('categoryId') : params.get('category') || params.get('categoryId');
    if (category) next.set('category', String(category));
    if (searchMode === 'advanced') {
      for (const field of ['minPrice', 'maxPrice', 'available']) {
        const value = String(form.get(field) || '').trim();
        if (value !== '') next.set(field, value);
      }
    }
    next.set('pageSize', String(selectedPageSize));
    setParams(next);
  }
  function changeSearchMode(event) {
    const next = new URLSearchParams(params);
    const draft = String(new FormData(event.currentTarget.form).get('q') || '').trim();
    if (draft) next.set('q', draft);
    else next.delete('q');
    next.set('mode', event.target.value);
    next.delete('page');
    if (event.target.value !== 'advanced') {
      for (const field of ['minPrice', 'maxPrice', 'available']) next.delete(field);
    }
    setParams(next);
  }
  function applyPageSize(event) {
    event.preventDefault();
    const pageSize = Number(pageSizeDraft);
    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      setPageSizeError('Nhập số món từ 1 đến 100.');
      return;
    }
    const next = new URLSearchParams(params);
    next.set('pageSize', String(pageSize));
    next.delete('page');
    setPageSizeError('');
    setParams(next);
  }
  function jumpToMenuPage(event) {
    event.preventDefault();
    const targetPage = Number(pageJumpDraft);
    if (!Number.isSafeInteger(targetPage) || targetPage < 1 || targetPage > menuState.pageCount) {
      setPageJumpError(`Nhập số trang từ 1 đến ${menuState.pageCount}.`);
      return;
    }
    setPageJumpError('');
    if (targetPage !== menuState.page) goToNumberedPage(targetPage);
  }
  function selectPaginationMode(mode) {
    const next = new URLSearchParams(params);
    next.set('view', mode);
    next.delete('page');
    setParams(next);
    setSettingsOpen(false);
  }
  function goToNumberedPage(page) {
    const next = new URLSearchParams(params);
    next.set('page', String(page));
    setParams(next);
  }
  const categoryId = params.get('category') || params.get('categoryId') || '';
  const menuFilters = new URLSearchParams(params);
  menuFilters.delete('page');
  menuFilters.delete('category');
  menuFilters.delete('categoryId');
  menuFilters.set('mode', searchMode);
  menuFilters.set('pageSize', String(selectedPageSize));
  const allDishesHref = `/menu?${menuFilters.toString()}`;
  function categoryHref(id) {
    const next = new URLSearchParams(menuFilters);
    next.set('category', id);
    return `/menu?${next.toString()}`;
  }
  return <>
    <section className="page-hero page-hero-menu paper-texture" data-lantern-section data-scroll-drift><div className="wrap page-hero-inner reveal-copy" data-reveal-from="left"><p className="eyebrow">MÓN VIỆT · VỊ PHỐ HỘI</p><h1>Món ngon<br /><em>đợi bạn.</em></h1><p>Món ăn theo mùa, nấu vừa tay và luôn có một chút hương vị nhà.</p></div><span className="section-lantern" aria-hidden="true" /></section>
    <section className="menu-section section-pad"><div className="wrap">
      <form className="menu-search" onSubmit={submit} role="search" key={`${searchMode}|${params.get('q') || ''}|${categoryId}|${params.get('minPrice') || ''}|${params.get('maxPrice') || ''}|${params.get('available') || ''}|${menuState.categories.length}`}>
        <label className="menu-search-mode" htmlFor="menu-search-mode">Kiểu tìm kiếm
          <select id="menu-search-mode" value={searchMode} onChange={changeSearchMode}>
            <option value="combined">Thông minh</option>
            <option value="basic">Cơ bản</option>
            <option value="advanced">Nâng cao</option>
            <option value="fulltext">Toàn văn</option>
            <option value="fuzzy">Gần đúng</option>
          </select>
        </label>
        <label className="visually-hidden" htmlFor="dish-search">Tìm tên món ăn</label>
        <input id="dish-search" type="search" name="q" defaultValue={params.get('q') || ''} placeholder="Tìm tên món…" />
        {searchMode === 'advanced' && <div className="menu-advanced-fields">
          <label>Danh mục<select name="categoryId" defaultValue={categoryId}><option value="">Tất cả</option>{menuState.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label>Giá từ<input type="number" name="minPrice" min="0" max="999999999999" step="1" defaultValue={params.get('minPrice') || ''} /></label>
          <label>Giá đến<input type="number" name="maxPrice" min="0" max="999999999999" step="1" defaultValue={params.get('maxPrice') || ''} /></label>
          <label>Trạng thái<select name="available" defaultValue={params.get('available') || ''}><option value="">Tất cả</option><option value="true">Đang có</option><option value="false">Tạm hết</option></select></label>
        </div>}
        <div className="menu-search-actions"><button className="button button-dark" type="submit" disabled={menuState.loading}>Tìm món <span aria-hidden="true">⌕</span></button><div className="menu-pagination-settings" ref={settingsRef}><button className="menu-settings-button" type="button" aria-label="Chọn kiểu phân trang" aria-expanded={settingsOpen} aria-controls="menu-pagination-options" onClick={() => setSettingsOpen((open) => !open)}><span aria-hidden="true">⚙</span></button>{settingsOpen && <div className="menu-pagination-options" id="menu-pagination-options" role="menu" aria-label="Kiểu phân trang"><p>Kiểu xem thực đơn</p><button className={paginationMode === 'pages' ? 'is-active' : ''} type="button" role="menuitemradio" aria-checked={paginationMode === 'pages'} onClick={() => selectPaginationMode('pages')}><span aria-hidden="true">1 2 3</span><strong>Phân trang</strong></button><button className={paginationMode === 'load-more' ? 'is-active' : ''} type="button" role="menuitemradio" aria-checked={paginationMode === 'load-more'} onClick={() => selectPaginationMode('load-more')}><span aria-hidden="true">＋</span><strong>Tải thêm</strong></button><button className={paginationMode === 'infinite' ? 'is-active' : ''} type="button" role="menuitemradio" aria-checked={paginationMode === 'infinite'} onClick={() => selectPaginationMode('infinite')}><span aria-hidden="true">↓</span><strong>Cuộn vô hạn</strong></button></div>}</div></div>
      </form>
      <nav className="category-filter" aria-label="Lọc theo danh mục"><Link className={categoryId ? '' : 'is-active'} to={allDishesHref}>Tất cả món</Link>{menuState.categories.map((category) => <Link key={category.id} className={categoryId === category.id ? 'is-active' : ''} to={categoryHref(category.id)} aria-current={categoryId === category.id ? 'page' : undefined}>{category.name}</Link>)}</nav>
      {awaitingQuery ? <div className="empty-state"><h2>Nhập từ khóa để tìm kiếm</h2><p>Chế độ toàn văn và gần đúng bắt đầu sau khi bạn nhập từ khóa.</p></div> : menuState.loading ? <Loading /> : menuState.error && !menuState.items.length ? <ErrorState message={menuState.error} onRetry={() => requestMenuPage(menuState.page)} /> : <><div className="menu-results-toolbar"><p className="result-count">{menuState.total} món{params.get('q') ? ` phù hợp với “${params.get('q')}”` : ''}</p><form className="menu-page-size" onSubmit={applyPageSize}><label htmlFor="menu-page-size-input">{paginationMode === 'pages' ? 'Món mỗi trang' : 'Món mỗi lần tải'}</label><input id="menu-page-size-input" type="number" min="1" max="100" step="1" required value={pageSizeDraft} aria-describedby={pageSizeError ? 'menu-page-size-error' : undefined} onChange={(event) => { setPageSizeDraft(event.target.value); setPageSizeError(''); }} /><button type="submit" disabled={menuState.loading}>Áp dụng</button>{pageSizeError && <span className="menu-page-size-error" id="menu-page-size-error" role="alert">{pageSizeError}</span>}</form></div>{menuState.items.length ? <><div className="dish-card-grid menu-card-grid">{menuState.items.map((dish, index) => <DishCard key={dish.id} dish={dish} index={(paginationMode === 'pages' ? (menuState.page - 1) * menuState.pageSize : 0) + index} />)}</div>{menuState.error && <ErrorState message={menuState.error} onRetry={() => requestMenuPage(menuState.page + 1, true)} />}{paginationMode === 'pages' && <nav className="menu-page-numbers" aria-label="Phân trang thực đơn"><button type="button" disabled={menuState.page <= 1 || menuState.loading} onClick={() => goToNumberedPage(menuState.page - 1)}>← Trước</button><form className="menu-page-jump" onSubmit={jumpToMenuPage}><label className="visually-hidden" htmlFor="menu-page-jump-input">Nhập trang cần mở</label><input id="menu-page-jump-input" type="text" inputMode="numeric" autoComplete="off" value={pageJumpDraft} aria-describedby={pageJumpError ? 'menu-page-jump-error' : undefined} aria-invalid={Boolean(pageJumpError)} disabled={menuState.loading} onChange={(event) => { setPageJumpDraft(event.target.value); setPageJumpError(''); }} onKeyDown={(event) => { if (event.key === 'Enter') jumpToMenuPage(event); }} /><span aria-hidden="true">/</span><span className="menu-page-jump__total">{menuState.pageCount}</span>{pageJumpError && <small id="menu-page-jump-error" className="menu-page-jump__error" role="alert">{pageJumpError}</small>}</form><button type="button" disabled={menuState.page >= menuState.pageCount || menuState.loading} onClick={() => goToNumberedPage(menuState.page + 1)}>Sau →</button></nav>}{paginationMode === 'load-more' && <div className="menu-load-more">{menuState.page < menuState.pageCount ? <button className="button button-outline" type="button" disabled={menuState.loadingMore} onClick={() => requestMenuPage(menuState.page + 1, true)}>{menuState.loadingMore ? 'Đang tải…' : <>Tải thêm món <span aria-hidden="true">↓</span></>}</button> : <p>Đã hiển thị toàn bộ {menuState.total} món.</p>}</div>}{paginationMode === 'infinite' && <div className="menu-infinite-sentinel" ref={infiniteSentinelRef} aria-live="polite">{menuState.page < menuState.pageCount ? <>{menuState.loadingMore && <span className="api-spinner" aria-hidden="true" />}{menuState.loadingMore ? 'Đang tải thêm món…' : 'Cuộn xuống để xem thêm'}</> : <span>Đã hiển thị toàn bộ {menuState.total} món.</span>}</div>}</> : <div className="empty-state"><h2>Chưa tìm thấy món phù hợp</h2><p>Thử một từ khóa khác hoặc xem tất cả món trong thực đơn.</p><Link className="text-link" to="/menu">Xem tất cả món <span aria-hidden="true">↗</span></Link></div>}</>}
    </div><span className="section-lantern section-lantern--left" aria-hidden="true" /></section>
  </>;
}

function ChefsPage() {
  const state = useLoad('/api/chefs');
  return <><section className="page-hero page-hero-chefs paper-texture" data-lantern-section data-scroll-drift><div className="wrap page-hero-inner reveal-copy" data-reveal-from="left"><p className="eyebrow">BÀN TAY SAU MỖI MÓN</p><h1>Người giữ<br /><em>lửa bếp.</em></h1><p>Mỗi đầu bếp mang theo một miền ký ức và một cách riêng để chăm chút bữa ăn.</p></div><span className="section-lantern" aria-hidden="true" /></section>
    <section className="chefs-section section-pad" data-lantern-section><div className="wrap">{state.loading ? <Loading /> : state.error ? <ErrorState message={state.error} onRetry={state.reload} /> : state.data?.items?.length ? <div className="chef-profile-grid">{state.data.items.map((chef, index) => <article className="chef-profile reveal" key={chef.id}><div className="chef-profile-image"><img src={chef.imageUrl || FALLBACK} alt={`Chân dung ${chef.name}`} loading="lazy" onError={(event) => { event.currentTarget.src = FALLBACK; }} /><span className="chef-profile-number">{String(index + 1).padStart(2, '0')}</span></div><div className="chef-profile-copy"><p className="eyebrow">{chef.title}</p><h2>{chef.name}</h2>{chef.specialty && <p className="chef-specialty">{chef.specialty}</p>}{chef.bio && <p>{chef.bio}</p>}</div></article>)}</div> : <p className="empty-state">Những người giữ bếp sẽ sớm được giới thiệu.</p>}
      <aside className="chefs-invite" aria-labelledby="chefs-invite-title"><div className="chefs-invite-copy"><p className="eyebrow">TỪ BẾP ĐẾN BÀN ĂN</p><h2 id="chefs-invite-title">Gặp đầu bếp<br /><em>qua từng món ngon.</em></h2><p>Mỗi món ăn mang dấu ấn của người đứng bếp. Khám phá thực đơn theo mùa, rồi gửi lời nhắn để chúng tôi chuẩn bị đón bạn.</p></div><div className="chefs-invite-actions"><Link className="button button-light" to="/menu">Khám phá thực đơn <span aria-hidden="true">↗</span></Link><Link className="text-link" to="/reservations/new">Gửi yêu cầu đặt bàn <span aria-hidden="true">↗</span></Link></div></aside>
    </div><span className="section-lantern section-lantern--left" aria-hidden="true" /></section></>;
}

function DishPage() {
  const { id } = useParams();
  const state = useLoad(`/api/dishes/${encodeURIComponent(id)}`);
  if (state.loading) return <Loading />;
  if (state.error) return <section className="error-page section-pad"><div className="wrap error-card"><p className="eyebrow">MÓN ĂN</p><h1>Chưa tìm thấy<br /><em>món này.</em></h1><p>Món ăn có thể đã được gỡ khỏi thực đơn. Bạn có thể quay lại để xem các món khác.</p><Link className="button button-dark" to="/menu">Trở lại thực đơn <span aria-hidden="true">↗</span></Link></div></section>;
  const dish = state.data;
  return <section className="dish-detail-page section-pad" data-lantern-section><div className="wrap"><Link className="back-link" to="/menu">← Trở lại thực đơn</Link><article className="dish-detail-grid"><figure className="dish-detail-photo reveal reveal-paper" data-reveal-from="left"><img src={dish.imageUrl || FALLBACK} alt={dish.name} fetchPriority="high" onError={(event) => { event.currentTarget.src = FALLBACK; }} /></figure><div className="dish-detail-copy reveal reveal-copy" data-reveal-from="right"><p className="eyebrow">{dish.category?.name || 'THỰC ĐƠN'} / MÓN NHÀ</p><h1>{dish.name}</h1><p className="dish-detail-price">{money(dish.price)}</p><p className="dish-detail-description">{dish.description}</p><p className={`availability ${dish.isAvailable ? 'available' : 'unavailable'}`}><span />{dish.isAvailable ? 'Đang có món' : 'Món tạm hết hôm nay'}</p>{dish.chef && <p className="dish-chef-credit"><strong>Người giữ bếp:</strong> {dish.chef.name}</p>}<h2>Nguyên liệu</h2>{dish.ingredients?.length ? <ul className="ingredient-list" aria-label="Nguyên liệu">{dish.ingredients.map((link) => <li key={link.ingredientId}>{link.ingredient?.name}</li>)}</ul> : <p>Thông tin nguyên liệu đang được cập nhật.</p>}<p className="dish-note">Thành phần có thể thay đổi nhẹ theo mùa. Vui lòng trao đổi với nhân viên nếu bạn có dị ứng thực phẩm.</p><Link className="button button-dark" to="/reservations/new">Gửi yêu cầu đặt bàn <span aria-hidden="true">↗</span></Link></div></article></div><span className="section-lantern section-lantern--right" aria-hidden="true" /></section>;
}

function ReservationPage() {
  const configState = useLoad('/api/config');
  const config = configState.data || { openingTime: '11:00', closingTime: '22:00', maxPartySize: 12 };
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState({});
  const [success, setSuccess] = React.useState('');
  function clearReservationFieldError(field) {
    setFieldErrors((old) => {
      if (!Object.hasOwn(old, field)) return old;
      const next = { ...old };
      delete next[field];
      return next;
    });
    setError('');
  }
  async function submit(event) {
    event.preventDefault(); setError(''); setFieldErrors({}); setSuccess('');
    const formElement = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    const fieldErrors = {};
    if (!String(body.customerName || '').trim()) fieldErrors.customerName = 'Vui lòng nhập họ và tên.';
    if (String(body.phone || '').trim().length < 7 || !/^[+()\d\s.-]+$/.test(String(body.phone || ''))) fieldErrors.phone = 'Vui lòng kiểm tra số điện thoại.';
    if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email))) fieldErrors.email = 'Vui lòng nhập email hợp lệ.';
    const guests = Number(body.guestCount);
    if (!Number.isInteger(guests) || guests < 1 || guests > config.maxPartySize) fieldErrors.guestCount = `Số khách cần từ 1 đến ${config.maxPartySize}.`;
    const dateTimeValue = new Date(`${body.date}T${body.time}:00+07:00`);
    if (!body.date || !body.time || Number.isNaN(dateTimeValue.getTime()) || dateTimeValue <= new Date()) {
      if (!body.date || Number.isNaN(dateTimeValue.getTime()) || dateTimeValue <= new Date()) fieldErrors.date = 'Vui lòng chọn ngày trong tương lai.';
      if (!body.time || Number.isNaN(dateTimeValue.getTime())) fieldErrors.time = 'Vui lòng chọn giờ đến.';
    }
    if (body.time && (body.time < config.openingTime || body.time >= config.closingTime)) fieldErrors.time = `Giờ nhận yêu cầu là ${config.openingTime} đến trước ${config.closingTime}.`;
    if (String(body.customerNote || '').length > 1200) fieldErrors.customerNote = 'Lời nhắn tối đa 1200 ký tự.';
    if (Object.keys(fieldErrors).length) { setFieldErrors(fieldErrors); setError(Object.values(fieldErrors).join(' ')); return; }
    setBusy(true);
    try {
      const reservation = await api('/api/reservations', { method: 'POST', body: { ...body, guestCount: String(body.guestCount) } });
      setSuccess(reservation.referenceCode);
      formElement.reset();
    } catch (requestError) { setError(requestError.message); setFieldErrors(requestError.fields || {}); }
    finally { setBusy(false); }
  }
  return <><section className="page-hero page-hero-reservation paper-texture" data-lantern-section data-scroll-drift><div className="wrap page-hero-inner reveal-copy" data-reveal-from="left"><p className="eyebrow">MỜI BẠN NGỒI LẠI</p><h1>Gửi lời<br /><em>đặt bàn.</em></h1><p>Một lời nhắn nhỏ để bếp chuẩn bị đón bạn chu đáo hơn.</p></div><span className="section-lantern" aria-hidden="true" /></section>
    <section className="reservation-section section-pad" data-lantern-section><div className="wrap reservation-layout"><div className="reservation-intro reveal reveal-copy" data-reveal-from="left"><p className="eyebrow">THÔNG TIN ĐẶT BÀN</p><h2>Chúng tôi sẽ<br /><em>liên hệ xác nhận.</em></h2><p>Đây là yêu cầu đặt bàn, chưa phải xác nhận chỗ ngồi. Bếp sẽ liên hệ bạn theo số điện thoại đã gửi.</p><div className="reservation-hours"><span>Giờ nhận yêu cầu</span><strong>{config.openingTime} – {config.closingTime}</strong><span>Nhóm khách tối đa theo cấu hình hiện tại</span><strong>{config.maxPartySize} người</strong></div><p className="small-note">Thông tin giờ hoạt động và số khách tối đa là cấu hình mặc định của website, có thể được điều chỉnh cho nhà hàng.</p></div>
      <div className="reservation-form-card reveal reveal-copy" data-reveal-from="right">{success && <div className="reservation-success" role="status" aria-live="polite"><span className="success-mark" aria-hidden="true">✓</span><div><h2>Đã nhận lời nhắn của bạn</h2><p>Mã yêu cầu: <strong>{success}</strong></p><p>Yêu cầu đang chờ nhà hàng xác nhận. Chúng tôi sẽ liên hệ bạn sớm.</p></div></div>}{error && <div className="form-error-summary" role="alert" aria-live="polite"><strong>{Object.keys(fieldErrors).length ? 'Biểu mẫu còn một vài điểm cần chỉnh:' : 'Không thể gửi yêu cầu đặt bàn.'}</strong><p>{error}</p></div>}
        <form className="site-form" onSubmit={submit} noValidate aria-busy={busy}>
          <div className="form-field"><label htmlFor="customerName">Họ và tên <span aria-hidden="true">*</span></label><input id="customerName" name="customerName" maxLength="120" autoComplete="name" required aria-invalid={Boolean(fieldErrors.customerName)} aria-describedby={fieldErrors.customerName ? 'customerName-error' : undefined} onChange={() => clearReservationFieldError('customerName')} />{fieldErrors.customerName && <small id="customerName-error" className="field-error">{fieldErrors.customerName}</small>}</div>
          <div className="form-row"><div className="form-field"><label htmlFor="phone">Số điện thoại <span aria-hidden="true">*</span></label><input id="phone" name="phone" type="tel" maxLength="40" autoComplete="tel" required aria-invalid={Boolean(fieldErrors.phone)} aria-describedby={fieldErrors.phone ? 'phone-error' : undefined} onChange={() => clearReservationFieldError('phone')} />{fieldErrors.phone && <small id="phone-error" className="field-error">{fieldErrors.phone}</small>}</div><div className="form-field"><label htmlFor="email">Email <span className="label-optional">không bắt buộc</span></label><input id="email" name="email" type="email" maxLength="254" autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'email-error' : undefined} onChange={() => clearReservationFieldError('email')} />{fieldErrors.email && <small id="email-error" className="field-error">{fieldErrors.email}</small>}</div></div>
          <div className="form-row"><div className="form-field"><label htmlFor="date">Ngày đến <span aria-hidden="true">*</span></label><input id="date" name="date" type="date" min={new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)} required aria-invalid={Boolean(fieldErrors.date)} aria-describedby={fieldErrors.date ? 'date-error' : undefined} onChange={() => clearReservationFieldError('date')} />{fieldErrors.date && <small id="date-error" className="field-error">{fieldErrors.date}</small>}</div><div className="form-field"><label htmlFor="time">Giờ đến <span aria-hidden="true">*</span></label><input id="time" name="time" type="time" min={config.openingTime} max={config.closingTime} required aria-invalid={Boolean(fieldErrors.time)} aria-describedby={fieldErrors.time ? 'time-error' : undefined} onChange={() => clearReservationFieldError('time')} />{fieldErrors.time && <small id="time-error" className="field-error">{fieldErrors.time}</small>}</div></div>
          <div className="form-field"><label htmlFor="guestCount">Số khách <span aria-hidden="true">*</span></label><input id="guestCount" name="guestCount" type="number" min="1" max={config.maxPartySize} step="1" required aria-invalid={Boolean(fieldErrors.guestCount)} aria-describedby={fieldErrors.guestCount ? 'guestCount-error' : undefined} onChange={() => clearReservationFieldError('guestCount')} />{fieldErrors.guestCount && <small id="guestCount-error" className="field-error">{fieldErrors.guestCount}</small>}</div>
          <div className="form-field"><label htmlFor="customerNote">Lời nhắn cho bếp <span className="label-optional">không bắt buộc</span></label><textarea id="customerNote" name="customerNote" rows="4" maxLength="1200" placeholder="Dị ứng thực phẩm, dịp đặc biệt…" aria-invalid={Boolean(fieldErrors.customerNote)} aria-describedby={fieldErrors.customerNote ? 'customerNote-error' : undefined} onChange={() => clearReservationFieldError('customerNote')} />{fieldErrors.customerNote && <small id="customerNote-error" className="field-error">{fieldErrors.customerNote}</small>}</div>
          <button className="button button-dark button-wide" type="submit" disabled={busy}>{busy ? 'Đang gửi yêu cầu…' : <>Gửi yêu cầu đặt bàn <span aria-hidden="true">↗</span></>}</button><p className="form-privacy-note">Thông tin liên hệ chỉ được dùng để trao đổi về yêu cầu đặt bàn này.</p>
        </form>
      </div></div><span className="section-lantern section-lantern--right" aria-hidden="true" /></section></>;
}

function MissingPage() { return <section className="error-page section-pad"><div className="wrap error-card"><p className="eyebrow">BẾP HỘI</p><h1>Trang không<br /><em>khả dụng.</em></h1><p>Địa chỉ này có thể đã thay đổi. Bạn có thể quay lại trang chủ để tiếp tục khám phá.</p><Link className="button button-dark" to="/">Về trang chủ <span aria-hidden="true">↗</span></Link></div></section>; }

export { HomePage, MenuPage, ChefsPage, DishPage, ReservationPage, MissingPage };

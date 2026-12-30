import React from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, useLoad } from './api.js';
import { useAuth } from './auth/context.jsx';

function LogoutButton({ className, onLogout }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = React.useState(false);
  const pending = React.useRef(false);
  return <button className={className} type="button" disabled={busy} aria-busy={busy} onClick={async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    onLogout?.();
    const error = await logout();
    navigate(error ? '/login?logout=failed' : '/', { replace: true });
  }}>{busy ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>;
}

function useLegacyPageEffects() {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}`;
  const previousRoute = React.useRef(routeKey);
  React.useEffect(() => {
    document.documentElement.classList.remove('no-js');
    document.documentElement.classList.add('js');
    if (!location.hash) window.scrollTo(0, 0);
    const main = document.querySelector('.customer-shell main, .admin-main');
    if (!main) return undefined;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const observer = !reducedMotion && 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) {
          target.classList.add('is-visible');
          observer.unobserve(target);
        }
      });
    }, { threshold: [0, 0.06], rootMargin: '12% 0px 12% 0px' }) : null;
    const observed = new WeakSet();
    let revealIndex = 0;
    let cardIndex = 0;
    let directionalIndex = 0;
    const observe = () => main.querySelectorAll('.reveal, .page-hero-inner, .cta-ornament').forEach((target) => {
      if (observed.has(target)) return;
      observed.add(target);
      const isCard = target.matches('.dish-card, .chef-mini, .chef-profile');
      const isIllustration = target.matches('.story-art, .hero-photo, .cta-ornament');
      target.style.setProperty('--reveal-delay', `${(revealIndex++ % 5) * 55}ms`);
      if (target.matches('.reveal-copy, .reveal-paper') && !target.dataset.revealFrom) {
        target.dataset.revealFrom = directionalIndex % 2 === 0 ? 'left' : 'right';
      }
      if (target.matches('.reveal-copy, .reveal-paper')) directionalIndex += 1;
      if (isCard) {
        target.classList.add('reveal-card');
        target.style.setProperty('--card-tilt', cardIndex % 2 ? '2.8deg' : '-2.8deg');
        target.style.setProperty('--card-wobble', cardIndex % 2 ? '-.8deg' : '.8deg');
        target.style.setProperty('--reveal-delay', `${(cardIndex++ % 6) * 65}ms`);
      }
      if (isIllustration) target.classList.add('reveal-illustration');
      if (observer && !reducedMotion) {
        target.classList.add('reveal-pending');
        observer.observe(target);
      } else target.classList.add('is-visible');
    });
    observe();
    const mutations = new MutationObserver(observe);
    mutations.observe(main, { childList: true, subtree: true });
    return () => { mutations.disconnect(); observer?.disconnect(); };
  }, [location.pathname, location.search, location.hash]);
  React.useEffect(() => {
    const previous = previousRoute.current;
    previousRoute.current = routeKey;
    const overlay = document.querySelector('.page-transition');
    if (previous === routeKey || !overlay || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    overlay.classList.add('is-active');
    const timer = window.setTimeout(() => overlay.classList.remove('is-active'), 240);
    return () => window.clearTimeout(timer);
  }, [routeKey]);
}

function PublicShell() {
  const [open, setOpen] = React.useState(false);
  const { status, user } = useAuth();
  useLegacyPageEffects();
  const location = useLocation();
  const path = location.pathname;
  const navRef = React.useRef(null);
  const toggleRef = React.useRef(null);
  React.useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPointerDown = (event) => {
      if (!navRef.current?.contains(event.target) && !toggleRef.current?.contains(event.target)) setOpen(false);
    };
    const media = window.matchMedia('(min-width: 761px)');
    const onMediaChange = () => setOpen(false);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    media.addEventListener?.('change', onMediaChange);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      media.removeEventListener?.('change', onMediaChange);
    };
  }, [open]);
  const footerHours = useLoad('/api/config');
  const hours = footerHours.data || { openingTime: '11:00', closingTime: '22:00' };
  return <div className="customer-shell">
    <div className="page-transition" aria-hidden="true"><div className="page-transition-card"><svg className="transition-nonla" viewBox="0 0 160 96" focusable="false"><path className="transition-nonla-canopy" d="M80 8C67 31 41 49 8 70c30 19 114 19 144 0C119 49 93 31 80 8Z" /><path className="transition-nonla-rib" d="M80 10 25 75M80 10 52 80M80 10v82M80 10l28 70M80 10l55 65M11 71c35 17 103 17 138 0" /><path className="transition-nonla-band" d="M8 70c30 19 114 19 144 0" /></svg><span className="transition-caption">BẾP HỘI</span></div></div>
    <a className="skip-link" href="#main-content">Đi đến nội dung</a>
    <header className="site-header"><div className="site-header-inner">
      <Link className="site-brand" to="/" aria-label="Bếp Hội — về trang chủ"><span className="brand-mark" aria-hidden="true">B</span><span className="brand-words">BẾP <strong>HỘI</strong><small>MÓN VIỆT, VỊ PHỐ HỘI</small></span></Link>
      <button ref={toggleRef} className="mobile-nav-toggle" type="button" aria-expanded={open} aria-controls="primary-navigation" aria-label="Mở điều hướng" onClick={() => setOpen((value) => !value)}><span /><span /><span className="visually-hidden">Mở điều hướng</span></button>
      <nav ref={navRef} id="primary-navigation" className={`primary-navigation ${open ? 'is-open' : ''}`} aria-label="Điều hướng chính">
        <NavLink to="/" end className={path === '/' ? 'is-current' : ''} aria-current={path === '/' ? 'page' : undefined} onClick={() => setOpen(false)}>Trang chủ</NavLink>
        <NavLink to="/menu" className={path.startsWith('/menu') || path.startsWith('/dishes') ? 'is-current' : ''} aria-current={path.startsWith('/menu') || path.startsWith('/dishes') ? 'page' : undefined} onClick={() => setOpen(false)}>Thực đơn</NavLink>
        <NavLink to="/chefs" className={path.startsWith('/chefs') ? 'is-current' : ''} aria-current={path.startsWith('/chefs') ? 'page' : undefined} onClick={() => setOpen(false)}>Người giữ bếp</NavLink>
        <Link className="nav-booking" to="/reservations/new" onClick={() => setOpen(false)}>Gửi yêu cầu đặt bàn <span aria-hidden="true">↗</span></Link>
        {status === 'authenticated' ? <><Link className="nav-login" to="/admin" onClick={() => setOpen(false)}>{user?.email || 'Quản trị'}</Link><LogoutButton className="nav-login nav-logout" onLogout={() => setOpen(false)} /></> : <><Link className="nav-login" to="/login" onClick={() => setOpen(false)}>Đăng nhập</Link><Link className="nav-register" to="/register" onClick={() => setOpen(false)}>Đăng ký</Link></>}
      </nav>
    </div></header>
    <main id="main-content"><Outlet /></main>
    <footer className="site-footer"><div className="footer-main">
      <div className="footer-brand-block"><Link className="site-brand site-brand-footer" to="/" aria-label="Bếp Hội — về trang chủ"><span className="brand-mark" aria-hidden="true">B</span><span className="brand-words">BẾP <strong>HỘI</strong><small>MÓN VIỆT, VỊ PHỐ HỘI</small></span></Link><p>Món quen được nấu chậm, mời bạn ngồi lại lâu hơn một chút.</p></div>
      <div><h2>Ghé bếp</h2><p>18 Bạch Đằng<br />Hội An, Quảng Nam</p><p><a href="tel:+842353860188">+84 235 386 0188</a></p></div>
      <div><h2>Giờ đón khách</h2><p>Mỗi ngày<br />{hours.openingTime} – {hours.closingTime}</p><Link to="/reservations/new">Gửi yêu cầu đặt bàn <span aria-hidden="true">↗</span></Link></div>
      <div><h2>Khám phá</h2><p><Link to="/menu">Thực đơn</Link></p><p><Link to="/chefs">Người giữ bếp</Link></p></div>
    </div><div className="footer-bottom"><span>© {new Date().getFullYear()} Bếp Hội</span><span>Nấu bằng sự tử tế, mời bằng sự chân thành.</span><Link to={status === 'authenticated' ? '/admin' : '/login'}>Quản trị <span aria-hidden="true">↗</span></Link></div></footer>
  </div>;
}

function DevRoleSetter({ user }) {
  const [options, setOptions] = React.useState(null);
  const [role, setRole] = React.useState(user?.role || 'viewer');
  const [chefId, setChefId] = React.useState(user?.chefId || '');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    let active = true;
    api('/api/dev/role').then((data) => { if (active) setOptions(data); }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!options) return null;
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      await api('/api/dev/role', { method: 'POST', body: { role, chefId } });
      window.location.assign('/admin');
    } catch (cause) { setError(cause.message); setBusy(false); }
  }
  return <form className="dev-role-setter" onSubmit={submit}>
    <strong>Temporary development role switcher</strong>
    <label className="dev-role-setter__field">Role <select value={role} onChange={(e) => setRole(e.target.value)}><option value="viewer">Viewer</option><option value="editor">Editor</option><option value="admin">Admin</option></select></label>
    {role === 'editor' && <label className="dev-role-setter__field">Chef <select required value={chefId} onChange={(e) => setChefId(e.target.value)}><option value="">Select chef</option>{options.chefs.map((chef) => <option key={chef.id} value={chef.id}>{chef.name}</option>)}</select></label>}
    <button className="admin-primary-button" type="submit" disabled={busy}>{busy ? 'Applying…' : 'Apply to my account'}</button>
    {error && <span role="alert">{error}</span>}
  </form>;
}

function AdminShell() {
  useLegacyPageEffects();
  const location = useLocation();
  const { user } = useAuth();
  return <div className="admin-shell">
    <a className="skip-link" href="#main-content">Đi đến nội dung</a>
    <header className="admin-topbar"><Link className="admin-brand" to="/admin"><span className="brand-mark" aria-hidden="true">B</span><span>BẾP HỘI <small>QUẢN TRỊ</small></span></Link><Link className="admin-back-link" to="/" target="_blank" rel="noreferrer">Xem website <span aria-hidden="true">↗</span></Link></header>
    <div className="admin-account"><span>{user?.email}{user?.role ? ` · ${user.role}` : ''}</span><LogoutButton /></div>
    <DevRoleSetter user={user} />
    <div className="admin-frame"><aside className="admin-sidebar" aria-label="Điều hướng quản trị"><p className="admin-sidebar-label">NỘI DUNG NHÀ HÀNG</p>
      <NavLink end className={`admin-nav-link ${location.pathname === '/admin' ? 'is-current' : ''}`} to="/admin"><span aria-hidden="true">⌂</span> Tổng quan</NavLink>
      <NavLink className={`admin-nav-link ${location.pathname.startsWith('/admin/dishes') ? 'is-current' : ''}`} to="/admin/dishes"><span aria-hidden="true">◉</span> Món ăn</NavLink>
      <NavLink className={`admin-nav-link ${location.pathname.startsWith('/admin/ingredients') ? 'is-current' : ''}`} to="/admin/ingredients"><span aria-hidden="true">✳</span> Nguyên liệu</NavLink>
      <NavLink className={`admin-nav-link ${location.pathname.startsWith('/admin/reservations') ? 'is-current' : ''}`} to="/admin/reservations"><span aria-hidden="true">▦</span> Đặt bàn</NavLink>
      <NavLink className={`admin-nav-link ${location.pathname.startsWith('/admin/chefs') ? 'is-current' : ''}`} to="/admin/chefs"><span aria-hidden="true">♨</span> Đầu bếp</NavLink>
      <NavLink className={`admin-nav-link ${location.pathname.startsWith('/admin/security') ? 'is-current' : ''}`} to="/admin/security"><span aria-hidden="true">⌑</span> Bảo mật</NavLink>
    </aside><main id="main-content" className="admin-main"><Outlet /></main></div>
  </div>;
}

export { PublicShell, AdminShell };

import React from 'react';
import { Route, Routes, useLocation, useParams } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from './auth/route-guards.jsx';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerifyEmailPage } from './auth/pages.jsx';
import MfaSettingsPage from './auth/mfa-settings.jsx';
import { AdminShell, PublicShell } from './layouts.jsx';
import { RESOURCES } from './pages/admin/resources.js';
import { AdminDeletePage } from './pages/admin/delete.jsx';
import { AdminDashboard, AdminList } from './pages/admin/list.jsx';
import { AdminForm } from './pages/admin/form.jsx';
import { ChefsPage, DishPage, HomePage, MenuPage, MissingPage, ReservationPage } from './pages/public.jsx';

export default function App() {
  const location = useLocation();
  const backgroundLocation = location.state?.backgroundLocation;
  return <><Routes location={backgroundLocation || location}>
    <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
    <Route path="/verify-email" element={<GuestRoute><VerifyEmailPage /></GuestRoute>} />
    <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
    <Route path="/forgot-password" element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} />
    <Route path="/reset" element={<GuestRoute><ResetPasswordPage /></GuestRoute>} />
    <Route path="/reset-password" element={<GuestRoute><ResetPasswordPage /></GuestRoute>} />
    <Route element={<PublicShell />}>
      <Route index element={<HomePage />} /><Route path="menu" element={<MenuPage />} /><Route path="dishes/:id" element={<DishPage />} /><Route path="chefs" element={<ChefsPage />} /><Route path="reservations/new" element={<ReservationPage />} />
    </Route>
    <Route path="/admin" element={<ProtectedRoute roles={['viewer', 'editor', 'admin']}><AdminShell /></ProtectedRoute>}>
      <Route index element={<AdminDashboard />} />
      <Route path="security" element={<MfaSettingsPage />} />
      {Object.keys(RESOURCES).map((resource) => <React.Fragment key={resource}>
        <Route path={resource} element={<AdminList resource={resource} />} />
        {resource !== 'reservations' && <Route path={`${resource}/new`} element={<AdminForm resource={resource} />} />}
        <Route path={`${resource}/:id/edit`} element={<AdminForm resource={resource} />} />
        <Route path={`${resource}/:id/delete`} element={<AdminDeletePage resource={resource} />} />
      </React.Fragment>)}
    </Route>
    <Route path="*" element={<MissingPage />} />
  </Routes>
    {backgroundLocation && <Routes><Route path="/admin/:resource/:id/delete" element={<AdminDeleteRoute />} /></Routes>}
  </>;
}

function AdminDeleteRoute() {
  const { resource } = useParams();
  return RESOURCES[resource] ? <AdminDeletePage resource={resource} /> : null;
}


/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminAddStaffPage } from './pages/AdminAddStaffPage';
import { AdminAnalyticsPage } from './pages/AdminAnalyticsPage';
import { AdminComplaintsPage } from './pages/AdminComplaintsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminStaffPage } from './pages/AdminStaffPage';
import { ComplaintDetailPage } from './pages/ComplaintDetailPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MaintenanceAssignmentsPage } from './pages/MaintenanceAssignmentsPage';
import { MaintenanceComplaintDetailPage } from './pages/MaintenanceComplaintDetailPage';
import { MaintenanceDashboardPage } from './pages/MaintenanceDashboardPage';
import { MyComplaintsPage } from './pages/MyComplaintsPage';
import { RegisterPage } from './pages/RegisterPage';
import { ReportComplaintPage } from './pages/ReportComplaintPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { CampusMapPage } from './pages/CampusMapPage';
import { QrCodesPage } from './pages/QrCodesPage';
import { TrackComplaintPage } from './pages/TrackComplaintPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/track" element={<TrackComplaintPage />} />
              <Route path="/map" element={<CampusMapPage />} />

              {/* Student Routes */}
              <Route
                path="/student/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <StudentDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/report"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <ReportComplaintPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/my-complaints"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <MyComplaintsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student/complaint/:id"
                element={
                  <ProtectedRoute allowedRoles={['student']}>
                    <ComplaintDetailPage mode="student" />
                  </ProtectedRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/complaints"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminComplaintsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/complaint/:id"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ComplaintDetailPage mode="admin" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/staff"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminStaffPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/staff/add"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminAddStaffPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/analytics"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminAnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/qr-codes"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <QrCodesPage />
                  </ProtectedRoute>
                }
              />

              {/* Maintenance Staff Routes */}
              <Route
                path="/maintenance/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['maintenance']}>
                    <MaintenanceDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/maintenance/my-assignments"
                element={
                  <ProtectedRoute allowedRoles={['maintenance']}>
                    <MaintenanceAssignmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/maintenance/complaint/:id"
                element={
                  <ProtectedRoute allowedRoles={['maintenance']}>
                    <MaintenanceComplaintDetailPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

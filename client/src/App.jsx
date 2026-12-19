import { Route, Routes } from 'react-router-dom'
import { ThemeProvider } from './components/ThemeProvider.jsx'
import { AuthProvider } from './components/AuthProvider.jsx'
import { RequireAuth } from './components/RequireAuth.jsx'
import { PublicLayout } from './layouts/PublicLayout.jsx'
import { DashboardLayout } from './layouts/DashboardLayout.jsx'
import { LandingPage } from './pages/LandingPage.jsx'
import { ContactPage } from './pages/ContactPage.jsx'
import { AdminContactMessagesPage } from './pages/AdminContactMessagesPage.jsx'
import { StudentDashboard } from './pages/StudentDashboard.jsx'
import { AdminDashboard } from './pages/AdminDashboard.jsx'
import { AdminUsersPage } from './pages/AdminUsersPage.jsx'
import { CreateAdminPage } from './pages/CreateAdminPage.jsx'
import { ClaimsPage } from './pages/ClaimsPage.jsx'
import { MatchesPage } from './pages/MatchesPage.jsx'
import { NotificationsPage } from './pages/NotificationsPage.jsx'
import { AdminAnalyticsPage } from './pages/AdminAnalyticsPage.jsx'
import { AdminVerificationPage } from './pages/AdminVerificationPage.jsx'
import { ProfilePage } from './pages/ProfilePage.jsx'
import { AdminCatalogPage } from './pages/AdminCatalogPage.jsx'
import { LoginPage } from './pages/LoginPage.jsx'
import { RegisterPage } from './pages/RegisterPage.jsx'
import { ItemsPage } from './pages/ItemsPage.jsx'
import { ItemDetailsPage } from './pages/ItemDetailsPage.jsx'
import { ReportItemPage } from './pages/ReportItemPage.jsx'
import { EditItemPage } from './pages/EditItemPage.jsx'
import { SettingsPage } from './pages/SettingsPage.jsx'
import { NotFoundPage } from './pages/NotFoundPage.jsx'

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/items" element={<ItemsPage />} />
            <Route path="/items/:itemId" element={<ItemDetailsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route element={<DashboardLayout />}>
              <Route path="/student" element={<StudentDashboard />} />
              <Route path="/student/browse-items" element={<ItemsPage />} />
              <Route path="/student/items/:itemId" element={<ItemDetailsPage />} />
              <Route path="/student/reports" element={<ItemsPage mine />} />
              <Route path="/student/reports/new" element={<ReportItemPage reportType="lost" />} />
              <Route path="/student/found-items" element={<ItemsPage />} />
              <Route path="/student/reports/new/lost" element={<ReportItemPage reportType="lost" />} />
              <Route path="/student/reports/new/found" element={<ReportItemPage reportType="found" />} />
              <Route path="/student/reports/:itemId/edit" element={<EditItemPage />} />
              <Route path="/student/claims" element={<ClaimsPage />} />
              <Route path="/student/matches" element={<MatchesPage />} />
              <Route path="/student/notifications" element={<NotificationsPage />} />
              <Route path="/student/profile" element={<ProfilePage />} />
              <Route element={<RequireAuth adminOnly />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/browse-items" element={<ItemsPage />} />
                <Route path="/admin/items/:itemId" element={<ItemDetailsPage />} />
                <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
                <Route path="/admin/verification" element={<AdminVerificationPage />} />
                <Route path="/admin/catalog" element={<AdminCatalogPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
                <Route path="/admin/admins/new" element={<CreateAdminPage />} />
                <Route path="/admin/signup" element={<CreateAdminPage />} />
                <Route path="/admin/claims" element={<ClaimsPage adminOnly />} />
                <Route path="/admin/settings" element={<SettingsPage />} />
                <Route path="/admin/contact-messages" element={<AdminContactMessagesPage />} />
                <Route path="/admin/profile" element={<ProfilePage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>
  )
}

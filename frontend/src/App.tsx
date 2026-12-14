import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";

import DashboardLayout from "./components/layouts/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import Faq from "./pages/Faq";
import { features } from "./lib/features";
import History from "./pages/History";
import Learn from "./pages/Learn";
import Markets from "./pages/Markets";
import News from "./pages/News";
import Pass from "./pages/Pass";
import Settings from "./pages/Settings";
import ForgotPassword from "./pages/auth/ForgotPassword";
import Login from "./pages/auth/Login";
import ResetPassword from "./pages/auth/ResetPassword";
import SignUp from "./pages/auth/SignUp";
import NewReview from "./pages/review/NewReview";
import ReviewOverviewPage from "./pages/review/ReviewOverviewPage";
import ReviewWizard from "./pages/review/ReviewWizard";
import ConfirmEmail from "./pages/settings/ConfirmEmail";
import Spinner from "./components/ui/Spinner";

// Team-only page with the charting library: loaded on demand, not for every student.
const Stats = lazy(() => import("./pages/Stats"));

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      {/* Outside the dashboard layout so the emailed link works when logged out. */}
      <Route path="/settings/confirm-email" element={<ConfirmEmail />} />
      {/* Public: students read what is kept from a statement before they sign up. */}
      <Route path="/faq" element={<Faq />} />
      <Route element={<DashboardLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="reviews" element={<History />} />
        <Route path="reviews/new" element={<NewReview />} />
        <Route path="reviews/:id" element={<ReviewWizard />} />
        <Route path="reviews/:id/overview" element={<ReviewOverviewPage />} />
        <Route path="settings" element={<Settings />} />
        <Route path="pass" element={<Pass />} />
        <Route
          path="stats"
          element={
            <Suspense fallback={<Spinner />}>
              <Stats />
            </Suspense>
          }
        />
        {features.learn && <Route path="learn" element={<Learn />} />}
        {features.news && <Route path="news" element={<News />} />}
        {features.markets && <Route path="markets" element={<Markets />} />}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

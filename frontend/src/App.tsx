import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import AppLayout from "@/components/layout/AppLayout"
import { SandboxProvider, useSandbox } from "@/lib/store"
import LandingPage from "@/pages/LandingPage"
import SignupPage from "@/pages/SignupPage"
import PosPage from "@/pages/PosPage"
import TreasuryPage from "@/pages/TreasuryPage"
import XStocksPage from "@/pages/XStocksPage"
import LendingPage from "@/pages/LendingPage"
import ActivityPage from "@/pages/ActivityPage"

function RequireMerchant() {
  const { merchant } = useSandbox()
  if (!merchant) return <Navigate to="/signup" replace />
  return <AppLayout />
}

export default function App() {
  return (
    <SandboxProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route element={<RequireMerchant />}>
            <Route path="/pos" element={<PosPage />} />
            <Route path="/treasury" element={<TreasuryPage />} />
            <Route path="/xstocks" element={<XStocksPage />} />
            <Route path="/lending" element={<LendingPage />} />
            <Route path="/activity" element={<ActivityPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SandboxProvider>
  )
}

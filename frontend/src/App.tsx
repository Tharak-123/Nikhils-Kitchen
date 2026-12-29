import { Link, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import Landing from "@/pages/Landing";
import Menu from "@/pages/Menu";
import Checkout from "@/pages/Checkout";
import Orders from "@/pages/Orders";
import OrderTrack from "@/pages/OrderTrack";
import AdminDashboard from "@/pages/AdminDashboard";
import DeliveryPortal from "@/pages/DeliveryPortal";
import DeliveryRegister from "@/pages/DeliveryRegister";
import { SignInPage, SignUpPage } from "@/pages/AuthPages";
import { Button } from "@/components/ui/button";
import CustomerNotificationSync from "@/components/CustomerNotificationSync";
import { DeveloperModalProvider } from "@/components/DeveloperSheet";
import Footer from "@/components/Footer";
import { HiluxScrollProvider } from "@/components/HiluxMobileKitchen";
import NavigationHeader from "@/components/NavigationHeader";
import SoundUnlockBanner from "@/components/SoundUnlockBanner";
import { PortalIntroProvider } from "@/components/PortalIntroController";
import { useRealtimeSync } from "@/lib/useRealtimeSync";

function NotFound() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <NavigationHeader />
      <main className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-24 text-center">
        <p className="font-mono text-sm text-primary">404</p>
        <h1 className="font-heading text-3xl font-bold text-foreground">Page not found</h1>
        <p className="text-sm text-muted-foreground">That table isn&apos;t set yet — head back to the menu.</p>
        <Link to="/menu">
          <Button className="rounded-full">Browse menu</Button>
        </Link>
      </main>
    </div>
  );
}

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  useRealtimeSync();
  const location = useLocation();
  const hasPageFooter = location.pathname === "/" || location.pathname.startsWith("/menu");
  const isDeliveryDashboard = location.pathname === "/delivery";

  return (
    <DeveloperModalProvider>
      <HiluxScrollProvider>
        <PortalIntroProvider>
          <SoundUnlockBanner />
          <CustomerNotificationSync />
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0.72, filter: "blur(8px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            >
              <Routes location={location}>
                <Route path="/" element={<Landing />} />
                <Route path="/menu" element={<Menu />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/orders/:orderId" element={<OrderTrack />} />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/kitchen" element={<AdminDashboard />} />
                <Route path="/delivery" element={<DeliveryPortal />} />
                <Route path="/delivery/register" element={<DeliveryRegister />} />
                <Route path="/sign-in/*" element={<SignInPage />} />
                <Route path="/sign-up/*" element={<SignUpPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              {!hasPageFooter && <Footer className={isDeliveryDashboard ? "pb-28" : undefined} />}
            </motion.div>
          </AnimatePresence>
        </PortalIntroProvider>
      </HiluxScrollProvider>
    </DeveloperModalProvider>
  );
}

import { lazy, Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TabBar } from "./components/TabBar";
import { SkeletonList, ErrorState } from "./components/States";
import { Moss } from "./components/Moss";
import { useSettings } from "./state/SettingsContext";
import { useDataStatus } from "./state/DataContext";
import { useOnline } from "./hooks/useOnline";

const Welcome = lazy(() => import("./screens/onboarding/Welcome"));
const Today = lazy(() => import("./screens/today/Today"));
const GardenOverview = lazy(() => import("./screens/garden/GardenOverview"));
const GardenForm = lazy(() => import("./screens/garden/GardenForm"));
const PlantDetail = lazy(() => import("./screens/plant/PlantDetail"));
const PlantForm = lazy(() => import("./screens/plant/PlantForm"));
const JournalEntryForm = lazy(() => import("./screens/plant/JournalEntryForm"));
const Profile = lazy(() => import("./screens/profile/Profile"));
const Settings = lazy(() => import("./screens/profile/Settings"));
const NotFound = lazy(() => import("./screens/profile/NotFound"));
const Paywall = lazy(() => import("./screens/premium/Paywall"));
const ScanHub = lazy(() => import("./screens/scan/ScanHub"));
const ScanFlow = lazy(() => import("./screens/scan/ScanFlow"));
const LightMeter = lazy(() => import("./screens/scan/LightMeter"));
const ScanHistory = lazy(() => import("./screens/scan/ScanHistory"));
const Demo = lazy(() => import("./screens/demo/Demo"));
const MossChat = lazy(() => import("./screens/moss/MossChat"));
const ChatHistory = lazy(() => import("./screens/moss/ChatHistory"));
const Search = lazy(() => import("./screens/search/Search"));
const Wishlist = lazy(() => import("./screens/wishlist/Wishlist"));
const Memories = lazy(() => import("./screens/memories/Memories"));
const MemoryDetail = lazy(() => import("./screens/memories/MemoryDetail"));

/** Routes where the tab bar is hidden (SPEC 2.1): onboarding, capture, paywall. */
function hidesTabBar(path: string): boolean {
  if (path === "/welcome" || path === "/premium") return true;
  return /^\/scan\/(identify|diagnose|weed|water|toxicity)$/.test(path);
}

function Shell() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const data = useDataStatus();
  const online = useOnline();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (data.error) {
    return (
      <div className="app app--bare">
        <ErrorState message={t("errors.storage")} onRetry={() => window.location.reload()} />
      </div>
    );
  }
  if (!data.ready) {
    return (
      <div className="splash" role="status" aria-label={t("common.loading")}>
        <Moss mood="thinking" size={120} decorative />
      </div>
    );
  }
  if (!settings.onboardingCompleted && pathname !== "/welcome" && pathname !== "/demo") {
    return <Navigate to="/welcome" replace />;
  }
  const bare = hidesTabBar(pathname);
  return (
    <div className={"app" + (bare ? " app--bare" : "")}>
      <a href="#main" className="skip-link">
        {t("common.skipToContent")}
      </a>
      {!online && (
        <div className="offline-banner" role="status">
          {t("common.offline")}
        </div>
      )}
      <main id="main" className="app__main" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="page" style={{ paddingTop: 80 }}>
              <SkeletonList rows={3} />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      {!bare && <TabBar />}
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/" element={<Today />} />
        <Route path="/garden" element={<GardenOverview />} />
        <Route path="/garden/new" element={<GardenForm />} />
        <Route path="/garden/:gardenId" element={<GardenOverview />} />
        <Route path="/garden/:gardenId/edit" element={<GardenForm />} />
        <Route path="/plant/new" element={<PlantForm />} />
        <Route path="/plant/:plantId" element={<PlantDetail />} />
        <Route path="/plant/:plantId/edit" element={<PlantForm />} />
        <Route path="/plant/:plantId/journal/new" element={<JournalEntryForm />} />
        <Route path="/scan" element={<ScanHub />} />
        <Route path="/scan/light" element={<LightMeter />} />
        <Route path="/scan/history" element={<ScanHistory />} />
        <Route path="/scan/:mode" element={<ScanFlow />} />
        <Route path="/demo" element={<Demo />} />
        <Route path="/moss" element={<MossChat />} />
        <Route path="/moss/history" element={<ChatHistory />} />
        <Route path="/moss/:threadId" element={<MossChat />} />
        <Route path="/search" element={<Search />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/memories" element={<Memories />} />
        <Route path="/memories/:memoryId" element={<MemoryDetail />} />
        <Route path="/premium" element={<Paywall />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

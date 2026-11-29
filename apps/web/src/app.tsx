import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { PageSkeleton } from "@/components/states";
import { MarketPage } from "@/pages/market";

// The market dashboard ships in the entry chunk; every other screen is split
// so the charting library is not downloaded until a chart is actually opened.
const AssetDetailPage = lazy(() =>
  import("@/pages/asset-detail").then((module) => ({ default: module.AssetDetailPage })),
);
const DiamondPage = lazy(() =>
  import("@/pages/diamond").then((module) => ({ default: module.DiamondPage })),
);
const ConverterPage = lazy(() =>
  import("@/pages/converter").then((module) => ({ default: module.ConverterPage })),
);
const AlarmsPage = lazy(() =>
  import("@/pages/alarms").then((module) => ({ default: module.AlarmsPage })),
);
const WatchlistPage = lazy(() =>
  import("@/pages/watchlist").then((module) => ({ default: module.WatchlistPage })),
);
const ComparePage = lazy(() =>
  import("@/pages/compare").then((module) => ({ default: module.ComparePage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/settings").then((module) => ({ default: module.SettingsPage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/not-found").then((module) => ({ default: module.NotFoundPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 20_000,
      refetchOnWindowFocus: true,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<MarketPage />} />
            <Route
              path="asset/:assetId"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <AssetDetailPage />
                </Suspense>
              }
            />
            <Route
              path="diamond"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <DiamondPage />
                </Suspense>
              }
            />
            <Route
              path="converter"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <ConverterPage />
                </Suspense>
              }
            />
            <Route
              path="alarms"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <AlarmsPage />
                </Suspense>
              }
            />
            <Route
              path="watchlist"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <WatchlistPage />
                </Suspense>
              }
            />
            <Route
              path="compare"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <ComparePage />
                </Suspense>
              }
            />
            <Route
              path="settings"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <SettingsPage />
                </Suspense>
              }
            />
            <Route
              path="*"
              element={
                <Suspense fallback={<PageSkeleton />}>
                  <NotFoundPage />
                </Suspense>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

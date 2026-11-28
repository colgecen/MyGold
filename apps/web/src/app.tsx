import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { MarketPage } from "@/pages/market";
import { AssetDetailPage } from "@/pages/asset-detail";
import { DiamondPage } from "@/pages/diamond";
import { ConverterPage } from "@/pages/converter";
import { AlarmsPage } from "@/pages/alarms";
import { WatchlistPage } from "@/pages/watchlist";
import { ComparePage } from "@/pages/compare";
import { SettingsPage } from "@/pages/settings";
import { NotFoundPage } from "@/pages/not-found";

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
            <Route path="asset/:assetId" element={<AssetDetailPage />} />
            <Route path="diamond" element={<DiamondPage />} />
            <Route path="converter" element={<ConverterPage />} />
            <Route path="alarms" element={<AlarmsPage />} />
            <Route path="watchlist" element={<WatchlistPage />} />
            <Route path="compare" element={<ComparePage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

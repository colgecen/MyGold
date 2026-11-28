import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app";
import { marketSocket } from "@/lib/market-feed";
import { useSettingsStore } from "@/stores/settings";
import "@/i18n";
import "@/index.css";

const initial = useSettingsStore.getState();
document.documentElement.dataset.theme = initial.theme;
document.documentElement.lang = initial.locale;

const container = document.getElementById("root");
if (!container) throw new Error("Root element #root is missing from index.html.");

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

marketSocket.connect();

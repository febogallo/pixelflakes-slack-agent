import { BrowserRouter } from "react-router-dom";
import { SettingsProvider } from "./state/SettingsContext";
import { ToastProvider } from "./state/ToastContext";
import { DataProvider } from "./state/DataContext";
import { CelebrationProvider } from "./state/CelebrationContext";
import { AppRoutes } from "./routes";

export function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <ToastProvider>
          <DataProvider>
            <CelebrationProvider>
              <AppRoutes />
            </CelebrationProvider>
          </DataProvider>
        </ToastProvider>
      </BrowserRouter>
    </SettingsProvider>
  );
}

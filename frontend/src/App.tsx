import React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { BanBannerProvider } from "./auth/BanBannerContext";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { ToastContainer } from "./components/common/ToastContainer";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./contexts/ToastContext";
import { queryClient } from "./lib/queryClient";
import { AppRoutes } from "./routes/AppRoutes";
import "./styles.css";
import "./App.css";

export const App: React.FC = () => {
  return (
    <ErrorBoundary fallbackTitle="Application Error">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <BanBannerProvider>
              <AuthProvider>
                <BrowserRouter>
                  <AppRoutes />
                  <ToastContainer />
                </BrowserRouter>
              </AuthProvider>
            </BanBannerProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;

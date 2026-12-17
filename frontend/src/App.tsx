import React from "react";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { BanBannerProvider } from "./auth/BanBannerContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AppRoutes } from "./routes/AppRoutes";
import "./styles.css";
import "./App.css";

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <BanBannerProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </BanBannerProvider>
    </ThemeProvider>
  );
};

export default App;

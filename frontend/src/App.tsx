import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { SalesLogPage } from "./pages/SalesLogPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SalesLogPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

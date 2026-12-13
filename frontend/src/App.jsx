
import { useState, useEffect } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import AuthProvider from "./context/AuthContext";
import { useAuth } from "./context/useAuth";

import Dashboard from "./pages/Dashboard";
import Detection from "./pages/Detection";
import History from "./pages/History";
import Reports from "./pages/Reports";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";

import {
  getDetections,
  deleteDetection,
} from "./services/detectionService";

import "./styles/global.css";
import "./styles/auth.css";

function AppRoutes() {
  const { user } = useAuth();
  const userId = user?.id;

  const [records, setRecords] = useState([]);
  const [loadingData, setLoadingData] = useState(
    Boolean(userId)
  );
  const [dataError, setDataError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    async function loadData() {
      try {
        setLoadingData(true);
        setDataError("");

        const data = await getDetections(userId);

        if (!cancelled) {
          setRecords(data);
        }
      } catch (err) {
        if (!cancelled) {
          setDataError(
            err.message || "Gagal mengambil data."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingData(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [userId, reload]);

  async function handleDelete(id) {
    try {
      await deleteDetection(id, userId);

      setRecords((previous) =>
        previous.filter((item) => item.id !== id)
      );

      return true;
    } catch (err) {
      window.alert(
        err.message || "Gagal menghapus data."
      );

      return false;
    }
  }

  function renderDataPage(component) {
    if (loadingData) {
      return (
        <div className="content-card database-state">
          <div className="auth-loading-circle" />
          <p>Memuat data deteksi...</p>
        </div>
      );
    }

    if (dataError) {
      return (
        <div className="content-card database-state">
          <h3>Gagal Memuat Data</h3>

          <p>{dataError}</p>

          <button
            className="export-button"
            onClick={() =>
              setReload((previous) => previous + 1)
            }
          >
            Coba Lagi
          </button>
        </div>
      );
    }

    return component;
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={<Login />}
      />

      <Route
        path="/register"
        element={<Register />}
      />

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route
            index
            element={renderDataPage(
              <Dashboard records={records} />
            )}
          />

          <Route
            path="/detection"
            element={
              <Detection
                onSaved={() =>
                  setReload((previous) => previous + 1)
                }
              />
            }
/>
          <Route
            path="/history"
            element={renderDataPage(
              <History
                records={records}
                onDelete={handleDelete}
              />
            )}
          />

          <Route
            path="/reports"
            element={renderDataPage(
              <Reports records={records} />
            )}
          />

          <Route
            path="/profile"
            element={<Profile />}
          />
        </Route>
      </Route>

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}

function SessionRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-loading-screen">
        <div className="auth-loading-circle" />
        <h3>OrangeSort AI</h3>
        <p>Memuat sesi pengguna...</p>
      </div>
    );
  }

  return (
    <AppRoutes
      key={user ? user.id : "guest"}
    />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SessionRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

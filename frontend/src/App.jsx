import { useState, useEffect } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { supabase } from "./lib/supabaseClient";
import MainLayout from "./layouts/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import AuthProvider from "./context/AuthContext";
import { useAuth } from "./context/useAuth";

import Dashboard from "./pages/Dashboard";
import Detection from "./pages/Detection";
import Evaluation from "./pages/Evaluation";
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

  const [live, setLive] = useState("Menghubungkan…");

  // Ambil ulang melalui kueri riwayat yang sama agar format dan filter pengguna
  // konsisten. Gabungkan notifikasi dari satu foto yang berisi beberapa jeruk.
  useEffect(() => {
    if (!userId) return;

    let active = true;
    let timer;
    function refreshSoon() {
      if (!active || timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (active) setReload((n) => n + 1);
      }, 350);
    }

    const source = {
      schema: "public",
      table: "detections",
      filter: `user_id=eq.${userId}`,
    };
    const channel = supabase
      .channel(`orangesort-detections-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { ...source, event: "INSERT" }, refreshSoon)
      .on("postgres_changes", { ...source, event: "UPDATE" }, refreshSoon)
      .subscribe((status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          setLive("Realtime terhubung");
          // Ambil juga perubahan selama koneksi terputus atau saat login.
          refreshSoon();
        } else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) {
          setLive("Realtime terputus");
        }
      });

    function refreshVisible() {
      if (document.visibilityState === "visible") refreshSoon();
    }
    document.addEventListener("visibilitychange", refreshVisible);
    window.addEventListener("online", refreshSoon);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
      window.removeEventListener("online", refreshSoon);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    async function loadData() {
      try {
        // Saat sinkronisasi, pertahankan halaman, filter, dan detail yang terbuka.

        const data = await getDetections(userId);

        if (!cancelled) {
          setRecords(data);
          setDataError("");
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

      setReload((n) => n + 1);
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

    return (
      <>
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "flex-end",
          flexWrap: "wrap", gap: 12, marginBottom: 14, fontSize: 13,
        }}>
          <span role="status" style={{
            color: live === "Realtime terhubung" ? "#166534" : "#92400e",
          }}>
            {live}
          </span>
          <button
            type="button"
            className="text-link"
            style={{ background: "transparent", border: 0, cursor: "pointer" }}
            onClick={() => {
              setLoadingData(true);
              setReload((n) => n + 1);
            }}
          >
            Muat ulang data
          </button>
        </div>
        {component}
      </>
    );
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
                records={records}
                loadingData={loadingData}
                dataError={dataError}
                onSaved={() => {
                  setLoadingData(true);
                  setReload((previous) => previous + 1);
                }}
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
            path="/pengujian"
            element={<Evaluation key={userId} userId={userId} />}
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

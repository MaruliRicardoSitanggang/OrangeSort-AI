
import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  LogIn,
  LoaderCircle,
} from "lucide-react";

import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/useAuth";

export default function Login() {
  const { user, login } = useAuth();

  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function submit(event) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      await login(email, password);
      setPassword("");
    } catch (err) {
      if (err.code === "invalid_credentials") {
        setError("Email atau kata sandi salah.");
      } else if (err.code === "email_not_confirmed") {
        setError(
          "Silakan verifikasi email terlebih dahulu."
        );
      } else {
        setError(
          err.message || "Gagal masuk. Silakan coba kembali."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <span className="auth-kicker">
        SELAMAT DATANG
      </span>

      <h2>Masuk ke Akun Anda</h2>

      <p className="auth-intro">
        Masuk untuk mengakses dashboard dan mengelola
        hasil deteksi kualitas buah jeruk.
      </p>

      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="login-email">
          Alamat Email
        </label>

        <input
          id="login-email"
          type="email"
          placeholder="Masukkan alamat email"
          value={email}
          autoComplete="email"
          onChange={(e) => setEmail(e.target.value)}
          disabled={loading}
          required
        />

        <label htmlFor="login-password">
          Kata Sandi
        </label>

        <div className="auth-password">
          <input
            id="login-password"
            type={show ? "text" : "password"}
            placeholder="Masukkan kata sandi"
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            required
          />

          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={
              show
                ? "Sembunyikan kata sandi"
                : "Tampilkan kata sandi"
            }
          >
            {show ? (
              <EyeOff size={20} />
            ) : (
              <Eye size={20} />
            )}
          </button>
        </div>

        {error && (
          <div className="auth-error-box" role="alert">
            {error}
          </div>
        )}

        <button
          className="auth-submit"
          type="submit"
          disabled={loading}
        >
          {loading ? (
            <>
              <LoaderCircle
                size={19}
                className="auth-spinner"
              />
              Memproses...
            </>
          ) : (
            <>
              <LogIn size={19} />
              Masuk
            </>
          )}
        </button>
      </form>

      <p className="auth-switch">
        Belum memiliki akun?{" "}
        <Link to="/register">
          Daftar sekarang
        </Link>
      </p>
    </AuthLayout>
  );
}

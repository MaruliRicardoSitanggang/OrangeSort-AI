
import { useState } from "react";
import { Link, Navigate } from "react-router-dom";

import {
  Eye,
  EyeOff,
  UserPlus,
  LoaderCircle,
  MailCheck,
} from "lucide-react";

import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/useAuth";

export default function Register() {
  const { user, register } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
  });

  const [show, setShow] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const change = (key) => (event) => {
    setForm((previous) => ({
      ...previous,
      [key]: event.target.value,
    }));

    setError("");
  };

  async function submit(event) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setSuccess("");

    if (form.name.trim().length < 2) {
      setError("Nama lengkap minimal 2 karakter.");
      return;
    }

    if (form.password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }

    if (form.password !== form.confirm) {
      setError("Konfirmasi kata sandi tidak sesuai.");
      return;
    }

    setLoading(true);

    try {
      const data = await register(
        form.name,
        form.email,
        form.password
      );

      if (!data.session) {
        setSuccess(
          "Jika pendaftaran berhasil, tautan verifikasi akan dikirim ke email Anda. Silakan periksa kotak masuk atau folder spam."
        );
      }

      setForm({
        name: "",
        email: "",
        password: "",
        confirm: "",
      });
    } catch (err) {
      if (err.code === "user_already_exists") {
        setError("Email tersebut sudah terdaftar.");
      } else if (
        err.code === "over_email_send_rate_limit"
      ) {
        setError(
          "Batas pengiriman email tercapai. Silakan coba kembali nanti."
        );
      } else if (
        err.code === "email_address_not_authorized"
      ) {
        setError(
          "Alamat email belum diizinkan oleh layanan email Supabase."
        );
      } else if (err.code === "weak_password") {
        setError("Gunakan kata sandi yang lebih kuat.");
      } else {
        setError(
          err.message || "Pendaftaran akun gagal."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <span className="auth-kicker">
        MULAI SEKARANG
      </span>

      <h2>Buat Akun Baru</h2>

      <p className="auth-intro">
        Bergabung dengan OrangeSort AI dan mulai
        mengelola kualitas buah jeruk secara digital.
      </p>

      {success ? (
        <div className="auth-success-box" role="status">
          <MailCheck size={42} />

          <h3>Periksa Email Anda</h3>

          <p>{success}</p>

          <Link
            to="/login"
            className="auth-submit"
          >
            Kembali ke Login
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="register-name">
            Nama Lengkap
          </label>

          <input
            id="register-name"
            type="text"
            value={form.name}
            onChange={change("name")}
            placeholder="Masukkan nama lengkap"
            autoComplete="name"
            minLength={2}
            maxLength={80}
            disabled={loading}
            required
          />

          <label htmlFor="register-email">
            Alamat Email
          </label>

          <input
            id="register-email"
            type="email"
            value={form.email}
            onChange={change("email")}
            placeholder="Masukkan alamat email"
            autoComplete="email"
            disabled={loading}
            required
          />

          <label htmlFor="register-password">
            Kata Sandi
          </label>

          <div className="auth-password">
            <input
              id="register-password"
              type={show ? "text" : "password"}
              value={form.password}
              onChange={change("password")}
              placeholder="Minimal 8 karakter"
              autoComplete="new-password"
              minLength={8}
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

          <label htmlFor="register-confirm">
            Konfirmasi Kata Sandi
          </label>

          <div className="auth-password">
            <input
              id="register-confirm"
              type={
                showConfirm ? "text" : "password"
              }
              value={form.confirm}
              onChange={change("confirm")}
              placeholder="Masukkan kembali kata sandi"
              autoComplete="new-password"
              minLength={8}
              disabled={loading}
              required
            />

            <button
              type="button"
              onClick={() =>
                setShowConfirm(!showConfirm)
              }
              aria-label={
                showConfirm
                  ? "Sembunyikan konfirmasi kata sandi"
                  : "Tampilkan konfirmasi kata sandi"
              }
            >
              {showConfirm ? (
                <EyeOff size={20} />
              ) : (
                <Eye size={20} />
              )}
            </button>
          </div>

          {error && (
            <div
              className="auth-error-box"
              role="alert"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle
                  size={19}
                  className="auth-spinner"
                />
                Mendaftarkan akun...
              </>
            ) : (
              <>
                <UserPlus size={19} />
                Daftar
              </>
            )}
          </button>
        </form>
      )}

      <p className="auth-switch">
        Sudah memiliki akun?{" "}
        <Link to="/login">Masuk</Link>
      </p>
    </AuthLayout>
  );
}

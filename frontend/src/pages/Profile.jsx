
import {
  UserCircle,
  LogOut,
  ShieldCheck,
  Mail,
  CalendarDays,
} from "lucide-react";

import { useAuth } from "../context/useAuth";

export default function Profile() {
  const { user, logout } = useAuth();

  if (!user) return null;

  const registeredDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString(
        "id-ID",
        {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Jakarta",
        }
      )
    : "-";

  return (
    <div className="profile-page">
      <div className="page-heading">
        <span className="eyebrow">MY ACCOUNT</span>

        <h1>Profil Pengguna</h1>

        <p>
          Kelola informasi akun OrangeSort AI Anda.
        </p>
      </div>

      <section className="content-card profile-card">
        <div className="profile-intro">
          <UserCircle size={64} />

          <div>
            <h3>{user.name}</h3>
            <p>{user.email}</p>
          </div>
        </div>

        <div className="detail-grid">
          <div>
            <p>Nama Lengkap</p>
            <strong>{user.name}</strong>
          </div>

          <div>
            <p>
              <Mail size={15} /> Alamat Email
            </p>

            <strong>{user.email}</strong>
          </div>

          <div>
            <p>
              <ShieldCheck size={15} />
              {" "}Status Email
            </p>

            <strong>
              {user.emailConfirmedAt
                ? "Terverifikasi"
                : "Belum terverifikasi"}
            </strong>
          </div>

          <div>
            <p>
              <CalendarDays size={15} />
              {" "}Tanggal Bergabung
            </p>

            <strong>{registeredDate}</strong>
          </div>
        </div>

        <button
          className="auth-logout"
          type="button"
          onClick={logout}
        >
          <LogOut size={18} />
          Keluar dari Akun
        </button>
      </section>
    </div>
  );
}


import { UserCircle, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <div>
        <strong>OrangeSort AI</strong>

        <p>
          Fruit Quality Management System
        </p>
      </div>

      <div className="navbar-profile">
        <Link
          to="/profile"
          className="navbar-user"
          aria-label="Buka profil"
        >
          <UserCircle size={30} />
          <span>{user.name}</span>
        </Link>

        <button
          type="button"
          className="auth-logout navbar-logout"
          onClick={logout}
          aria-label="Keluar"
          title="Keluar"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}

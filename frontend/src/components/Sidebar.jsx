import {
  Citrus,
  LayoutDashboard,
  ClipboardCheck,
  ScanLine,
  History,
  ChartNoAxesCombined,
  Cloud
} from "lucide-react";

import { NavLink } from "react-router-dom";

const menus = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Deteksi AI", path: "/detection", icon: ScanLine },
  { name: "Riwayat Deteksi", path: "/history", icon: History },
  { name: "Pengujian Sistem", path: "/pengujian", icon: ClipboardCheck },
  { name: "Statistik & Laporan", path: "/reports", icon: ChartNoAxesCombined },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <Citrus size={36} color="#fb923c" />
        <div>
          <h2>OrangeSort AI</h2>
          <small>Smart Fruit Inspection</small>
        </div>
      </div>

      <p className="menu-label">WORKSPACE</p>

      <nav className="navigation">
        {menus.map(({ name, path, icon: Icon }) => (
          <NavLink
            key={path}
            aria-label={name}
            title={name}
            to={path}
            end={path === "/"}
            className={({ isActive }) =>
              `nav-item ${isActive ? "active" : ""}`
            }
          >
            <Icon size={20} />
            <span>{name}</span>
          </NavLink>
        ))}
      </nav>

      <div className="cloud-status">
        <Cloud size={22} />
        <div>
          <strong>Cloud Computing</strong>
          <small>Mode pengembangan</small>
        </div>
      </div>
    </aside>
  );
}

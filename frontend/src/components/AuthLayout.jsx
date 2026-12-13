
import {
  Citrus,
  ScanLine,
  Cloud,
  ChartNoAxesCombined,
} from "lucide-react";

export default function AuthLayout({ children }) {
  return (
    <main className="auth-shell">
      <aside className="auth-visual">
        <div className="auth-brand">
          <Citrus size={38} />
          <span>OrangeSort AI</span>
        </div>

        <div className="auth-hero">
          <span className="auth-kicker">
            SMART FRUIT INSPECTION
          </span>

          <h1>
            Kualitas jeruk, lebih mudah dikenali.
          </h1>

          <p>
            Sistem penyortiran digital berbasis AI
            dan Cloud Computing.
          </p>

          <div
            className="auth-fruit-art"
            aria-hidden="true"
          >
            <div className="auth-fruit green" />
            <div className="auth-fruit orange" />
            <div className="auth-fruit small" />

            <div className="auth-scan">
              <span>ORANGESORT / AI</span>
            </div>
          </div>
        </div>

        <div className="auth-features">
          <span>
            <ScanLine size={17} /> YOLOv8n
          </span>

          <span>
            <Cloud size={17} /> Cloud
          </span>

          <span>
            <ChartNoAxesCombined size={17} /> Analytics
          </span>
        </div>
      </aside>

      <section className="auth-form-side">
        <div className="auth-form-card">
          <div className="auth-mobile-brand">
            <Citrus size={26} /> OrangeSort AI
          </div>

          {children}

          <p className="auth-footer">
            OrangeSort AI - Proyek Cloud Computing
          </p>
        </div>
      </section>
    </main>
  );
}

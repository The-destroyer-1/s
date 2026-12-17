import Link from "next/link";
import LogoutButton from "./logout-button";

export default function RegistryLayout({
  title,
  eyebrow,
  description,
  children,
}: {
  title: string;
  eyebrow: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="registry-brand" href="/">
          <span className="brand-mark">S</span>
          <span>
            <span className="brand-name">SALINKA</span>
            <span className="brand-caption">TRANSPORT ERP</span>
          </span>
        </Link>
        <div className="nav-heading">WORKSPACE</div>
        <nav className="navigation" aria-label="Main navigation">
          <Link className="nav-item" href="/">Overview</Link>
          <Link className="nav-item" href="/reports">Reports</Link>
          <Link className="nav-item" href="/drivers">Drivers</Link>
          <Link className="nav-item" href="/trips">Trips</Link>
          <Link className="nav-item" href="/invoices">Trip invoices</Link>
          <Link className="nav-item" href="/bills">Bills</Link>
          <Link className="nav-item" href="/fleet">Trucks &amp; trailers</Link>
          <Link className="nav-item" href="/catalog">Suppliers, clients &amp; parts</Link>
          <Link className="nav-item" href="/stock">Parts purchasing &amp; FIFO</Link>
          <Link className="nav-item" href="/settings/data">Database &amp; backups</Link>
          <Link className="nav-item" href="/">Overview &amp; Petty Cash</Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-status"><span className="status-dot" />Workspace ready</div>
        </div>
      </aside>
      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <Link href="/">Workspace</Link>
            <span className="breadcrumb-slash">/</span>
            <strong>{title}</strong>
          </div>
          <div className="registry-topbar-actions">
            <Link className="registry-home-link" href="/">Back to overview</Link>
            <LogoutButton />
          </div>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">{eyebrow}</div>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

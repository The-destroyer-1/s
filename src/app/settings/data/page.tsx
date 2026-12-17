"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import Link from "next/link";

export default function DataSettingsPage() {
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    setBackupFile(event.target.files?.[0] ?? null);
    setConfirmed(false);
    setError("");
    setNotice("");
  }

  async function restoreBackup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!backupFile || !confirmed) return;

    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const contents = await backupFile.text();
      const response = await fetch("/api/database", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...JSON.parse(contents), replaceExisting: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not restore this backup.");
      setNotice(result.message ?? "Database restored successfully.");
      setBackupFile(null);
      setConfirmed(false);
      formElement.reset();
    } catch (restoreError) {
      setError(
        restoreError instanceof Error
          ? restoreError.message
          : "Could not restore this backup.",
      );
    } finally {
      setBusy(false);
    }
  }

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
          <Link className="nav-item" href="/drivers">Drivers</Link>
          <Link className="nav-item" href="/trips">Trips</Link>
          <Link className="nav-item" href="/fleet">Trucks &amp; trailers</Link>
          <Link className="nav-item" href="/catalog">Suppliers, clients &amp; parts</Link>
          <Link className="nav-item" href="/stock">Parts purchasing &amp; FIFO</Link>
          <Link className="nav-item nav-item-active" href="/settings/data">Database &amp; backups</Link>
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
            <strong>Database &amp; backups</strong>
          </div>
          <Link className="registry-home-link" href="/">Back to overview</Link>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">SYSTEM / DATA MANAGEMENT</div>
              <h1>Database &amp; backups</h1>
              <p>Download a complete copy of your records or restore from a Salinka backup.</p>
            </div>
          </div>

          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {notice && <div className="alert alert-success" role="status">{notice}</div>}

          <section className="data-tool-grid" aria-label="Database tools">
            <article className="data-tool-card">
              <div className="data-tool-icon">↓</div>
              <div className="eyebrow">BACKUP</div>
              <h2>Export database</h2>
              <p>Download every register and transaction as a versioned JSON backup file.</p>
              <a className="button button-primary" href="/api/database">
                Download backup
              </a>
            </article>

            <article className="data-tool-card">
              <div className="data-tool-icon">↑</div>
              <div className="eyebrow">RESTORE</div>
              <h2>Import database</h2>
              <p>Restore all records from a Salinka JSON backup. This replaces the current data.</p>
              <form className="backup-form" onSubmit={restoreBackup}>
                <label className="field">
                  <span>Backup file</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    required
                    onChange={chooseFile}
                  />
                </label>
                <label className="backup-confirm">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                    disabled={!backupFile || busy}
                  />
                  <span>I understand this will replace all current database records.</span>
                </label>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={!backupFile || !confirmed || busy}
                >
                  {busy ? "Restoring…" : "Restore backup"}
                </button>
              </form>
            </article>
          </section>

          <div className="backup-note">
            <strong>Important</strong>
            <p>Keep exported files somewhere secure. Restores replace existing records and are only supported for backups exported by this version of Salinka.</p>
          </div>
        </div>
      </main>
    </div>
  );
}

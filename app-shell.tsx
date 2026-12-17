"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import DeleteRecordButton from "./delete-record-button";
import LogoutButton from "./logout-button";

type Owner = {
  id: string;
  name: string;
};

type PettyCashEntry = {
  id: string;
  date: string;
  category: string;
  payee: string;
  amount: string;
  paymentMethod: string;
  reference: string | null;
  invoiceNumber: string | null;
  description: string | null;
  signedBy: string | null;
  owner: Owner;
};

type Tab = "Overview" | "Petty Cash";
type PettyCashView = "Expenses" | "Invoices";

const money = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  maximumFractionDigits: 2,
});

function Icon({
  name,
  size = 18,
}: {
  name: string;
  size?: number;
}) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18M16 15h.01" /><path d="M6 5V4a2 2 0 0 1 2-2h10" /></>,
    truck: <><path d="M10 17h4V5H2v12h3" /><path d="M14 9h4l4 4v4h-3" /><circle cx="7.5" cy="17.5" r="2.5" /><circle cx="16.5" cy="17.5" r="2.5" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [owners, setOwners] = useState<Owner[]>([]);
  const [entries, setEntries] = useState<PettyCashEntry[]>([]);
  const [pettyCashView, setPettyCashView] = useState<PettyCashView>("Expenses");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: "Other cash",
    payee: "",
    amount: "",
    paymentMethod: "Cash",
    reference: "",
    invoiceNumber: "",
    description: "",
    signedBy: "",
  });

  useEffect(() => {
    let active = true;

    async function fetchRecords() {
      try {
        const [ownersResponse, entriesResponse] = await Promise.all([
          fetch("/api/owners"),
          fetch("/api/petty-cash"),
        ]);

        if (!ownersResponse.ok) {
          const payload = await ownersResponse.json();
          throw new Error(payload.error ?? "Unable to load records.");
        }

        const ownerRows = await ownersResponse.json() as Owner[];
        if (active) {
          setOwners(ownerRows);
        }

        if (!entriesResponse.ok) {
          const payload = await entriesResponse.json();
          throw new Error(payload.error ?? "Unable to load petty cash records.");
        }

        const entryRows = await entriesResponse.json() as PettyCashEntry[];
        if (active) {
          setEntries(entryRows);
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load records.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchRecords();
    return () => {
      active = false;
    };
  }, []);

  const monthEntries = useMemo(() => {
    const now = new Date();
    return entries.filter((entry) => {
      const date = new Date(entry.date);
      return (
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth()
      );
    });
  }, [entries]);

  const monthTotal = monthEntries.reduce(
    (total, entry) => total + Number(entry.amount),
    0,
  );

  const viewEntries = pettyCashView === "Invoices"
    ? entries.filter((entry) => entry.invoiceNumber)
    : entries;
  const filteredEntries = viewEntries.filter((entry) => {
    const search = query.trim().toLowerCase();
    return (
      !search ||
      entry.payee.toLowerCase().includes(search) ||
      entry.category.toLowerCase().includes(search) ||
      (entry.signedBy ?? "").toLowerCase().includes(search) ||
      (entry.invoiceNumber ?? "").toLowerCase().includes(search) ||
      (entry.reference ?? "").toLowerCase().includes(search) ||
      (entry.description ?? "").toLowerCase().includes(search)
    );
  });

  async function submitExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!owners[0]) {
      setError("Samih is not in the database yet. Run the database seed first.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/petty-cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, ownerId: owners[0].id }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Could not save this expense.");
      }
      setEntries((current) => [payload, ...current]);
      setForm({
        date: new Date().toISOString().slice(0, 10),
        category: "Other cash",
        payee: "",
        amount: "",
        paymentMethod: "Cash",
        reference: "",
        invoiceNumber: "",
        description: "",
        signedBy: "",
      });
      setShowForm(false);
      setNotice("Petty cash expense recorded.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save this expense.",
      );
    } finally {
      setSaving(false);
    }
  }

  function expenseDeleted(id: string) {
    setEntries((current) => current.filter((entry) => entry.id !== id));
    setNotice("Petty cash record deleted.");
  }

  const navigation: { name: Tab; icon: string }[] = [
    { name: "Overview", icon: "grid" },
    { name: "Petty Cash", icon: "wallet" },
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">S</div>
          <div>
            <div className="brand-name">SALINKA</div>
            <div className="brand-caption">TRANSPORT ERP</div>
          </div>
          <button
            className="icon-button mobile-close"
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="nav-heading">WORKSPACE</div>
        <nav className="navigation" aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              key={item.name}
              type="button"
              className={`nav-item ${activeTab === item.name ? "nav-item-active" : ""}`}
              onClick={() => {
                setActiveTab(item.name);
                setMobileNavOpen(false);
                setNotice("");
              }}
            >
              <Icon name={item.icon} />
              <span>{item.name}</span>
              {item.name === "Petty Cash" && (
                <span className="nav-indicator" aria-hidden="true" />
              )}
            </button>
          ))}
          <a className="nav-item nav-route-link" href="/reports">Reports</a>
          <a className="nav-item nav-route-link" href="/drivers">Drivers</a>
          <a className="nav-item nav-route-link" href="/trips">Trips</a>
          <a className="nav-item nav-route-link" href="/invoices">Trip invoices</a>
          <a className="nav-item nav-route-link" href="/bills">Bills</a>
          <a className="nav-item nav-route-link" href="/fleet">Trucks &amp; trailers</a>
          <a className="nav-item nav-route-link" href="/catalog">Suppliers, clients &amp; parts</a>
          <a className="nav-item nav-route-link" href="/stock">Parts purchasing &amp; FIFO</a>
          <a className="nav-item nav-route-link" href="/settings/data">Database &amp; backups</a>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <span className="status-dot" />
            <span>Workspace ready</span>
          </div>
          <div className="user-profile">
            <div className="avatar">SA</div>
            <div className="profile-copy">
              <strong>Administrator</strong>
              <span>System admin</span>
            </div>
            <span className="profile-menu">···</span>
          </div>
        </div>
      </aside>

      {mobileNavOpen && (
        <button
          className="nav-scrim"
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileNavOpen(true)}
            >
              <Icon name="menu" />
            </button>
            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="breadcrumb-slash">/</span>
              <strong>{activeTab}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <span className="today-label">
              <Icon name="calendar" size={16} />
              {new Intl.DateTimeFormat("en-KE", {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              }).format(new Date())}
            </span>
            <div className="topbar-avatar">SA</div>
            <LogoutButton />
          </div>
        </header>

        <div className="page-content">
          {activeTab === "Overview" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">OVERVIEW</div>
                  <h1>Good morning, Admin</h1>
                  <p>Here&apos;s what&apos;s happening with your business today.</p>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setActiveTab("Petty Cash");
                    setShowForm(true);
                  }}
                >
                  <Icon name="plus" size={17} />
                  Record expense
                </button>
              </div>

              {error && <div className="alert alert-error">{error}</div>}
              {notice && <div className="alert alert-success">{notice}</div>}

              <section className="stat-grid cash-stat-grid" aria-label="Business summary">
                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Petty cash this month</span>
                    <span className="stat-icon stat-icon-orange"><Icon name="wallet" /></span>
                  </div>
                  <div className="stat-value stat-value-currency">{loading ? "—" : money.format(monthTotal)}</div>
                  <div className="stat-foot"><span className="stat-neutral">{monthEntries.length} entries</span> recorded</div>
                </article>
                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Recent expenses</span>
                    <span className="stat-icon stat-icon-green"><Icon name="arrow" /></span>
                  </div>
                  <div className="stat-value">{loading ? "—" : entries.length}</div>
                  <div className="stat-foot"><span className="stat-neutral">Latest</span> petty cash records</div>
                </article>
              </section>

              <div className="section-title-row">
                <div>
                  <h2>Recent petty cash</h2>
                  <p>Your latest cash expenses at a glance.</p>
                </div>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setActiveTab("Petty Cash")}
                >
                  View all <span aria-hidden="true">→</span>
                </button>
              </div>
              <ExpenseTable
                entries={entries.slice(0, 5)}
                loading={loading}
                emptyText="No petty cash expenses yet."
                onDeleted={expenseDeleted}
                onError={setError}
              />
            </>
          )}

          {activeTab === "Petty Cash" && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">FINANCE / CASH EXPENSES</div>
                  <h1>Petty Cash</h1>
                  <p>Record and review day-to-day cash expenses.</p>
                </div>
                {pettyCashView === "Expenses" && <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setShowForm((open) => !open);
                    setError("");
                    setNotice("");
                  }}
                >
                  <Icon name={showForm ? "close" : "plus"} size={17} />
                  {showForm ? "Close form" : "New expense"}
                </button>}
              </div>
              {error && <div className="alert alert-error">{error}</div>}
              {notice && <div className="alert alert-success"><Icon name="check" size={17} />{notice}</div>}

              <div className="catalog-tabs petty-cash-tabs" role="tablist" aria-label="Petty cash views">
                {(["Expenses", "Invoices"] as const).map((view) => {
                  const count = view === "Invoices" ? entries.filter((entry) => entry.invoiceNumber).length : entries.length;
                  return (
                    <button
                      key={view}
                      type="button"
                      role="tab"
                      aria-selected={pettyCashView === view}
                      className={`catalog-tab ${pettyCashView === view ? "catalog-tab-active" : ""}`}
                      onClick={() => {
                        setPettyCashView(view);
                        setShowForm(false);
                      }}
                    >
                      {view === "Invoices" ? "Expense invoices" : view}<span>{count}</span>
                    </button>
                  );
                })}
              </div>

              {showForm && (
                <form className="expense-form" onSubmit={submitExpense}>
                  <div className="form-heading">
                    <div>
                      <h2>New petty cash expense</h2>
                      <p>All entries will be assigned to {owners[0]?.name ?? "the seeded owner"}.</p>
                    </div>
                    <span className="form-owner-tag">{owners[0]?.name ?? "Owner unavailable"}</span>
                  </div>
                  <div className="form-grid">
                    <label className="field">
                      <span>Date <b>*</b></span>
                      <input
                        type="date"
                        required
                        value={form.date}
                        onChange={(event) => setForm({ ...form, date: event.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>A/C to <b>*</b></span>
                      <input
                        required
                        maxLength={100}
                        placeholder="Account or person paid"
                        value={form.payee}
                        onChange={(event) => setForm({ ...form, payee: event.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>Amount (KES) <b>*</b></span>
                      <input
                        type="number"
                        required
                        min="0.01"
                        step="0.01"
                        placeholder="0.00"
                        value={form.amount}
                        onChange={(event) => setForm({ ...form, amount: event.target.value })}
                      />
                    </label>
                    <label className="field field-wide">
                      <span>Description</span>
                      <textarea
                        rows={2}
                        required
                        maxLength={500}
                        placeholder="Add a note about this expense"
                        value={form.description}
                        onChange={(event) => setForm({ ...form, description: event.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>Signed by <b>*</b></span>
                      <input
                        required
                        maxLength={100}
                        placeholder="Name of person signing"
                        value={form.signedBy}
                        onChange={(event) => setForm({ ...form, signedBy: event.target.value })}
                      />
                    </label>
                  </div>
                  <div className="form-actions">
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => setShowForm(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="button button-primary" disabled={saving || !owners.length}>
                      {saving ? "Saving…" : "Save expense"}
                    </button>
                  </div>
                </form>
              )}

              <section className="cash-summary">
                <div className="cash-summary-copy">
                  <span className="cash-summary-label">THIS MONTH</span>
                  <strong>{loading ? "—" : money.format(monthTotal)}</strong>
                  <span className="cash-summary-note">{monthEntries.length} expenses recorded this month</span>
                </div>
                <div className="cash-summary-icon"><Icon name="wallet" size={23} /></div>
              </section>

              <div className="section-title-row table-heading">
                <div>
                  <h2>{pettyCashView === "Invoices" ? "Invoice records" : "Expense records"}</h2>
                  <p>{viewEntries.length} total {viewEntries.length === 1 ? "record" : "records"}</p>
                </div>
                <label className="search-field">
                  <Icon name="search" size={17} />
                  <input
                    type="search"
                    placeholder={pettyCashView === "Invoices" ? "Search invoices or vendors" : "Search expenses"}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
              </div>
              <ExpenseTable
                entries={filteredEntries}
                loading={loading}
                view={pettyCashView}
                emptyText={query ? `No ${pettyCashView.toLowerCase()} match your search.` : pettyCashView === "Invoices" ? "No invoice-linked expenses yet." : "No petty cash expenses yet."}
                onDeleted={expenseDeleted}
                onError={setError}
              />
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function ExpenseTable({
  entries,
  loading,
  emptyText,
  view = "Expenses",
  onDeleted,
  onError,
}: {
  entries: PettyCashEntry[];
  loading: boolean;
  emptyText: string;
  view?: PettyCashView;
  onDeleted: (id: string) => void;
  onError: (message: string) => void;
}) {
  return (
    <div className="table-card">
      <div className="table-scroll">
        <table>
          <thead>
            <tr><th>DATE</th><th>{view === "Invoices" ? "INVOICE NUMBER" : "A/C TO"}</th><th>DESCRIPTION</th><th>SIGNED BY</th><th className="amount-cell">AMOUNT</th><th>ACTIONS</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="empty-row" colSpan={6}>Loading petty cash records…</td></tr>
            ) : entries.length === 0 ? (
              <tr><td className="empty-row" colSpan={6}>{emptyText}</td></tr>
            ) : entries.map((entry) => (
              <tr key={entry.id}>
                <td className="date-cell">{formatDate(entry.date)}</td>
                {view === "Invoices" ? (
                  <td><div className="entry-title">{entry.invoiceNumber}</div><div className="entry-subtitle">{entry.payee}</div></td>
                ) : (
                  <td><div className="entry-title">{entry.payee}</div></td>
                )}
                <td>{entry.description || "—"}</td>
                <td>{entry.signedBy || "—"}</td>
                <td className="amount-cell amount-value">{money.format(Number(entry.amount))}</td>
                <td><DeleteRecordButton kind="petty-cash" id={entry.id} label={`petty cash expense for ${entry.payee}`} onDeleted={() => onDeleted(entry.id)} onError={onError} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>Showing {entries.length} {entries.length === 1 ? "record" : "records"}</span>
        <span className="secure-label"><span className="secure-dot" /> Saved in your database</span>
      </div>
    </div>
  );
}

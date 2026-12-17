"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import DeleteRecordButton from "../delete-record-button";

type Driver = {
  id: string;
  fullName: string;
  phone: string;
  idNumber: string;
  employmentDate: string;
  kraPin: string | null;
  licenceNumber: string;
  licenceExpiry: string;
  kpaNumber: string | null;
  kpaExpiry: string | null;
  address: string | null;
  emergencyContact: string | null;
  employmentStatus: string;
  assignments: { truck: { id: string; registration: string } }[];
};

const blankForm = {
  fullName: "",
  phone: "",
  idNumber: "",
  employmentDate: "",
  kraPin: "",
  licenceNumber: "",
  licenceExpiry: "",
  kpaNumber: "",
  kpaExpiry: "",
  address: "",
  emergencyContact: "",
  employmentStatus: "Active",
};

function day(value: string) {
  return value ? new Date(value).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "—";
}

function expiryState(value: string | null) {
  if (!value) return { text: "Not set", className: "expiry-muted" };
  const delta = Math.ceil((new Date(value).getTime() - Date.now()) / 86400000);
  if (delta < 0) return { text: "Expired", className: "expiry-danger" };
  if (delta <= 30) return { text: `${delta}d left`, className: "expiry-warning" };
  return { text: day(value), className: "expiry-normal" };
}

export default function DriverRegister() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");

  async function reloadDrivers() {
    const response = await fetch("/api/drivers");
    const rows = await response.json();
    if (!response.ok) throw new Error(rows.error ?? "Could not reload drivers.");
    setDrivers(rows as Driver[]);
  }

  useEffect(() => {
    let active = true;
    void fetch("/api/drivers")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load drivers.");
        if (active) setDrivers(result as Driver[]);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load drivers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return drivers.filter((driver) =>
      [driver.fullName, driver.phone, driver.idNumber, driver.licenceNumber]
        .some((value) => value.toLowerCase().includes(needle)),
    );
  }, [drivers, query]);

  function edit(driver: Driver) {
    setEditingId(driver.id);
    setForm({
      fullName: driver.fullName,
      phone: driver.phone,
      idNumber: driver.idNumber,
      employmentDate: driver.employmentDate.slice(0, 10),
      kraPin: driver.kraPin ?? "",
      licenceNumber: driver.licenceNumber,
      licenceExpiry: driver.licenceExpiry.slice(0, 10),
      kpaNumber: driver.kpaNumber ?? "",
      kpaExpiry: driver.kpaExpiry?.slice(0, 10) ?? "",
      address: driver.address ?? "",
      emergencyContact: driver.emergencyContact ?? "",
      employmentStatus: driver.employmentStatus,
    });
    setShowForm(true);
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const response = await fetch(editingId ? `/api/drivers/${editingId}` : "/api/drivers", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this driver.");
      setForm(blankForm);
      setEditingId(null);
      setShowForm(false);
      setNotice(editingId ? "Driver details updated." : "Driver registered.");
      const refreshed = await fetch("/api/drivers");
      const rows = await refreshed.json();
      if (!refreshed.ok) throw new Error(rows.error ?? "Saved, but could not reload drivers.");
      setDrivers(rows as Driver[]);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this driver.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      <div className="register-toolbar">
        <label className="search-field">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, phone, ID or licence" />
        </label>
        <button className="button button-primary" type="button" onClick={() => {
          setShowForm((open) => !open);
          setEditingId(null);
          setForm(blankForm);
          setError("");
        }}>
          {showForm ? "Close form" : "Register driver"}
        </button>
      </div>
      {showForm && (
        <form className="expense-form register-form" onSubmit={submit}>
          <div className="form-heading">
            <div><h2>{editingId ? "Edit driver" : "New driver"}</h2><p>Licence and ID numbers must be unique.</p></div>
          </div>
          <div className="form-grid register-grid">
            <label className="field"><span>Full name <b>*</b></span><input required maxLength={120} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
            <label className="field"><span>Phone number <b>*</b></span><input required maxLength={40} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label className="field"><span>ID number <b>*</b></span><input required maxLength={40} value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} /></label>
            <label className="field"><span>Employment date <b>*</b></span><input type="date" required value={form.employmentDate} onChange={(e) => setForm({ ...form, employmentDate: e.target.value })} /></label>
            <label className="field"><span>Driving licence no. <b>*</b></span><input required maxLength={60} value={form.licenceNumber} onChange={(e) => setForm({ ...form, licenceNumber: e.target.value })} /></label>
            <label className="field"><span>Licence expiry <b>*</b></span><input type="date" required value={form.licenceExpiry} onChange={(e) => setForm({ ...form, licenceExpiry: e.target.value })} /></label>
            <label className="field"><span>KPA number</span><input maxLength={60} value={form.kpaNumber} onChange={(e) => setForm({ ...form, kpaNumber: e.target.value })} /></label>
            <label className="field"><span>KPA expiry</span><input type="date" value={form.kpaExpiry} onChange={(e) => setForm({ ...form, kpaExpiry: e.target.value })} /></label>
            <label className="field"><span>KRA PIN</span><input maxLength={40} value={form.kraPin} onChange={(e) => setForm({ ...form, kraPin: e.target.value })} /></label>
            <label className="field"><span>Emergency contact</span><input maxLength={100} value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} /></label>
            <label className="field"><span>Employment status</span><select value={form.employmentStatus} onChange={(e) => setForm({ ...form, employmentStatus: e.target.value })}><option>Active</option><option>On leave</option><option>Inactive</option></select></label>
            <label className="field field-wide"><span>Address</span><input maxLength={300} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
          </div>
          <div className="form-actions">
            <button type="button" className="button button-secondary" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Save driver"}</button>
          </div>
        </form>
      )}
      <section className="table-card">
        <div className="table-scroll">
          <table>
            <thead><tr><th>DRIVER</th><th>PHONE / ID</th><th>LICENCE</th><th>KPA</th><th>ASSIGNED TRUCK</th><th>STATUS</th><th /></tr></thead>
            <tbody>
              {loading ? <tr><td className="empty-row" colSpan={7}>Loading drivers…</td></tr>
                : filtered.length === 0 ? <tr><td className="empty-row" colSpan={7}>{query ? "No drivers match your search." : "No drivers registered yet."}</td></tr>
                  : filtered.map((driver) => {
                    const licence = expiryState(driver.licenceExpiry);
                    const kpa = expiryState(driver.kpaExpiry);
                    return <tr key={driver.id}>
                      <td><div className="entry-title">{driver.fullName}</div><div className="entry-subtitle">Since {day(driver.employmentDate)}</div></td>
                      <td><div>{driver.phone}</div><div className="entry-subtitle">ID {driver.idNumber}</div></td>
                      <td><div>{driver.licenceNumber}</div><div className={`expiry-label ${licence.className}`}>{licence.text}</div></td>
                      <td><div>{driver.kpaNumber || "—"}</div><div className={`expiry-label ${kpa.className}`}>{kpa.text}</div></td>
                      <td>{driver.assignments[0]?.truck.registration ?? "Unassigned"}</td>
                      <td><span className={`category-pill ${driver.employmentStatus === "Active" ? "status-active" : ""}`}>{driver.employmentStatus}</span></td>
                      <td><div className="table-actions"><button type="button" className="table-action" onClick={() => edit(driver)}>Edit</button><DeleteRecordButton kind="drivers" id={driver.id} label={`driver ${driver.fullName}`} onDeleted={async () => { await reloadDrivers(); setNotice("Driver and linked records deleted."); }} onError={setError} /></div></td>
                    </tr>;
                  })}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>{filtered.length} drivers</span><span className="secure-label">Licence expiry reminders: 30, 14 and 7 days</span></div>
      </section>
    </>
  );
}

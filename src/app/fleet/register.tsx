"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import DeleteRecordButton from "../delete-record-button";

type DriverOption = { id: string; fullName: string; employmentStatus: string };
type Truck = {
  id: string;
  registration: string;
  make: string | null;
  model: string | null;
  year: number | null;
  chassisNumber: string | null;
  engineNumber: string | null;
  fuelType: string | null;
  odometerKm: string;
  status: string;
  owner: { name: string };
  trailer: { registration: string; type: string | null; capacityTonnes: string | null; chassisNumber: string | null } | null;
  assignments: { driver: { id: string; fullName: string } }[];
  documents: { type: string; expiresAt: string }[];
};
type AssignmentHistory = {
  id: string;
  startAt: string;
  endAt: string | null;
  driver: { id: string; fullName: string; idNumber: string };
};

const blankForm = {
  registration: "",
  make: "",
  model: "",
  year: "",
  chassisNumber: "",
  engineNumber: "",
  fuelType: "",
  odometerKm: "0",
  status: "Active",
  driverId: "",
  trailer: { registration: "", type: "", capacityTonnes: "", chassisNumber: "" },
  documents: { Insurance: "", COMESA: "", Inspection: "", Governor: "" },
};

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("en-KE", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export default function FleetRegister() {
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<{ registration: string; assignments: AssignmentHistory[] } | null>(null);

  async function reloadTrucks() {
    const response = await fetch("/api/trucks");
    const rows = await response.json();
    if (!response.ok) throw new Error(rows.error ?? "Could not reload fleet records.");
    setTrucks(rows as Truck[]);
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/trucks"), fetch("/api/drivers")])
      .then(async ([truckResponse, driverResponse]) => {
        const [truckRows, driverRows] = await Promise.all([truckResponse.json(), driverResponse.json()]);
        if (!truckResponse.ok) throw new Error(truckRows.error ?? "Could not load trucks.");
        if (!driverResponse.ok) throw new Error(driverRows.error ?? "Could not load drivers.");
        if (active) {
          setTrucks(truckRows as Truck[]);
          setDrivers(driverRows as DriverOption[]);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load fleet records.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return trucks.filter((truck) =>
      [truck.registration, truck.make ?? "", truck.model ?? "", truck.trailer?.registration ?? ""]
        .some((value) => value.toLowerCase().includes(needle)),
    );
  }, [trucks, query]);

  function edit(truck: Truck) {
    const documents = Object.fromEntries(truck.documents.map((document) => [document.type, document.expiresAt.slice(0, 10)]));
    setEditingId(truck.id);
    setForm({
      registration: truck.registration,
      make: truck.make ?? "",
      model: truck.model ?? "",
      year: truck.year?.toString() ?? "",
      chassisNumber: truck.chassisNumber ?? "",
      engineNumber: truck.engineNumber ?? "",
      fuelType: truck.fuelType ?? "",
      odometerKm: truck.odometerKm,
      status: truck.status,
      driverId: truck.assignments[0]?.driver.id ?? "",
      trailer: {
        registration: truck.trailer?.registration ?? "",
        type: truck.trailer?.type ?? "",
        capacityTonnes: truck.trailer?.capacityTonnes ?? "",
        chassisNumber: truck.trailer?.chassisNumber ?? "",
      },
      documents: {
        Insurance: documents.Insurance ?? "",
        COMESA: documents.COMESA ?? "",
        Inspection: documents.Inspection ?? "",
        Governor: documents.Governor ?? "",
      },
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
      const response = await fetch(editingId ? `/api/trucks/${editingId}` : "/api/trucks", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          trailer: form.trailer.registration ? form.trailer : null,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this truck.");
      const rowsResponse = await fetch("/api/trucks");
      const rows = await rowsResponse.json();
      if (!rowsResponse.ok) throw new Error(rows.error ?? "Saved, but could not reload fleet records.");
      setTrucks(rows as Truck[]);
      setForm(blankForm);
      setEditingId(null);
      setShowForm(false);
      setNotice(editingId ? "Truck details updated." : "Truck registered.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this truck.");
    } finally {
      setSaving(false);
    }
  }

  async function showHistory(truck: Truck) {
    setError("");
    try {
      const response = await fetch(`/api/trucks/${truck.id}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load assignment history.");
      setHistory(result as { registration: string; assignments: AssignmentHistory[] });
    } catch (historyError) {
      setError(historyError instanceof Error ? historyError.message : "Could not load assignment history.");
    }
  }

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      <div className="register-toolbar">
        <label className="search-field"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search truck or trailer registration" /></label>
        <button className="button button-primary" type="button" onClick={() => {
          setShowForm((open) => !open);
          setEditingId(null);
          setForm(blankForm);
          setError("");
        }}>{showForm ? "Close form" : "Register truck"}</button>
      </div>
      {showForm && (
        <form className="expense-form register-form" onSubmit={submit}>
          <div className="form-heading"><div><h2>{editingId ? "Edit truck" : "New truck"}</h2><p>Every truck is registered under Samih, the sole initial owner.</p></div><span className="form-owner-tag">Samih</span></div>
          <div className="form-grid register-grid">
            <label className="field"><span>Truck registration <b>*</b></span><input required maxLength={30} value={form.registration} onChange={(e) => setForm({ ...form, registration: e.target.value.toUpperCase() })} /></label>
            <label className="field"><span>Make</span><input maxLength={60} value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} /></label>
            <label className="field"><span>Model</span><input maxLength={60} value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></label>
            <label className="field"><span>Year</span><input type="number" min="1950" max={new Date().getFullYear() + 1} value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} /></label>
            <label className="field"><span>Chassis number</span><input maxLength={80} value={form.chassisNumber} onChange={(e) => setForm({ ...form, chassisNumber: e.target.value })} /></label>
            <label className="field"><span>Engine number</span><input maxLength={80} value={form.engineNumber} onChange={(e) => setForm({ ...form, engineNumber: e.target.value })} /></label>
            <label className="field"><span>Fuel type</span><select value={form.fuelType} onChange={(e) => setForm({ ...form, fuelType: e.target.value })}><option value="">Select fuel</option><option>Diesel</option><option>Petrol</option><option>Other</option></select></label>
            <label className="field"><span>Current odometer (km)</span><input type="number" min="0" step="0.1" value={form.odometerKm} onChange={(e) => setForm({ ...form, odometerKm: e.target.value })} /></label>
            <label className="field"><span>Status</span><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option>Active</option><option>Maintenance</option><option>Inactive</option></select></label>
            <label className="field"><span>Assigned driver</span><select value={form.driverId} onChange={(e) => setForm({ ...form, driverId: e.target.value })}><option value="">Unassigned</option>{drivers.filter((driver) => driver.employmentStatus === "Active").map((driver) => <option key={driver.id} value={driver.id}>{driver.fullName}</option>)}</select></label>
            <div className="form-subhead field-wide">Trailer (optional)</div>
            <label className="field"><span>Trailer registration</span><input maxLength={30} value={form.trailer.registration} onChange={(e) => setForm({ ...form, trailer: { ...form.trailer, registration: e.target.value.toUpperCase() } })} /></label>
            <label className="field"><span>Trailer type</span><input maxLength={60} value={form.trailer.type} onChange={(e) => setForm({ ...form, trailer: { ...form.trailer, type: e.target.value } })} /></label>
            <label className="field"><span>Capacity (tonnes)</span><input type="number" min="0.01" step="0.01" value={form.trailer.capacityTonnes} onChange={(e) => setForm({ ...form, trailer: { ...form.trailer, capacityTonnes: e.target.value } })} /></label>
            <div className="form-subhead field-wide">Document expiry dates</div>
            {(Object.keys(form.documents) as (keyof typeof form.documents)[]).map((type) => (
              <label className="field" key={type}><span>{type} expiry</span><input type="date" value={form.documents[type]} onChange={(e) => setForm({ ...form, documents: { ...form.documents, [type]: e.target.value } })} /></label>
            ))}
          </div>
          <div className="form-actions">
            <button type="button" className="button button-secondary" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Save truck"}</button>
          </div>
        </form>
      )}
      {history && (
        <section className="history-panel">
          <div className="history-heading">
            <div><h2>Driver assignment history</h2><p>{history.registration}</p></div>
            <button type="button" className="table-action" onClick={() => setHistory(null)}>Close</button>
          </div>
          {history.assignments.length === 0 ? <p className="history-empty">No driver assignments recorded.</p> : (
            <div className="history-list">
              {history.assignments.map((assignment) => (
                <div className="history-row" key={assignment.id}>
                  <span className="mini-avatar">{assignment.driver.fullName.charAt(0).toUpperCase()}</span>
                  <span className="history-driver"><strong>{assignment.driver.fullName}</strong><small>ID {assignment.driver.idNumber}</small></span>
                  <span className="history-dates">{dateLabel(assignment.startAt)} – {assignment.endAt ? dateLabel(assignment.endAt) : "Current"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      <section className="table-card">
        <div className="table-scroll">
          <table>
            <thead><tr><th>TRUCK</th><th>OWNER</th><th>TRAILER</th><th>DRIVER</th><th>ODOMETER</th><th>STATUS</th><th>DOCUMENTS</th><th /></tr></thead>
            <tbody>
              {loading ? <tr><td className="empty-row" colSpan={8}>Loading fleet…</td></tr>
                : filtered.length === 0 ? <tr><td className="empty-row" colSpan={8}>{query ? "No trucks match your search." : "No trucks registered yet."}</td></tr>
                  : filtered.map((truck) => (
                    <tr key={truck.id}>
                      <td><div className="entry-title">{truck.registration}</div><div className="entry-subtitle">{[truck.make, truck.model, truck.year].filter(Boolean).join(" ") || "Make and model not set"}</div></td>
                      <td><span className="table-owner"><span className="mini-avatar">S</span>{truck.owner.name}</span></td>
                      <td>{truck.trailer?.registration ?? "—"}</td>
                      <td>{truck.assignments[0]?.driver.fullName ?? "Unassigned"}</td>
                      <td>{Number(truck.odometerKm).toLocaleString("en-KE")} km</td>
                      <td><span className={`category-pill ${truck.status === "Active" ? "status-active" : ""}`}>{truck.status}</span></td>
                      <td><div className="document-list">{truck.documents.map((document) => <span key={document.type}>{document.type}: {dateLabel(document.expiresAt)}</span>)}</div></td>
                      <td><div className="table-actions"><button type="button" className="table-action" onClick={() => showHistory(truck)}>History</button><button type="button" className="table-action" onClick={() => edit(truck)}>Edit</button><DeleteRecordButton kind="trucks" id={truck.id} label={`truck ${truck.registration}`} onDeleted={async () => { await reloadTrucks(); setHistory(null); setNotice("Truck and linked records deleted."); }} onError={setError} /></div></td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>{filtered.length} trucks</span><span className="secure-label">KIA expiry is not configured pending document-name confirmation</span></div>
      </section>
    </>
  );
}

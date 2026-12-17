"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import DeleteRecordButton from "../delete-record-button";

type Client = { id: string; name: string };
type Driver = { id: string; fullName: string; employmentStatus: string };
type Truck = { id: string; registration: string; status: string };
type Trailer = { id: string; registration: string; truckId: string | null };
type Trip = {
  id: string;
  consignmentNumber: string;
  tripDate: string;
  startingPoint: string;
  destination: string;
  distanceKm: string | null;
  cargoType: string;
  cargoDescription: string | null;
  tonnage: string | null;
  containerNumber: string | null;
  containerSize: string | null;
  containerType: string | null;
  transportRate: string;
  additionalCharges: string;
  status: string;
  deliveredAt: string | null;
  deliveryInformation: string | null;
  client: Client;
  truck: { id: string; registration: string };
  trailer: { id: string; registration: string } | null;
  driver: { id: string; fullName: string };
  owner: { name: string };
};

const statuses = ["Pending", "Assigned", "In transit", "Delivered", "Completed", "Cancelled"];
const blankForm = {
  consignmentNumber: "",
  tripDate: new Date().toISOString().slice(0, 10),
  clientId: "",
  truckId: "",
  trailerId: "",
  driverId: "",
  startingPoint: "",
  destination: "",
  distanceKm: "",
  cargoType: "Loose cargo",
  cargoDescription: "",
  tonnage: "",
  containerNumber: "",
  containerSize: "",
  containerType: "",
  transportRate: "",
  additionalCharges: "0",
  status: "Pending",
  deliveryInformation: "",
};

const money = new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" });

function displayDate(value: string) {
  return new Date(value).toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function TripRegister() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [trailers, setTrailers] = useState<Trailer[]>([]);
  const [invoicedTripIds, setInvoicedTripIds] = useState<Set<string>>(new Set());
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/trips"),
      fetch("/api/clients"),
      fetch("/api/trucks"),
      fetch("/api/drivers"),
      fetch("/api/trailers"),
      fetch("/api/invoices"),
    ])
      .then(async (responses) => {
        const rows = await Promise.all(responses.map((response) => response.json()));
        const failed = responses.findIndex((response) => !response.ok);
        if (failed >= 0) throw new Error(rows[failed].error ?? "Could not load trip registers.");
        if (active) {
          setTrips(rows[0] as Trip[]);
          setClients(rows[1] as Client[]);
          setTrucks(rows[2] as Truck[]);
          setDrivers(rows[3] as Driver[]);
          setTrailers(rows[4] as Trailer[]);
          setInvoicedTripIds(new Set((rows[5] as { tripId: string }[]).map((invoice) => invoice.tripId)));
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load trip registers.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredTrips = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return trips.filter((trip) => {
      const matchesText = [
        trip.consignmentNumber,
        trip.client.name,
        trip.truck.registration,
        trip.driver.fullName,
        trip.startingPoint,
        trip.destination,
        trip.containerNumber ?? "",
      ].some((value) => value.toLowerCase().includes(needle));
      return matchesText && (statusFilter === "All statuses" || trip.status === statusFilter);
    });
  }, [trips, query, statusFilter]);

  async function reloadTrips() {
    const [tripResponse, truckResponse, invoiceResponse] = await Promise.all([
      fetch("/api/trips"), fetch("/api/trucks"), fetch("/api/invoices"),
    ]);
    const [tripRows, truckRows, invoiceRows] = await Promise.all([
      tripResponse.json(), truckResponse.json(), invoiceResponse.json(),
    ]);
    if (!tripResponse.ok) throw new Error(tripRows.error ?? "Could not refresh trips.");
    if (!truckResponse.ok) throw new Error(truckRows.error ?? "Could not refresh trucks.");
    if (!invoiceResponse.ok) throw new Error(invoiceRows.error ?? "Could not refresh trip invoices.");
    setTrips(tripRows as Trip[]);
    setTrucks(truckRows as Truck[]);
    setInvoicedTripIds(new Set((invoiceRows as { tripId: string }[]).map((invoice) => invoice.tripId)));
  }

  function edit(trip: Trip) {
    setForm({
      consignmentNumber: trip.consignmentNumber,
      tripDate: trip.tripDate.slice(0, 10),
      clientId: trip.client.id,
      truckId: trip.truck.id,
      trailerId: trip.trailer?.id ?? "",
      driverId: trip.driver.id,
      startingPoint: trip.startingPoint,
      destination: trip.destination,
      distanceKm: trip.distanceKm ?? "",
      cargoType: trip.cargoType,
      cargoDescription: trip.cargoDescription ?? "",
      tonnage: trip.tonnage ?? "",
      containerNumber: trip.containerNumber ?? "",
      containerSize: trip.containerSize ?? "",
      containerType: trip.containerType ?? "",
      transportRate: trip.transportRate,
      additionalCharges: trip.additionalCharges,
      status: trip.status,
      deliveryInformation: trip.deliveryInformation ?? "",
    });
    setEditingId(trip.id);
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
      const response = await fetch(editingId ? `/api/trips/${editingId}` : "/api/trips", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this trip.");
      await reloadTrips();
      setShowForm(false);
      setEditingId(null);
      setForm(blankForm);
      setNotice(editingId ? "Trip updated." : "Trip created.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this trip.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      <div className="register-toolbar trip-toolbar">
        <label className="search-field"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search consignment, client, truck or route" /></label>
        <select className="trip-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
        <button type="button" className="button button-primary" disabled={!clients.length || !trucks.length || !drivers.some((driver) => driver.employmentStatus === "Active")} onClick={() => {
          if (showForm && !editingId) {
            setShowForm(false);
            return;
          }
          setForm(blankForm);
          setEditingId(null);
          setShowForm(true);
          setError("");
          setNotice("");
        }}>{showForm && !editingId ? "Close form" : "Create trip"}</button>
      </div>
      {showForm && (
        <form className="expense-form register-form" onSubmit={submit}>
          <div className="form-heading"><div><h2>{editingId ? "Edit trip" : "New trip"}</h2><p>Trips connect the selected client, active fleet, driver, and owner.</p></div><span className="form-owner-tag">Owner: Samih</span></div>
          <div className="form-grid register-grid">
            <label className="field"><span>Consignment number <b>*</b></span><input required maxLength={60} value={form.consignmentNumber} onChange={(event) => setForm({ ...form, consignmentNumber: event.target.value })} /></label>
            <label className="field"><span>Trip date <b>*</b></span><input type="date" required value={form.tripDate} onChange={(event) => setForm({ ...form, tripDate: event.target.value })} /></label>
            <label className="field"><span>Client <b>*</b></span><select required value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })}><option value="">Select client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
            <label className="field"><span>Truck <b>*</b></span><select required value={form.truckId} onChange={(event) => setForm({ ...form, truckId: event.target.value, trailerId: "" })}><option value="">Select active truck</option>{trucks.filter((truck) => truck.status === "Active").map((truck) => <option key={truck.id} value={truck.id}>{truck.registration}</option>)}</select></label>
            <label className="field"><span>Driver <b>*</b></span><select required value={form.driverId} onChange={(event) => setForm({ ...form, driverId: event.target.value })}><option value="">Select active driver</option>{drivers.filter((driver) => driver.employmentStatus === "Active").map((driver) => <option key={driver.id} value={driver.id}>{driver.fullName}</option>)}</select></label>
            <label className="field"><span>Trailer</span><select value={form.trailerId} onChange={(event) => setForm({ ...form, trailerId: event.target.value })}><option value="">No trailer</option>{trailers.filter((trailer) => !trailer.truckId || trailer.truckId === form.truckId).map((trailer) => <option key={trailer.id} value={trailer.id}>{trailer.registration}</option>)}</select></label>
            <label className="field"><span>Starting point <b>*</b></span><input required maxLength={150} value={form.startingPoint} onChange={(event) => setForm({ ...form, startingPoint: event.target.value })} /></label>
            <label className="field"><span>Destination <b>*</b></span><input required maxLength={150} value={form.destination} onChange={(event) => setForm({ ...form, destination: event.target.value })} /></label>
            <label className="field"><span>Distance (km)</span><input type="number" min="0.01" step="0.01" value={form.distanceKm} onChange={(event) => setForm({ ...form, distanceKm: event.target.value })} /></label>
            <label className="field"><span>Cargo type <b>*</b></span><select value={form.cargoType} onChange={(event) => setForm({ ...form, cargoType: event.target.value })}><option>Loose cargo</option><option>Container cargo</option></select></label>
            {form.cargoType === "Container cargo" ? <>
              <label className="field"><span>Container number <b>*</b></span><input required maxLength={40} value={form.containerNumber} onChange={(event) => setForm({ ...form, containerNumber: event.target.value })} /></label>
              <label className="field"><span>Container size <b>*</b></span><select required value={form.containerSize} onChange={(event) => setForm({ ...form, containerSize: event.target.value })}><option value="">Select size</option><option>20 ft</option><option>40 ft</option><option>Other</option></select></label>
              <label className="field"><span>Container type <b>*</b></span><input required maxLength={60} value={form.containerType} onChange={(event) => setForm({ ...form, containerType: event.target.value })} /></label>
            </> : <>
              <label className="field"><span>Cargo description</span><input maxLength={500} value={form.cargoDescription} onChange={(event) => setForm({ ...form, cargoDescription: event.target.value })} /></label>
              <label className="field"><span>Tonnage</span><input type="number" min="0.01" step="0.01" value={form.tonnage} onChange={(event) => setForm({ ...form, tonnage: event.target.value })} /></label>
            </>}
            <label className="field"><span>Transport rate (KES) <b>*</b></span><input type="number" min="0" step="0.01" required value={form.transportRate} onChange={(event) => setForm({ ...form, transportRate: event.target.value })} /></label>
            <label className="field"><span>Additional charges (KES)</span><input type="number" min="0" step="0.01" value={form.additionalCharges} onChange={(event) => setForm({ ...form, additionalCharges: event.target.value })} /></label>
            <label className="field"><span>Status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
            <label className="field field-wide"><span>Delivery information</span><textarea rows={2} maxLength={1000} value={form.deliveryInformation} onChange={(event) => setForm({ ...form, deliveryInformation: event.target.value })} /></label>
          </div>
          <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Save trip"}</button></div>
        </form>
      )}
      <section className="table-card">
        <div className="table-scroll">
          <table>
            <thead><tr><th>DATE / CONSIGNMENT</th><th>CLIENT</th><th>ROUTE</th><th>TRUCK / DRIVER</th><th>CARGO</th><th>CHARGES</th><th>STATUS</th><th /></tr></thead>
            <tbody>{loading ? <tr><td className="empty-row" colSpan={8}>Loading trips…</td></tr> : filteredTrips.length === 0 ? <tr><td className="empty-row" colSpan={8}>{query || statusFilter !== "All statuses" ? "No trips match your filters." : "No trips recorded yet."}</td></tr> : filteredTrips.map((trip) => (
              <tr key={trip.id}>
                <td><div className="entry-title">{trip.consignmentNumber}</div><div className="entry-subtitle">{displayDate(trip.tripDate)}</div></td>
                <td>{trip.client.name}</td>
                <td>{trip.startingPoint}<div className="entry-subtitle">to {trip.destination}</div></td>
                <td>{trip.truck.registration}<div className="entry-subtitle">{trip.driver.fullName}</div></td>
                <td>{trip.cargoType === "Container cargo" ? trip.containerNumber : trip.cargoDescription || trip.tonnage ? `${trip.cargoDescription ?? ""}${trip.tonnage ? ` · ${trip.tonnage} t` : ""}` : trip.cargoType}</td>
                <td>{money.format(Number(trip.transportRate) + Number(trip.additionalCharges))}</td>
                <td><span className={`category-pill ${["Delivered", "Completed"].includes(trip.status) ? "status-active" : ""}`}>{trip.status}</span></td>
                <td><div className="table-actions"><button type="button" className="table-action" onClick={() => edit(trip)}>Edit</button><a className="table-action" href={invoicedTripIds.has(trip.id) ? "/invoices" : `/invoices?tripId=${encodeURIComponent(trip.id)}`}>{invoicedTripIds.has(trip.id) ? "View invoice" : "Create invoice"}</a><DeleteRecordButton kind="trips" id={trip.id} label={`trip ${trip.consignmentNumber}`} onDeleted={async () => { await reloadTrips(); setNotice("Trip and its invoice deleted."); }} onError={setError} /></div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="table-footer"><span>{filteredTrips.length} trips</span><span className="secure-label">Income linked to client, truck, driver, and owner</span></div>
      </section>
    </>
  );
}

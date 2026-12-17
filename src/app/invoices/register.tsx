"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import DeleteRecordButton from "../delete-record-button";

type Trip = {
  id: string;
  consignmentNumber: string;
  tripDate: string;
  startingPoint: string;
  destination: string;
  cargoType: string;
  containerNumber: string | null;
  cargoDescription: string | null;
  truck: { registration: string };
  client: { name: string };
};

type Invoice = {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  description: string;
  goingAmount: string;
  returnAmount: string;
  isTaxable: boolean;
  taxRate: string;
  tripId: string;
  trip: Trip;
};

type InvoiceForm = {
  invoiceNumber: string;
  invoiceDate: string;
  goingAmount: string;
  returnAmount: string;
  isTaxable: boolean;
  taxRate: string;
};

type View = "Invoices" | "Trips to invoice";

const money = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  maximumFractionDigits: 2,
});

function today() {
  return new Date().toISOString().slice(0, 10);
}

function displayDate(value: string) {
  return new Date(value).toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function describeTrip(trip: Trip) {
  const cargo = trip.containerNumber?.trim() || trip.cargoDescription?.trim() || trip.cargoType;
  return `${cargo} · Truck ${trip.truck.registration} · ${trip.startingPoint} to ${trip.destination}`;
}

function blankForm(trip: Trip): InvoiceForm {
  return {
    invoiceNumber: `SAL-${trip.id.slice(-8).toUpperCase()}`,
    invoiceDate: today(),
    goingAmount: "",
    returnAmount: "0",
    isTaxable: true,
    taxRate: "16",
  };
}

export default function InvoiceRegister() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [view, setView] = useState<View>("Invoices");
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<InvoiceForm | null>(null);
  const [printing, setPrinting] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");

  async function loadRecords() {
    const [tripResponse, invoiceResponse] = await Promise.all([
      fetch("/api/trips"),
      fetch("/api/invoices"),
    ]);
    const [tripRows, invoiceRows] = await Promise.all([
      tripResponse.json(),
      invoiceResponse.json(),
    ]);
    if (!tripResponse.ok) throw new Error(tripRows.error ?? "Could not load trips.");
    if (!invoiceResponse.ok) throw new Error(invoiceRows.error ?? "Could not load invoices.");
    setTrips(tripRows as Trip[]);
    setInvoices(invoiceRows as Invoice[]);
    return { trips: tripRows as Trip[], invoices: invoiceRows as Invoice[] };
  }

  useEffect(() => {
    let active = true;
    async function fetchRecords() {
      try {
        const records = await loadRecords();
        if (!active) return;
        const requestedTripId = new URLSearchParams(window.location.search).get("tripId");
        if (requestedTripId) {
          const trip = records.trips.find((row) => row.id === requestedTripId);
          if (!trip) {
            setError("That trip could not be found. Select a trip and try again.");
          } else if (records.invoices.some((invoice) => invoice.tripId === trip.id)) {
            setError("That trip already has an invoice.");
          } else {
            setSelectedTrip(trip);
            setForm(blankForm(trip));
            setView("Trips to invoice");
          }
          window.history.replaceState(null, "", "/invoices");
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load invoice records.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchRecords();
    return () => { active = false; };
  }, []);

  const invoicedTripIds = useMemo(
    () => new Set(invoices.map((invoice) => invoice.tripId)),
    [invoices],
  );
  const availableTrips = useMemo(
    () => trips.filter((trip) => !invoicedTripIds.has(trip.id)),
    [trips, invoicedTripIds],
  );
  const filteredInvoices = invoices.filter((invoice) => {
    const needle = query.trim().toLowerCase();
    return !needle || [
      invoice.invoiceNumber,
      invoice.description,
      invoice.trip.consignmentNumber,
      invoice.trip.client.name,
    ].some((value) => value.toLowerCase().includes(needle));
  });

  function startInvoice(trip: Trip) {
    setSelectedTrip(trip);
    setEditingId(null);
    setForm(blankForm(trip));
    setView("Trips to invoice");
    setError("");
    setNotice("");
  }

  function editInvoice(invoice: Invoice) {
    setSelectedTrip(invoice.trip);
    setEditingId(invoice.id);
    setForm({
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate.slice(0, 10),
      goingAmount: invoice.goingAmount,
      returnAmount: invoice.returnAmount,
      isTaxable: invoice.isTaxable,
      taxRate: invoice.taxRate,
    });
    setView("Trips to invoice");
    setError("");
    setNotice("");
  }

  function closeForm() {
    setSelectedTrip(null);
    setEditingId(null);
    setForm(null);
  }

  async function submitInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTrip || !form) return;

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(editingId ? `/api/invoices/${editingId}` : "/api/invoices", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, tripId: selectedTrip.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this invoice.");
      await loadRecords();
      closeForm();
      setView("Invoices");
      setNotice(editingId ? "Invoice updated." : "Trip invoice created.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this invoice.");
    } finally {
      setSaving(false);
    }
  }

  const subtotal = Number(form?.goingAmount || 0) + Number(form?.returnAmount || 0);
  const taxRate = Number(form?.taxRate || 0);
  const taxAmount = form?.isTaxable && Number.isFinite(taxRate) ? subtotal * taxRate / 100 : 0;
  const total = subtotal + taxAmount;

  function printInvoice(invoice: Invoice) {
    setPrinting(invoice);
    window.setTimeout(() => window.print(), 50);
  }

  return (
    <>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <div className="catalog-tabs" role="tablist" aria-label="Trip invoice views">
        {(["Invoices", "Trips to invoice"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={view === tab}
            className={`catalog-tab ${view === tab ? "catalog-tab-active" : ""}`}
            onClick={() => {
              setView(tab);
              setError("");
              setNotice("");
            }}
          >
            {tab}<span>{tab === "Invoices" ? invoices.length : availableTrips.length}</span>
          </button>
        ))}
      </div>

      {form && selectedTrip && (
        <form className="expense-form register-form invoice-form" onSubmit={submitInvoice}>
          <div className="form-heading">
            <div>
              <h2>{editingId ? "Edit trip invoice" : "Create invoice from trip"}</h2>
              <p>{selectedTrip.consignmentNumber} · {selectedTrip.client.name} · {selectedTrip.truck.registration}</p>
            </div>
            <span className="form-owner-tag">SALINKA</span>
          </div>
          <div className="form-grid register-grid">
            <label className="field">
              <span>Invoice date <b>*</b></span>
              <input type="date" required value={form.invoiceDate} onChange={(event) => setForm({ ...form, invoiceDate: event.target.value })} />
            </label>
            <label className="field">
              <span>Invoice number <b>*</b></span>
              <input required maxLength={60} value={form.invoiceNumber} onChange={(event) => setForm({ ...form, invoiceNumber: event.target.value })} />
            </label>
            <label className="field">
              <span>Going amount (KES) <b>*</b></span>
              <input type="number" min="0" step="0.01" required value={form.goingAmount} onChange={(event) => setForm({ ...form, goingAmount: event.target.value })} />
            </label>
            <label className="field">
              <span>Return amount (KES)</span>
              <input type="number" min="0" step="0.01" value={form.returnAmount} onChange={(event) => setForm({ ...form, returnAmount: event.target.value })} />
            </label>
            <label className="field">
              <span>Tax treatment <b>*</b></span>
              <select value={form.isTaxable ? "taxable" : "non-taxable"} onChange={(event) => setForm({ ...form, isTaxable: event.target.value === "taxable" })}>
                <option value="taxable">Taxable</option>
                <option value="non-taxable">Non-taxable</option>
              </select>
            </label>
            {form.isTaxable && (
              <label className="field">
                <span>Tax rate (%) <b>*</b></span>
                <input type="number" min="0" max="100" step="0.01" required value={form.taxRate} onChange={(event) => setForm({ ...form, taxRate: event.target.value })} />
              </label>
            )}
            <label className="field field-wide">
              <span>Description from trip</span>
              <textarea rows={2} readOnly value={describeTrip(selectedTrip)} />
            </label>
          </div>
          <div className="invoice-total-preview">
            <span>Going: {money.format(Number(form.goingAmount || 0))}</span>
            <span>Return: {money.format(Number(form.returnAmount || 0))}</span>
            <span>{form.isTaxable ? `Tax (${Number.isFinite(taxRate) ? taxRate : 0}%):` : "Tax (non-taxable):"} {money.format(taxAmount)}</span>
            <strong>Total: {money.format(total)}</strong>
          </div>
          <div className="form-actions">
            <button type="button" className="button button-secondary" onClick={closeForm} disabled={saving}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save invoice" : "Create invoice"}</button>
          </div>
        </form>
      )}

      {view === "Invoices" && (
        <>
          <div className="register-toolbar">
            <label className="search-field">
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search invoice, trip, or client" />
            </label>
            <button type="button" className="button button-primary" disabled={!availableTrips.length} onClick={() => setView("Trips to invoice")}>New invoice</button>
          </div>
          <section className="table-card">
            <div className="table-scroll">
              <table>
                <thead><tr><th>DATE / INVOICE</th><th>TRIP / CLIENT</th><th>DESCRIPTION</th><th>GOING</th><th>RETURN</th><th>TAX</th><th>TOTAL</th><th /></tr></thead>
                <tbody>
                  {loading ? <tr><td className="empty-row" colSpan={8}>Loading invoices…</td></tr> : filteredInvoices.length === 0 ? <tr><td className="empty-row" colSpan={8}>{query ? "No invoices match your search." : "No trip invoices yet."}</td></tr> : filteredInvoices.map((invoice) => {
                    const base = Number(invoice.goingAmount) + Number(invoice.returnAmount);
                    const tax = invoice.isTaxable ? base * Number(invoice.taxRate) / 100 : 0;
                    return (
                      <tr key={invoice.id}>
                        <td><div className="entry-title">{invoice.invoiceNumber}</div><div className="entry-subtitle">{displayDate(invoice.invoiceDate)}</div></td>
                        <td><div className="entry-title">{invoice.trip.consignmentNumber}</div><div className="entry-subtitle">{invoice.trip.client.name}</div></td>
                        <td className="invoice-description-cell">{invoice.description}</td>
                        <td>{money.format(Number(invoice.goingAmount))}</td>
                        <td>{money.format(Number(invoice.returnAmount))}</td>
                        <td>{invoice.isTaxable ? `${invoice.taxRate}% · ${money.format(tax)}` : "Non-taxable"}</td>
                        <td className="amount-value">{money.format(base + tax)}</td>
                        <td><div className="table-actions"><button type="button" className="table-action" onClick={() => editInvoice(invoice)}>Edit</button><button type="button" className="table-action" onClick={() => printInvoice(invoice)}>Print</button><DeleteRecordButton kind="invoices" id={invoice.id} label={`invoice ${invoice.invoiceNumber}`} onDeleted={async () => { await loadRecords(); setNotice("Invoice deleted."); }} onError={setError} /></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="table-footer"><span>{filteredInvoices.length} invoices</span><span>Invoice company: SALINKA</span></div>
          </section>
        </>
      )}

      {view === "Trips to invoice" && !form && (
        <section className="table-card">
          <div className="table-scroll">
            <table>
              <thead><tr><th>DATE / CONSIGNMENT</th><th>CLIENT</th><th>ROUTE</th><th>TRUCK</th><th>CARGO / CONTAINER</th><th>ACTIONS</th></tr></thead>
              <tbody>
                {loading ? <tr><td className="empty-row" colSpan={6}>Loading trips…</td></tr> : availableTrips.length === 0 ? <tr><td className="empty-row" colSpan={6}>Every trip already has an invoice.</td></tr> : availableTrips.map((trip) => (
                  <tr key={trip.id}>
                    <td><div className="entry-title">{trip.consignmentNumber}</div><div className="entry-subtitle">{displayDate(trip.tripDate)}</div></td>
                    <td>{trip.client.name}</td>
                    <td>{trip.startingPoint}<div className="entry-subtitle">to {trip.destination}</div></td>
                    <td>{trip.truck.registration}</td>
                    <td>{trip.containerNumber || trip.cargoDescription || trip.cargoType}</td>
                    <td><div className="table-actions"><button type="button" className="table-action" onClick={() => startInvoice(trip)}>Create invoice</button><DeleteRecordButton kind="trips" id={trip.id} label={`trip ${trip.consignmentNumber}`} onDeleted={async () => { await loadRecords(); setNotice("Trip and its invoice deleted."); }} onError={setError} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-footer"><span>{availableTrips.length} trips ready to invoice</span><span>Amounts and tax are entered in the invoice form</span></div>
        </section>
      )}

      {printing && (
        <section className="print-document" role="dialog" aria-label={`Invoice ${printing.invoiceNumber}`}>
          <div className="print-header">
            <div><div className="print-brand">SALINKA</div><div className="print-caption">TRANSPORT SERVICES</div></div>
            <div className="print-title">INVOICE</div>
          </div>
          <div className="print-meta">
            <div><strong>Invoice number</strong><span>{printing.invoiceNumber}</span></div>
            <div><strong>Date</strong><span>{displayDate(printing.invoiceDate)}</span></div>
            <div><strong>Bill to</strong><span>{printing.trip.client.name}</span></div>
            <div><strong>Trip</strong><span>{printing.trip.consignmentNumber}</span></div>
            <div><strong>Truck</strong><span>{printing.trip.truck.registration}</span></div>
            <div><strong>Route</strong><span>{printing.trip.startingPoint} to {printing.trip.destination}</span></div>
          </div>
          <div className="invoice-print-description">{printing.description}</div>
          <table className="print-table">
            <thead><tr><th>DESCRIPTION</th><th>AMOUNT (KES)</th></tr></thead>
            <tbody>
              <tr><td>Going</td><td>{money.format(Number(printing.goingAmount))}</td></tr>
              <tr><td>Return</td><td>{money.format(Number(printing.returnAmount))}</td></tr>
              <tr><td>Subtotal</td><td>{money.format(Number(printing.goingAmount) + Number(printing.returnAmount))}</td></tr>
              <tr><td>{printing.isTaxable ? `Tax (${printing.taxRate}%)` : "Tax (non-taxable)"}</td><td>{money.format(printing.isTaxable ? (Number(printing.goingAmount) + Number(printing.returnAmount)) * Number(printing.taxRate) / 100 : 0)}</td></tr>
            </tbody>
          </table>
          <div className="print-total"><strong>Total</strong><strong>{money.format((Number(printing.goingAmount) + Number(printing.returnAmount)) * (1 + (printing.isTaxable ? Number(printing.taxRate) / 100 : 0)))}</strong></div>
          <div className="print-only-actions"><button type="button" className="button button-secondary" onClick={() => setPrinting(null)}>Close</button><button type="button" className="button button-primary" onClick={() => window.print()}>Print invoice</button></div>
        </section>
      )}
    </>
  );
}

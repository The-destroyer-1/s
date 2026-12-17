"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import DeleteRecordButton from "../delete-record-button";

type Bill = {
  id: string;
  billNumber: string;
  billDate: string;
  supplierName: string;
  description: string;
  amount: string;
  status: "Received" | "Paid";
  paidAt: string | null;
  paymentMethod: string | null;
};

type Action = "received" | "paid";

const money = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  maximumFractionDigits: 2,
});

function today() {
  return new Date().toISOString().slice(0, 10);
}

function displayDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function BillRegister() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [action, setAction] = useState<Action>("received");
  const [billNumber, setBillNumber] = useState("");
  const [billDate, setBillDate] = useState(today());
  const [supplierName, setSupplierName] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [billId, setBillId] = useState("");
  const [paidAt, setPaidAt] = useState(today());
  const [paymentMethod, setPaymentMethod] = useState("Bank transfer");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadBills() {
    const response = await fetch("/api/bills");
    const rows = await response.json();
    if (!response.ok) throw new Error(rows.error ?? "Could not load bills.");
    setBills(rows as Bill[]);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/bills")
      .then(async (response) => {
        const rows = await response.json();
        if (!response.ok) throw new Error(rows.error ?? "Could not load bills.");
        if (active) setBills(rows as Bill[]);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load bills.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const unpaidBills = useMemo(() => bills.filter((bill) => bill.status === "Received"), [bills]);
  const selectedBill = unpaidBills.find((bill) => bill.id === billId);
  const outstandingTotal = unpaidBills.reduce((sum, bill) => sum + Number(bill.amount), 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = action === "received"
      ? { action, billNumber, billDate, supplierName, description, amount }
      : { action, billId, paidAt, paymentMethod };
    try {
      const response = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this bill.");
      await loadBills();
      setNotice(action === "received" ? "Supplier invoice recorded as received." : "Bill payment recorded.");
      if (action === "received") {
        setBillNumber("");
        setBillDate(today());
        setSupplierName("");
        setDescription("");
        setAmount("");
      } else {
        setBillId("");
        setPaidAt(today());
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this bill.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <section className="stat-grid cash-stat-grid" aria-label="Bills summary">
        <article className="stat-card">
          <div className="stat-top"><span className="stat-label">Unpaid bills</span><span className="stat-icon stat-icon-orange">₭</span></div>
          <div className="stat-value">{loading ? "—" : unpaidBills.length}</div>
          <div className="stat-foot">Awaiting payment</div>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span className="stat-label">Outstanding amount</span><span className="stat-icon stat-icon-purple">Σ</span></div>
          <div className="stat-value stat-value-currency">{loading ? "—" : money.format(outstandingTotal)}</div>
          <div className="stat-foot">Across received invoices</div>
        </article>
      </section>

      <section className="expense-form bill-form">
        <div className="catalog-tabs" role="tablist" aria-label="Bill action">
          {([
            ["received", "Receive an invoice"],
            ["paid", "Pay a bill"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={action === value}
              className={`catalog-tab ${action === value ? "catalog-tab-active" : ""}`}
              onClick={() => {
                setAction(value);
                setError("");
                setNotice("");
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={submit}>
          {action === "received" ? (
            <>
              <div className="form-heading">
                <div><h2>Record supplier invoice</h2><p>Save the bill as received so it can be paid later.</p></div>
              </div>
              <div className="form-grid register-grid">
                <label className="field"><span>Bill / invoice number <b>*</b></span><input required maxLength={60} value={billNumber} onChange={(event) => setBillNumber(event.target.value)} /></label>
                <label className="field"><span>Supplier <b>*</b></span><input required maxLength={120} value={supplierName} onChange={(event) => setSupplierName(event.target.value)} placeholder="Supplier or account name" /></label>
                <label className="field"><span>Invoice date <b>*</b></span><input type="date" required value={billDate} onChange={(event) => setBillDate(event.target.value)} /></label>
                <label className="field"><span>Amount (KES) <b>*</b></span><input type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
                <label className="field field-wide"><span>Description <b>*</b></span><textarea rows={2} required maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
              </div>
              <div className="form-actions"><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : "Record received bill"}</button></div>
            </>
          ) : (
            <>
              <div className="form-heading">
                <div><h2>Record bill payment</h2><p>Choose an unpaid bill to mark it paid.</p></div>
              </div>
              <div className="form-grid register-grid">
                <label className="field field-wide">
                  <span>Unpaid bill <b>*</b></span>
                  <select required value={billId} onChange={(event) => setBillId(event.target.value)}>
                    <option value="">Select a received bill</option>
                    {unpaidBills.map((bill) => <option key={bill.id} value={bill.id}>{bill.supplierName} · {bill.billNumber} · {money.format(Number(bill.amount))}</option>)}
                  </select>
                </label>
                <label className="field"><span>Payment date <b>*</b></span><input type="date" required value={paidAt} onChange={(event) => setPaidAt(event.target.value)} /></label>
                <label className="field"><span>Payment method <b>*</b></span><select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option>Bank transfer</option><option>Cash</option><option>Mobile money</option><option>Cheque</option><option>Other</option></select></label>
              </div>
              {selectedBill && <div className="bill-payment-summary"><strong>{selectedBill.supplierName}</strong><span>{selectedBill.billNumber} · {selectedBill.description}</span><b>{money.format(Number(selectedBill.amount))}</b></div>}
              <div className="form-actions"><button type="submit" className="button button-primary" disabled={saving || !unpaidBills.length}>{saving ? "Saving…" : "Mark bill paid"}</button></div>
            </>
          )}
        </form>
      </section>

      <div className="section-title-row">
        <div><h2>Bill register</h2><p>{bills.length} received invoice{bills.length === 1 ? "" : "s"}</p></div>
      </div>
      <section className="table-card">
        <div className="table-scroll">
          <table>
            <thead><tr><th>INVOICE / DATE</th><th>SUPPLIER</th><th>DESCRIPTION</th><th>AMOUNT</th><th>STATUS</th><th>PAID DATE / METHOD</th><th /></tr></thead>
            <tbody>
              {loading ? <tr><td className="empty-row" colSpan={7}>Loading bills…</td></tr> : bills.length === 0 ? <tr><td className="empty-row" colSpan={7}>No bills recorded yet.</td></tr> : bills.map((bill) => (
                <tr key={bill.id}>
                  <td><div className="entry-title">{bill.billNumber}</div><div className="entry-subtitle">{displayDate(bill.billDate)}</div></td>
                  <td>{bill.supplierName}</td>
                  <td>{bill.description}</td>
                  <td className="amount-value">{money.format(Number(bill.amount))}</td>
                  <td><span className={`category-pill ${bill.status === "Paid" ? "status-active" : "bill-status-received"}`}>{bill.status}</span></td>
                  <td>{bill.paidAt ? `${displayDate(bill.paidAt)} · ${bill.paymentMethod}` : "—"}</td>
                  <td><DeleteRecordButton kind="bills" id={bill.id} label={`bill ${bill.billNumber}`} onDeleted={async () => { await loadBills(); setNotice("Bill and payment record deleted."); }} onError={setError} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>{bills.length} bills</span><span>{unpaidBills.length} awaiting payment</span></div>
      </section>
    </>
  );
}

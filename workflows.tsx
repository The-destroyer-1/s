"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import DeleteRecordButton from "../delete-record-button";

type Supplier = { id: string; name: string };
type Part = { id: string; code: string; name: string; unit: string; currentStock: string; purchasePrice: string };
type Truck = { id: string; registration: string; status: string };
type OrderItem = {
  id: string;
  quantityOrdered: string;
  quantityReceived: string;
  unitPrice: string;
  sparePart: { id: string; code: string; name: string; unit: string };
};
type Order = {
  id: string;
  orderNumber: string;
  status: string;
  createdAt: string;
  supplier: { name: string; address?: string | null };
  items: OrderItem[];
  receipts: { id: string; receiptNumber: string; receivedAt: string; status: string }[];
};
type Receipt = {
  id: string;
  receiptNumber: string;
  receivedAt: string;
  status: string;
  approvedAt: string | null;
  approvedBy: string | null;
  order: { id: string; orderNumber: string };
  supplier: { name: string };
  items: {
    id: string;
    quantity: string;
    unitPrice: string;
    orderItem: { sparePart: { code: string; name: string; unit: string } };
  }[];
};
type Issue = {
  id: string;
  issueNumber: string;
  issuedAt: string;
  quantity: string;
  receivedBy: string;
  description: string | null;
  sparePart: { name: string; code: string; unit: string };
  truck: { registration: string };
  owner: { name: string };
};
type Line = { itemId: string; quantity: string; unitPrice: string };
type View = "orders" | "receipts" | "issues";

function today() {
  return new Date().toISOString().slice(0, 10);
}

function displayDate(value: string) {
  return new Date(value).toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export default function StockWorkflows() {
  const [view, setView] = useState<View>("orders");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [approverName, setApproverName] = useState("");
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [supplierId, setSupplierId] = useState("");
  const [orderLines, setOrderLines] = useState<Line[]>([{ itemId: "", quantity: "1", unitPrice: "0" }]);
  const [orderId, setOrderId] = useState("");
  const [receiptLines, setReceiptLines] = useState<Line[]>([{ itemId: "", quantity: "1", unitPrice: "0" }]);
  const [receiptDate, setReceiptDate] = useState(today());
  const [receiptConfirmed, setReceiptConfirmed] = useState(false);
  const [issueForm, setIssueForm] = useState({ sparePartId: "", truckId: "", issuedAt: today(), quantity: "", receivedBy: "", description: "" });

  async function loadAll() {
    const responses = await Promise.all([
      fetch("/api/suppliers"),
      fetch("/api/spare-parts"),
      fetch("/api/trucks"),
      fetch("/api/purchasing/orders"),
      fetch("/api/purchasing/receipts"),
      fetch("/api/stock/issues"),
    ]);
    const results = await Promise.all(responses.map((response) => response.json()));
    const failed = responses.findIndex((response) => !response.ok);
    if (failed >= 0) throw new Error(results[failed].error ?? "Could not load stock records.");
    setSuppliers(results[0] as Supplier[]);
    setParts(results[1] as Part[]);
    setTrucks(results[2] as Truck[]);
    setOrders(results[3] as Order[]);
    setReceipts(results[4] as Receipt[]);
    setIssues(results[5] as Issue[]);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/suppliers"),
      fetch("/api/spare-parts"),
      fetch("/api/trucks"),
      fetch("/api/purchasing/orders"),
      fetch("/api/purchasing/receipts"),
      fetch("/api/stock/issues"),
    ])
      .then(async (responses) => {
        const results = await Promise.all(responses.map((response) => response.json()));
        const failed = responses.findIndex((response) => !response.ok);
        if (failed >= 0) throw new Error(results[failed].error ?? "Could not load stock records.");
        if (active) {
          setSuppliers(results[0] as Supplier[]);
          setParts(results[1] as Part[]);
          setTrucks(results[2] as Truck[]);
          setOrders(results[3] as Order[]);
          setReceipts(results[4] as Receipt[]);
          setIssues(results[5] as Issue[]);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load stock records.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const availableOrders = useMemo(() => orders.filter((order) => order.status !== "Received"), [orders]);
  const selectedOrder = orders.find((order) => order.id === orderId);

  function addLine(lines: Line[], setLines: (value: Line[]) => void, isReceipt: boolean) {
    const firstItem = isReceipt
      ? selectedOrder?.items.find((item) => Number(item.quantityOrdered) > Number(item.quantityReceived))
      : parts[0];
    setLines([...lines, {
      itemId: firstItem ? (isReceipt ? (firstItem as OrderItem).id : (firstItem as Part).id) : "",
      quantity: "1",
      unitPrice: firstItem && "purchasePrice" in firstItem ? firstItem.purchasePrice : firstItem && "unitPrice" in firstItem ? firstItem.unitPrice : "0",
    }]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      let endpoint = "";
      let body: Record<string, unknown> = {};
      if (view === "orders") {
        endpoint = "/api/purchasing/orders";
        body = {
          supplierId,
          items: orderLines.map((line) => ({ sparePartId: line.itemId, quantity: line.quantity, unitPrice: line.unitPrice })),
        };
      } else if (view === "receipts") {
        endpoint = "/api/purchasing/receipts";
        body = {
          orderId,
          receivedAt: receiptDate,
          confirmed: receiptConfirmed,
          items: receiptLines.map((line) => ({ orderItemId: line.itemId, quantity: line.quantity, unitPrice: line.unitPrice })),
        };
      } else {
        endpoint = "/api/stock/issues";
        body = issueForm;
      }
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this stock transaction.");
      await loadAll();
      setShowForm(false);
      setNotice(view === "orders"
        ? `Purchase order ${result.orderNumber} saved. Print it or save it as PDF from the order list.`
        : view === "receipts"
          ? `Goods receipt ${result.receiptNumber} saved as pending approval. Stock has not increased.`
          : `Issue ${result.issueNumber} saved.`);
      setSupplierId("");
      setOrderLines([{ itemId: "", quantity: "1", unitPrice: "0" }]);
      setOrderId("");
      setReceiptLines([{ itemId: "", quantity: "1", unitPrice: "0" }]);
      setReceiptConfirmed(false);
      setIssueForm({ sparePartId: "", truckId: "", issuedAt: today(), quantity: "", receivedBy: "", description: "" });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this stock transaction.");
    } finally {
      setSaving(false);
    }
  }

  function changeView(next: View) {
    setView(next);
    setShowForm(false);
    setError("");
    setNotice("");
  }

  async function approveReceipt(receiptId: string) {
    setError("");
    setNotice("");
    if (!approverName.trim()) {
      setError("Enter the approver name before approving stock-in.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/purchasing/receipts/${receiptId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvedBy: approverName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not approve this goods receipt.");
      await loadAll();
      setNotice(`${result.receiptNumber} approved. The received goods are now in stock.`);
    } catch (approvalError) {
      setError(approvalError instanceof Error ? approvalError.message : "Could not approve this goods receipt.");
    } finally {
      setSaving(false);
    }
  }

  function printPurchaseOrder(order: Order) {
    setPrintOrder(order);
    window.setTimeout(() => window.print(), 100);
  }

  function lineEditor(
    lines: Line[],
    setLines: (value: Line[]) => void,
    isReceipt: boolean,
  ) {
    const choices = isReceipt
      ? (selectedOrder?.items ?? []).filter((item) => Number(item.quantityOrdered) > Number(item.quantityReceived))
      : parts;
    return (
      <>
        {lines.map((line, index) => (
          <div className="line-editor" key={`${index}-${line.itemId}`}>
            <label className="field"><span>{isReceipt ? "Purchase-order item" : "Spare part"} <b>*</b></span>
              <select required value={line.itemId} onChange={(event) => {
                const selected = choices.find((item) => item.id === event.target.value);
                const next = [...lines];
                next[index] = {
                  ...line,
                  itemId: event.target.value,
                  unitPrice: selected && "unitPrice" in selected ? selected.unitPrice : selected && "purchasePrice" in selected ? selected.purchasePrice : line.unitPrice,
                };
                setLines(next);
              }}>
                <option value="">Select item</option>
                {choices.map((item) => <option key={item.id} value={item.id}>{isReceipt ? `${(item as OrderItem).sparePart.code} — ${(item as OrderItem).sparePart.name} · ${Number((item as OrderItem).quantityOrdered) - Number((item as OrderItem).quantityReceived)} outstanding` : `${(item as Part).code} — ${(item as Part).name}`}</option>)}
              </select>
            </label>
            <label className="field"><span>Quantity <b>*</b></span><input type="number" min="0.01" step="0.01" required value={line.quantity} onChange={(event) => { const next = [...lines]; next[index] = { ...line, quantity: event.target.value }; setLines(next); }} /></label>
            <label className="field"><span>Unit price (KES) <b>*</b></span><input type="number" min="0" step="0.01" required value={line.unitPrice} onChange={(event) => { const next = [...lines]; next[index] = { ...line, unitPrice: event.target.value }; setLines(next); }} /></label>
            {lines.length > 1 && <button className="remove-line" type="button" onClick={() => setLines(lines.filter((_, lineIndex) => lineIndex !== index))}>Remove</button>}
          </div>
        ))}
        <button className="add-line" type="button" onClick={() => addLine(lines, setLines, isReceipt)}>+ Add item</button>
      </>
    );
  }

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      <div className="catalog-tabs" role="tablist" aria-label="Stock workflow">
        <button type="button" role="tab" aria-selected={view === "orders"} className={view === "orders" ? "catalog-tab catalog-tab-active" : "catalog-tab"} onClick={() => changeView("orders")}>Purchase orders <span>{orders.length}</span></button>
        <button type="button" role="tab" aria-selected={view === "receipts"} className={view === "receipts" ? "catalog-tab catalog-tab-active" : "catalog-tab"} onClick={() => changeView("receipts")}>Receive stock</button>
        <button type="button" role="tab" aria-selected={view === "issues"} className={view === "issues" ? "catalog-tab catalog-tab-active" : "catalog-tab"} onClick={() => changeView("issues")}>Parts supplied <span>{issues.length}</span></button>
      </div>
      <div className="register-toolbar">
        <span className="secure-label">Stock balances: {parts.reduce((sum, part) => sum + Number(part.currentStock), 0).toLocaleString("en-KE")} total units</span>
        <button type="button" className="button button-primary" disabled={view === "orders" ? suppliers.length === 0 || parts.length === 0 : view === "receipts" ? availableOrders.length === 0 : trucks.length === 0 || parts.length === 0} onClick={() => { setShowForm(true); setError(""); setNotice(""); }}>{view === "orders" ? "Create LPO" : view === "receipts" ? "Record GRN" : "Issue parts"}</button>
      </div>
      {showForm && (
        <form className="expense-form register-form" onSubmit={submit}>
          <div className="form-heading"><div><h2>{view === "orders" ? "New local purchase order" : view === "receipts" ? "Receive goods" : "Issue spare parts to truck"}</h2><p>{view === "issues" ? "Stock is issued using oldest received lots first." : view === "receipts" ? "Partial receipts are allowed; quantities cannot exceed the open order." : "Select a supplier and add one or more spare-part lines."}</p></div></div>
          {view === "orders" && <>
            <div className="form-grid register-grid"><label className="field"><span>Supplier <b>*</b></span><select required value={supplierId} onChange={(event) => setSupplierId(event.target.value)}><option value="">Select supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label></div>
            {lineEditor(orderLines, setOrderLines, false)}
          </>}
          {view === "receipts" && <>
            <div className="form-grid register-grid">
              <label className="field"><span>Purchase order <b>*</b></span><select required value={orderId} onChange={(event) => { setOrderId(event.target.value); setReceiptLines([{ itemId: "", quantity: "1", unitPrice: "0" }]); setReceiptConfirmed(false); }}><option value="">Select open LPO</option>{availableOrders.map((order) => <option key={order.id} value={order.id}>{order.orderNumber} — {order.supplier.name} ({order.status})</option>)}</select></label>
              <label className="field"><span>Received date <b>*</b></span><input type="date" required value={receiptDate} onChange={(event) => setReceiptDate(event.target.value)} /></label>
            </div>
            {orderId && lineEditor(receiptLines, setReceiptLines, true)}
            {orderId && <label className="confirm-goods"><input type="checkbox" required checked={receiptConfirmed} onChange={(event) => setReceiptConfirmed(event.target.checked)} /><span>I confirm all goods listed on this GRN were physically received and checked.</span></label>}
          </>}
          {view === "issues" && <div className="form-grid register-grid">
            <label className="field"><span>Spare part <b>*</b></span><select required value={issueForm.sparePartId} onChange={(event) => setIssueForm({ ...issueForm, sparePartId: event.target.value })}><option value="">Select part</option>{parts.map((part) => <option key={part.id} value={part.id}>{part.code} — {part.name} ({part.currentStock} {part.unit} available)</option>)}</select></label>
            <label className="field"><span>Going to vehicle <b>*</b></span><select required value={issueForm.truckId} onChange={(event) => setIssueForm({ ...issueForm, truckId: event.target.value })}><option value="">Select vehicle</option>{trucks.filter((truck) => truck.status === "Active").map((truck) => <option key={truck.id} value={truck.id}>{truck.registration}</option>)}</select></label>
            <label className="field"><span>Quantity <b>*</b></span><input type="number" min="0.01" step="0.01" required value={issueForm.quantity} onChange={(event) => setIssueForm({ ...issueForm, quantity: event.target.value })} /></label>
            <label className="field"><span>Issue date <b>*</b></span><input type="date" required value={issueForm.issuedAt} onChange={(event) => setIssueForm({ ...issueForm, issuedAt: event.target.value })} /></label>
            <label className="field"><span>Received by <b>*</b></span><input required maxLength={120} value={issueForm.receivedBy} onChange={(event) => setIssueForm({ ...issueForm, receivedBy: event.target.value })} /></label>
            <label className="field field-wide"><span>Reason / description</span><textarea rows={2} maxLength={500} value={issueForm.description} onChange={(event) => setIssueForm({ ...issueForm, description: event.target.value })} /></label>
          </div>}
          <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : "Save transaction"}</button></div>
        </form>
      )}
      <section className="table-card">
        <div className="table-scroll">
          {view === "orders" ? <table>
            <thead><tr><th>LPO NO.</th><th>SUPPLIER</th><th>ITEMS</th><th>TOTAL</th><th>STATUS</th><th>RECEIPTS</th><th>DATE</th><th /></tr></thead>
            <tbody>{loading ? <tr><td className="empty-row" colSpan={8}>Loading purchase orders…</td></tr> : orders.length === 0 ? <tr><td className="empty-row" colSpan={8}>No purchase orders created.</td></tr> : orders.map((order) => {
              const total = order.items.reduce((sum, item) => sum + Number(item.quantityOrdered) * Number(item.unitPrice), 0);
              return <tr key={order.id}><td className="entry-title">{order.orderNumber}</td><td>{order.supplier.name}</td><td>{order.items.map((item) => `${item.sparePart.code} × ${item.quantityOrdered}`).join(", ")}</td><td>{new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(total)}</td><td><span className="category-pill">{order.status}</span></td><td>{order.receipts?.length ?? 0}</td><td>{displayDate(order.createdAt)}</td><td><div className="table-actions"><button type="button" className="table-action" onClick={() => printPurchaseOrder(order)}>Print / Save PDF</button><DeleteRecordButton kind="purchase-orders" id={order.id} label={`purchase order ${order.orderNumber}`} onDeleted={async () => { await loadAll(); setNotice("Purchase order and linked receipt/stock records deleted."); }} onError={setError} /></div></td></tr>;
            })}</tbody>
          </table> : view === "receipts" ? <table>
            <thead><tr><th>GRN NO.</th><th>DATE</th><th>LPO / SUPPLIER</th><th>GOODS CONFIRMED</th><th>STATUS</th><th>APPROVED BY</th><th>APPROVE STOCK-IN</th><th>ACTIONS</th></tr></thead>
            <tbody>{loading ? <tr><td className="empty-row" colSpan={8}>Loading goods receipts…</td></tr> : receipts.length === 0 ? <tr><td className="empty-row" colSpan={8}>No goods receipts recorded.</td></tr> : receipts.map((receipt) => <tr key={receipt.id}><td className="entry-title">{receipt.receiptNumber}</td><td>{displayDate(receipt.receivedAt)}</td><td>{receipt.order.orderNumber}<div className="entry-subtitle">{receipt.supplier.name}</div></td><td>{receipt.items.map((item) => `${item.orderItem.sparePart.code} × ${item.quantity}`).join(", ")}</td><td><span className={`category-pill ${receipt.status === "Approved" ? "status-active" : ""}`}>{receipt.status}</span></td><td>{receipt.approvedBy ?? "—"}</td><td>{receipt.status === "Pending approval" ? <div className="approval-cell"><input aria-label={`Approver for ${receipt.receiptNumber}`} value={approverName} maxLength={120} onChange={(event) => setApproverName(event.target.value)} placeholder="Approver name" /><button type="button" className="table-action" disabled={saving} onClick={() => void approveReceipt(receipt.id)}>Approve</button></div> : receipt.approvedAt ? displayDate(receipt.approvedAt) : "—"}</td><td><DeleteRecordButton kind="goods-receipts" id={receipt.id} label={`goods receipt ${receipt.receiptNumber}`} onDeleted={async () => { await loadAll(); setNotice("Goods receipt and linked stock movements deleted."); }} onError={setError} /></td></tr>)}</tbody>
          </table> : <table>
            <thead><tr><th>ISSUE NO.</th><th>DATE</th><th>PART</th><th>GOING TO VEHICLE</th><th>QUANTITY</th><th>RECEIVED BY</th><th>ACTIONS</th></tr></thead>
            <tbody>{loading ? <tr><td className="empty-row" colSpan={7}>Loading parts supplied…</td></tr> : issues.length === 0 ? <tr><td className="empty-row" colSpan={7}>No parts supplied yet.</td></tr> : issues.map((issue) => <tr key={issue.id}><td className="entry-title">{issue.issueNumber}</td><td>{displayDate(issue.issuedAt)}</td><td>{issue.sparePart.code} — {issue.sparePart.name}</td><td>{issue.truck.registration}</td><td>{issue.quantity} {issue.sparePart.unit}</td><td>{issue.receivedBy}</td><td><DeleteRecordButton kind="stock-issues" id={issue.id} label={`stock issue ${issue.issueNumber}`} onDeleted={async () => { await loadAll(); setNotice("Stock issue deleted and quantities restored."); }} onError={setError} /></td></tr>)}</tbody>
          </table>}
        </div>
        <div className="table-footer"><span>{view === "orders" ? orders.length : view === "receipts" ? receipts.length : issues.length} records</span><span className="secure-label">FIFO lot valuation tracked per transaction</span></div>
      </section>
      {printOrder && (
        <section className="print-document" aria-label="Purchase order print preview">
          <div className="print-header">
            <div><div className="print-brand">SALINKA</div><div className="print-caption">TRANSPORT ERP</div></div>
            <div className="print-title">LOCAL PURCHASE ORDER</div>
          </div>
          <div className="print-meta">
            <div><strong>Purchase order</strong><span>{printOrder.orderNumber}</span></div>
            <div><strong>Date</strong><span>{displayDate(printOrder.createdAt)}</span></div>
            <div><strong>Supplier</strong><span>{printOrder.supplier.name}</span></div>
            {printOrder.supplier.address && <div><strong>Address</strong><span>{printOrder.supplier.address}</span></div>}
            <div><strong>Status</strong><span>{printOrder.status}</span></div>
          </div>
          <table className="print-table">
            <thead><tr><th>ITEM CODE</th><th>DESCRIPTION</th><th>QTY</th><th>UNIT</th><th>UNIT PRICE</th><th>LINE TOTAL</th></tr></thead>
            <tbody>{printOrder.items.map((item) => <tr key={item.id}><td>{item.sparePart.code}</td><td>{item.sparePart.name}</td><td>{item.quantityOrdered}</td><td>{item.sparePart.unit}</td><td>{new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(Number(item.unitPrice))}</td><td>{new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(Number(item.quantityOrdered) * Number(item.unitPrice))}</td></tr>)}</tbody>
          </table>
          <div className="print-total"><strong>Total</strong><span>{new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(printOrder.items.reduce((sum, item) => sum + Number(item.quantityOrdered) * Number(item.unitPrice), 0))}</span></div>
          <div className="print-signatures"><span>Prepared by: ____________________</span><span>Approved by: ____________________</span><span>Supplier signature: ____________________</span></div>
          <div className="print-only-actions"><button type="button" className="button button-secondary" onClick={() => setPrintOrder(null)}>Close</button><button type="button" className="button button-primary" onClick={() => window.print()}>Print / Save PDF</button></div>
        </section>
      )}
    </>
  );
}

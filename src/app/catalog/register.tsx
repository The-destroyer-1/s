"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import DeleteRecordButton from "../delete-record-button";

type Contact = {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  kraPin: string | null;
  contactPerson: string | null;
};
type Supplier = Contact;
type Part = {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string | null;
  unit: string;
  minimumStock: string;
  currentStock: string;
  purchasePrice: string;
  supplierId: string | null;
  supplier: { id: string; name: string } | null;
};
type Kind = "suppliers" | "clients" | "spare-parts";

const categories = [
  "Lubricants",
  "Engine and cooling",
  "Steering and suspension",
  "Brake system",
  "Transmission and clutch",
  "Body parts",
  "Electrical",
  "Miscellaneous",
];
const contactBlank = { name: "", phone: "", email: "", address: "", kraPin: "", contactPerson: "" };
const partBlank = {
  code: "",
  name: "",
  category: categories[0],
  description: "",
  unit: "Piece",
  minimumStock: "0",
  currentStock: "0",
  purchasePrice: "0",
  supplierId: "",
};

export default function CatalogRegister() {
  const [kind, setKind] = useState<Kind>("suppliers");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [clients, setClients] = useState<Contact[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [contactForm, setContactForm] = useState(contactBlank);
  const [partForm, setPartForm] = useState(partBlank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");

  async function loadCatalog() {
    const [supplierResponse, clientResponse, partResponse] = await Promise.all([
      fetch("/api/suppliers"),
      fetch("/api/clients"),
      fetch("/api/spare-parts"),
    ]);
    const [supplierRows, clientRows, partRows] = await Promise.all([
      supplierResponse.json(), clientResponse.json(), partResponse.json(),
    ]);
    if (!supplierResponse.ok) throw new Error(supplierRows.error ?? "Could not load suppliers.");
    if (!clientResponse.ok) throw new Error(clientRows.error ?? "Could not load clients.");
    if (!partResponse.ok) throw new Error(partRows.error ?? "Could not load spare parts.");
    setSuppliers(supplierRows as Supplier[]);
    setClients(clientRows as Contact[]);
    setParts(partRows as Part[]);
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/suppliers"), fetch("/api/clients"), fetch("/api/spare-parts")])
      .then(async ([supplierResponse, clientResponse, partResponse]) => {
        const [supplierRows, clientRows, partRows] = await Promise.all([
          supplierResponse.json(), clientResponse.json(), partResponse.json(),
        ]);
        if (!supplierResponse.ok) throw new Error(supplierRows.error ?? "Could not load suppliers.");
        if (!clientResponse.ok) throw new Error(clientRows.error ?? "Could not load clients.");
        if (!partResponse.ok) throw new Error(partRows.error ?? "Could not load spare parts.");
        if (active) {
          setSuppliers(supplierRows as Supplier[]);
          setClients(clientRows as Contact[]);
          setParts(partRows as Part[]);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load register data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const records = kind === "suppliers" ? suppliers : kind === "clients" ? clients : parts;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return records.filter((record) => {
      const searchable = "code" in record
        ? [record.code, record.name, record.category, record.supplier?.name ?? ""]
        : [record.name, record.phone ?? "", record.email ?? "", record.kraPin ?? ""];
      return searchable.some((value) => value.toLowerCase().includes(needle));
    });
  }, [records, query]);

  function startCreate() {
    setEditingId(null);
    setContactForm(contactBlank);
    setPartForm(partBlank);
    setShowForm(true);
    setError("");
    setNotice("");
  }

  function editRecord(record: Contact | Part) {
    setEditingId(record.id);
    if ("code" in record) {
      setPartForm({
        code: record.code,
        name: record.name,
        category: record.category,
        description: record.description ?? "",
        unit: record.unit,
        minimumStock: record.minimumStock,
        currentStock: record.currentStock,
        purchasePrice: record.purchasePrice,
        supplierId: record.supplierId ?? "",
      });
    } else {
      setContactForm({
        name: record.name,
        phone: record.phone ?? "",
        email: record.email ?? "",
        address: record.address ?? "",
        kraPin: record.kraPin ?? "",
        contactPerson: record.contactPerson ?? "",
      });
    }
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
      const endpoint = kind === "spare-parts" ? "spare-parts" : kind;
      const response = await fetch(editingId ? `/api/${endpoint}/${editingId}` : `/api/${endpoint}`, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "spare-parts" ? partForm : contactForm),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save this record.");
      await loadCatalog();
      setShowForm(false);
      setEditingId(null);
      setNotice(editingId ? "Record updated." : "Record added.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this record.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
      <div className="catalog-tabs" role="tablist" aria-label="Catalog registers">
        <button type="button" role="tab" aria-selected={kind === "suppliers"} className={kind === "suppliers" ? "catalog-tab catalog-tab-active" : "catalog-tab"} onClick={() => { setKind("suppliers"); setShowForm(false); setQuery(""); }}>Suppliers <span>{suppliers.length}</span></button>
        <button type="button" role="tab" aria-selected={kind === "clients"} className={kind === "clients" ? "catalog-tab catalog-tab-active" : "catalog-tab"} onClick={() => { setKind("clients"); setShowForm(false); setQuery(""); }}>Clients <span>{clients.length}</span></button>
        <button type="button" role="tab" aria-selected={kind === "spare-parts"} className={kind === "spare-parts" ? "catalog-tab catalog-tab-active" : "catalog-tab"} onClick={() => { setKind("spare-parts"); setShowForm(false); setQuery(""); }}>Spare parts <span>{parts.length}</span></button>
      </div>
      <div className="register-toolbar">
        <label className="search-field"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${kind === "spare-parts" ? "code, part or category" : `${kind} by name or contact`}`} /></label>
        <button type="button" className="button button-primary" onClick={startCreate}>Add {kind === "spare-parts" ? "part" : kind.slice(0, -1)}</button>
      </div>
      {showForm && (
        <form className="expense-form register-form" onSubmit={submit}>
          <div className="form-heading"><div><h2>{editingId ? "Edit" : "New"} {kind === "spare-parts" ? "spare part" : kind.slice(0, -1)}</h2><p>Changes are saved to the shared database.</p></div></div>
          {kind === "spare-parts" ? (
            <div className="form-grid register-grid">
              <label className="field"><span>Part code <b>*</b></span><input required maxLength={40} value={partForm.code} onChange={(e) => setPartForm({ ...partForm, code: e.target.value.toUpperCase() })} /></label>
              <label className="field"><span>Part name <b>*</b></span><input required maxLength={120} value={partForm.name} onChange={(e) => setPartForm({ ...partForm, name: e.target.value })} /></label>
              <label className="field"><span>Category <b>*</b></span><select value={partForm.category} onChange={(e) => setPartForm({ ...partForm, category: e.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label className="field"><span>Unit <b>*</b></span><input required maxLength={30} value={partForm.unit} onChange={(e) => setPartForm({ ...partForm, unit: e.target.value })} /></label>
              <label className="field"><span>Minimum stock</span><input type="number" min="0" step="0.01" value={partForm.minimumStock} onChange={(e) => setPartForm({ ...partForm, minimumStock: e.target.value })} /></label>
              <label className="field"><span>{editingId ? "Current stock" : "Opening stock"}</span><input type="number" min="0" step="0.01" disabled={Boolean(editingId)} value={partForm.currentStock} onChange={(e) => setPartForm({ ...partForm, currentStock: e.target.value })} /></label>
              <label className="field"><span>Purchase price (KES)</span><input type="number" min="0" step="0.01" value={partForm.purchasePrice} onChange={(e) => setPartForm({ ...partForm, purchasePrice: e.target.value })} /></label>
              <label className="field"><span>Supplier</span><select value={partForm.supplierId} onChange={(e) => setPartForm({ ...partForm, supplierId: e.target.value })}><option value="">No supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
              <label className="field field-wide"><span>Description</span><textarea rows={2} maxLength={500} value={partForm.description} onChange={(e) => setPartForm({ ...partForm, description: e.target.value })} /></label>
            </div>
          ) : (
            <div className="form-grid register-grid">
              <label className="field"><span>Name <b>*</b></span><input required maxLength={120} value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} /></label>
              <label className="field"><span>Phone</span><input maxLength={40} value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} /></label>
              <label className="field"><span>Email</span><input type="email" maxLength={160} value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} /></label>
              <label className="field"><span>KRA PIN</span><input maxLength={40} value={contactForm.kraPin} onChange={(e) => setContactForm({ ...contactForm, kraPin: e.target.value })} /></label>
              <label className="field"><span>Contact person</span><input maxLength={120} value={contactForm.contactPerson} onChange={(e) => setContactForm({ ...contactForm, contactPerson: e.target.value })} /></label>
              <label className="field field-wide"><span>Address</span><input maxLength={300} value={contactForm.address} onChange={(e) => setContactForm({ ...contactForm, address: e.target.value })} /></label>
            </div>
          )}
          <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save changes" : "Save record"}</button></div>
        </form>
      )}
      <section className="table-card">
        <div className="table-scroll">
          <table>
            {kind === "spare-parts" ? (
              <>
                <thead><tr><th>CODE / PART</th><th>CATEGORY</th><th>STOCK</th><th>MINIMUM</th><th>UNIT PRICE</th><th>SUPPLIER</th><th /></tr></thead>
                <tbody>{loading ? <tr><td className="empty-row" colSpan={7}>Loading spare parts…</td></tr> : filtered.length === 0 ? <tr><td className="empty-row" colSpan={7}>No spare parts found.</td></tr> : filtered.map((record) => {
                  if (!("code" in record)) return null;
                  return <tr key={record.id}><td><div className="entry-title">{record.name}</div><div className="entry-subtitle">{record.code}</div></td><td><span className="category-pill">{record.category}</span></td><td><span className={Number(record.currentStock) <= Number(record.minimumStock) ? "stock-low" : ""}>{Number(record.currentStock).toLocaleString("en-KE")} {record.unit}</span></td><td>{Number(record.minimumStock).toLocaleString("en-KE")}</td><td>{new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(Number(record.purchasePrice))}</td><td>{record.supplier?.name ?? "—"}</td><td><div className="table-actions"><button type="button" className="table-action" onClick={() => editRecord(record)}>Edit</button><DeleteRecordButton kind="spare-parts" id={record.id} label={`spare part ${record.name}`} onDeleted={async () => { await loadCatalog(); setNotice("Spare part and linked stock records deleted."); }} onError={setError} /></div></td></tr>;
                })}</tbody>
              </>
            ) : (
              <>
                <thead><tr><th>NAME</th><th>CONTACT PERSON</th><th>PHONE</th><th>EMAIL</th><th>KRA PIN</th><th>ADDRESS</th><th /></tr></thead>
                <tbody>{loading ? <tr><td className="empty-row" colSpan={7}>Loading records…</td></tr> : filtered.length === 0 ? <tr><td className="empty-row" colSpan={7}>No records found.</td></tr> : filtered.map((record) => {
                  if ("code" in record) return null;
                  return <tr key={record.id}><td><div className="entry-title">{record.name}</div></td><td>{record.contactPerson ?? "—"}</td><td>{record.phone ?? "—"}</td><td>{record.email ?? "—"}</td><td>{record.kraPin ?? "—"}</td><td><span className="catalog-address">{record.address ?? "—"}</span></td><td><div className="table-actions"><button type="button" className="table-action" onClick={() => editRecord(record)}>Edit</button><DeleteRecordButton kind={kind} id={record.id} label={`${kind.slice(0, -1)} ${record.name}`} onDeleted={async () => { await loadCatalog(); setNotice(`${kind.slice(0, -1)} and linked records deleted.`); }} onError={setError} /></div></td></tr>;
                })}</tbody>
              </>
            )}
          </table>
        </div>
        <div className="table-footer"><span>{filtered.length} {kind === "spare-parts" ? "parts" : kind}</span><span className="secure-label">Connected to the shared register</span></div>
      </section>
    </>
  );
}

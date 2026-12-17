"use client";

import { useEffect, useState } from "react";

type ReportType = "all" | "petty-cash" | "trip-invoices" | "bills" | "trips" | "fleet" | "stock-issues";
type ReportSection = { id: string; title: string; columns: string[]; rows: string[][] };

const reportOptions: { value: ReportType; label: string }[] = [
  { value: "all", label: "All reports" },
  { value: "petty-cash", label: "Petty cash" },
  { value: "trip-invoices", label: "Trip invoices" },
  { value: "bills", label: "Supplier bills" },
  { value: "trips", label: "Trips" },
  { value: "fleet", label: "Fleet" },
  { value: "stock-issues", label: "Stock issues" },
];

export default function ReportsPage() {
  const [type, setType] = useState<ReportType>("all");
  const [sections, setSections] = useState<ReportSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/reports?type=${type}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load this report.");
        if (active) setSections(result.sections as ReportSection[]);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load this report.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [type]);

  return (
    <>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="report-toolbar">
        <label className="field report-picker">
          <span>Report to view / print</span>
          <select value={type} onChange={(event) => {
            setType(event.target.value as ReportType);
            setLoading(true);
            setError("");
          }}>
            {reportOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <button type="button" className="button button-primary" disabled={loading || !!error} onClick={() => window.print()}>
          Print selected report
        </button>
      </div>

      <div className="report-print">
        <header className="report-heading">
          <div><strong>SALINKA</strong><span>TRANSPORT ERP</span></div>
          <div className="report-heading-meta"><h2>{reportOptions.find((option) => option.value === type)?.label}</h2><span>Generated {new Intl.DateTimeFormat("en-KE", { dateStyle: "long" }).format(new Date())}</span></div>
        </header>
        {loading ? <div className="table-card empty-row">Loading report…</div> : sections.map((section) => (
          <section className="report-section" key={section.id}>
            <div className="section-title-row"><div><h2>{section.title}</h2><p>{section.rows.length} records</p></div></div>
            <div className="table-card table-scroll">
              <table>
                <thead><tr>{section.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                <tbody>
                  {section.rows.length === 0
                    ? <tr><td className="empty-row" colSpan={section.columns.length}>No records in this report.</td></tr>
                    : section.rows.map((row, index) => <tr key={`${section.id}-${index}`}>{row.map((cell, cellIndex) => <td key={`${section.id}-${index}-${cellIndex}`}>{cell}</td>)}</tr>)}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

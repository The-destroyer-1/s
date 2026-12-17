import RegistryLayout from "../registry-layout";
import InvoiceRegister from "./register";

export default function InvoicesPage() {
  return (
    <RegistryLayout
      title="Trip invoices"
      eyebrow="FINANCE / SALES INVOICES"
      description="Create invoices from trip records and manage going, return, and tax amounts."
    >
      <InvoiceRegister />
    </RegistryLayout>
  );
}

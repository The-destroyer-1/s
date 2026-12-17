import RegistryLayout from "../registry-layout";
import BillRegister from "./register";

export default function BillsPage() {
  return (
    <RegistryLayout
      title="Bills"
      eyebrow="FINANCE / ACCOUNTS PAYABLE"
      description="Record supplier invoices when received and mark them paid when settled."
    >
      <BillRegister />
    </RegistryLayout>
  );
}

import RegistryLayout from "../registry-layout";
import StockWorkflows from "./workflows";

export default function StockPage() {
  return (
    <RegistryLayout
      title="Parts purchasing & stock"
      eyebrow="STORES / LPO, GRN & FIFO"
      description="Create purchase orders, receive partial deliveries, and issue spare parts to trucks."
    >
      <StockWorkflows />
    </RegistryLayout>
  );
}

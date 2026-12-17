import RegistryLayout from "../registry-layout";
import CatalogRegister from "./register";

export default function CatalogPage() {
  return (
    <RegistryLayout
      title="Suppliers, clients & parts"
      eyebrow="REGISTERS / DIRECTORY & STOCK"
      description="Keep supplier, client, and spare-parts records connected in one database."
    >
      <CatalogRegister />
    </RegistryLayout>
  );
}

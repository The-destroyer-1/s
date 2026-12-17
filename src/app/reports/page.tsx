import RegistryLayout from "../registry-layout";
import ReportsPage from "./register";

export default function ReportPage() {
  return (
    <RegistryLayout
      title="Reports"
      eyebrow="WORKSPACE / REPORTS"
      description="Choose a report to view on screen or print."
    >
      <ReportsPage />
    </RegistryLayout>
  );
}

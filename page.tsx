import RegistryLayout from "../registry-layout";
import TripRegister from "./register";

export default function TripsPage() {
  return (
    <RegistryLayout
      title="Trips"
      eyebrow="OPERATIONS / TRANSPORT"
      description="Create transport jobs and track client deliveries, trucks, drivers, and charges."
    >
      <TripRegister />
    </RegistryLayout>
  );
}

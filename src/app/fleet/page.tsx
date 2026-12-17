import RegistryLayout from "../registry-layout";
import FleetRegister from "./register";

export default function FleetPage() {
  return (
    <RegistryLayout
      title="Trucks & trailers"
      eyebrow="REGISTERS / FLEET"
      description="Maintain Samih's fleet, trailer details, assigned drivers, and document expiries."
    >
      <FleetRegister />
    </RegistryLayout>
  );
}

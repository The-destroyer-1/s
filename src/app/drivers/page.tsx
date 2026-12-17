import RegistryLayout from "../registry-layout";
import DriverRegister from "./register";

export default function DriversPage() {
  return (
    <RegistryLayout
      title="Drivers"
      eyebrow="REGISTERS / PEOPLE"
      description="Register drivers, track licence dates, and keep assignment history."
    >
      <DriverRegister />
    </RegistryLayout>
  );
}

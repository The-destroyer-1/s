import { connection } from "next/server";
import AppShell from "./app-shell";

export default async function Home() {
  await connection();
  return <AppShell />;
}

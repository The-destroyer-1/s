"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LogoutButton() {
  const [error, setError] = useState("");
  const router = useRouter();

  async function logout() {
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not log out. Please try again.");
      router.replace("/login");
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Could not log out.");
    }
  }

  return (
    <>
      {error && <span className="logout-error" role="alert">{error}</span>}
      <button className="logout-button" type="button" onClick={logout}>Log out</button>
    </>
  );
}

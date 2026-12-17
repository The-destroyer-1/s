export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function text(
  value: unknown,
  options: { required?: boolean; max?: number } = {},
): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim();
  if (options.required && !result) return null;
  if (options.max && result.length > options.max) return null;
  return result || null;
}

export function dateValue(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
    ? null
    : date;
}

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export function contactFields(value: Record<string, unknown>) {
  const name = text(value.name, { required: true, max: 120 });
  const email = text(value.email, { max: 160 });
  if (!name || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return null;
  }
  return {
    name,
    address: text(value.address, { max: 300 }),
    phone: text(value.phone, { max: 40 }),
    email,
    kraPin: text(value.kraPin, { max: 40 }),
    contactPerson: text(value.contactPerson, { max: 120 }),
  };
}

export function numericValue(value: unknown, fallback = 0): number | null {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

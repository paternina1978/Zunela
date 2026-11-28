/** Modo de persistencia: local (MVP) o supabase (slice identidad). */

export type BackendMode = "local" | "supabase";

export function readBackendMode(): BackendMode {
  const raw = (process.env.NEXT_PUBLIC_ZUNELA_BACKEND || "local").trim().toLowerCase();
  return raw === "supabase" ? "supabase" : "local";
}

/** Remoto solo si el flag y las claves públicas están presentes. */
export function isRemoteBackendEnabled() {
  if (readBackendMode() !== "supabase") {
    return false;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(url && key);
}

/** Build/deploy de producción mal configurado (no debe usarse con cuentas reales). */
export function isProductionBackendMisconfigured() {
  if (process.env.NODE_ENV !== "production") {
    return false;
  }
  return !isRemoteBackendEnabled();
}

export function backendModeLabel() {
  if (isRemoteBackendEnabled()) {
    return "Supabase (identidad compartida)";
  }
  if (readBackendMode() === "supabase") {
    return "Supabase pedido, pero faltan URL o anon key — sigue local";
  }
  return "Local (este navegador)";
}

export function backendMisconfigHint() {
  if (!isProductionBackendMisconfigured()) {
    return "";
  }
  if (readBackendMode() === "supabase") {
    return "Esta build pide Supabase pero no recibió URL o anon key. Redeploy en Railway con las tres variables NEXT_PUBLIC_*.";
  }
  return "Esta build está en modo local. En producción debe ser NEXT_PUBLIC_ZUNELA_BACKEND=supabase con URL y anon key.";
}

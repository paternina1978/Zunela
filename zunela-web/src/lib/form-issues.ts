/** Convierte un mapa de errores en lista de mensajes claros (sin vacíos). */
export function collectFormIssues(errors: Record<string, string | undefined>): string[] {
  return Object.values(errors)
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

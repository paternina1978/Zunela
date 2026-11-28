"use client";

type FormIssuesBannerProps = {
  issues: string[];
  title?: string;
};

/** Resumen visible de lo que falta al enviar un formulario. */
export function FormIssuesBanner({
  issues,
  title = "Falta completar esto para continuar",
}: FormIssuesBannerProps) {
  if (issues.length === 0) {
    return null;
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-2xl border border-danger/40 bg-[#fdf2f0] px-4 py-3 text-sm text-danger"
    >
      <p className="font-semibold text-navy">{title}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-danger">
        {issues.map((issue) => (
          <li key={issue}>{issue}</li>
        ))}
      </ul>
    </div>
  );
}

/** Enfoca el primer campo inválido y lo acerca a la vista (móvil). */
export function focusFirstInvalid(fieldIds: string[]) {
  if (typeof document === "undefined") {
    return;
  }
  for (const id of fieldIds) {
    const node = document.getElementById(id);
    if (!node) {
      continue;
    }
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    if ("focus" in node && typeof (node as HTMLElement).focus === "function") {
      (node as HTMLElement).focus({ preventScroll: true });
    }
    return;
  }
}

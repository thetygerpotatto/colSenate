import Link from "next/link";
import { formatNumber } from "@/lib/format";
import { PAGE_SIZE } from "@/lib/queries";

export function Pagination({
  path,
  query,
  page,
  total,
}: {
  path: string;
  query: Record<string, string>;
  page: number;
  total: number;
}) {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (last === 1 && page === 1) return null;
  const href = (target: number) => {
    const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value));
    if (target > 1) params.set("pagina", String(target));
    return params.size ? `${path}?${params}` : path;
  };
  const link = "rounded border border-control bg-surface px-4 py-2 font-semibold hover:underline";
  return (
    <nav aria-label="Páginas" className="mt-6 flex items-center justify-between gap-4">
      {page > 1 ? (
        <Link className={link} href={href(Math.min(page - 1, last))}>
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted">
        Página {formatNumber(page)} de {formatNumber(last)}
      </span>
      {page < last ? (
        <Link className={link} href={href(page + 1)}>
          Siguiente
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

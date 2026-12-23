import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { BillRow } from "@/lib/queries";
import { StatusBadge } from "./ui";

export function BillNumbers({ bill }: { bill: BillRow }) {
  const numbers = [
    bill.numberCamara && `Cámara ${bill.numberCamara}`,
    bill.numberSenado && `Senado ${bill.numberSenado}`,
  ].filter(Boolean);
  return <>{numbers.join(" · ") || "Sin número"}</>;
}

export function BillList({ bills, laws = false }: { bills: BillRow[]; laws?: boolean }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {bills.map((bill) => (
        <li key={bill.id} className="grid gap-x-6 gap-y-2 py-5 sm:grid-cols-[9.5rem_1fr]">
          <div className="text-sm text-muted tabular-nums">
            {laws ? (
              <p className="text-base font-bold text-law">{bill.lawNumber ?? "Ley sin número"}</p>
            ) : (
              <p className="font-semibold text-ink">
                <BillNumbers bill={bill} />
              </p>
            )}
            {laws
              ? bill.enactedOn && <p>Sancionada el {formatDate(bill.enactedOn)}</p>
              : bill.filedOn && <p>Radicado el {formatDate(bill.filedOn)}</p>}
          </div>
          <div className="min-w-0">
            <h3 className="text-lg leading-snug font-semibold">
              <Link href={`/proyectos/${bill.id}`} className="hover:underline">
                {bill.alias ?? bill.title}
              </Link>
            </h3>
            {bill.alias && <p className="mt-1 line-clamp-2 text-muted">{bill.title}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              <StatusBadge status={bill.status} />
              {bill.statusOn && <span>{formatDate(bill.statusOn)}</span>}
              {bill.topic && <span>{bill.topic}</span>}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

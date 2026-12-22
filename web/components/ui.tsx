import Image from "next/image";
import type { ReactNode } from "react";
import { statusTone, uploadUrl, type Tone } from "@/lib/format";

const tones: Record<Tone, string> = {
  law: "bg-law-wash text-law",
  active: "bg-active-wash text-active",
  ended: "bg-ended-wash text-ink",
};

export function StatusBadge({ status }: { status: string | null }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${tones[statusTone(status)]}`}
    >
      {status ?? "Sin estado registrado"}
    </span>
  );
}

export function PageTitle({ children, intro }: { children: ReactNode; intro?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{children}</h1>
      {intro && <p className="mt-3 max-w-2xl text-lg text-muted">{intro}</p>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="border-y border-line py-10 text-muted">{children}</p>;
}

export function VotesNotice() {
  return (
    <p className="border-l-4 border-flag bg-surface px-4 py-3">
      Todavía no publicamos cómo votó cada congresista. Estamos preparando esa información a partir
      de la Gaceta del Congreso.
    </p>
  );
}

export function Photo({ path, size }: { path: string | null; size: number }) {
  if (!path)
    return (
      <span
        aria-hidden
        style={{ width: size, height: size }}
        className="block shrink-0 rounded-full bg-ended-wash"
      />
    );
  // Decorative: the person's name is always next to it.
  return (
    <Image
      src={uploadUrl(path)}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full bg-ended-wash object-cover"
    />
  );
}

export const inputClass = "h-11 w-full rounded border border-control bg-surface px-3";
export const buttonClass =
  "h-11 cursor-pointer rounded bg-ink px-5 font-semibold text-paper hover:opacity-85";

export function Select({
  label,
  name,
  value,
  all,
  options,
}: {
  label: string;
  name: string;
  value: string;
  all: string;
  options: { value: string; label: string; count?: number }[];
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {/* The key resets the uncontrolled field when the URL changes. */}
      <select key={value} name={name} defaultValue={value} className={inputClass}>
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
            {option.count === undefined ? "" : ` (${option.count})`}
          </option>
        ))}
      </select>
    </label>
  );
}

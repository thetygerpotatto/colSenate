import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "colSenate: proyectos y leyes del Congreso", template: "%s | colSenate" },
  description:
    "Consulta los proyectos de ley y las leyes del Congreso de Colombia, quién los propuso y en qué van.",
};

const sections = [
  ["/proyectos", "Proyectos"],
  ["/leyes", "Leyes"],
  ["/congresistas", "Congresistas"],
  ["/metodologia", "Metodología"],
] as const;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${archivo.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#contenido"
          className="sr-only z-10 bg-surface p-3 focus:not-sr-only focus:absolute"
        >
          Saltar al contenido
        </a>
        <header className="border-t-4 border-b border-t-flag border-b-line bg-surface">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 px-4 py-2">
            <Link href="/" className="py-2 text-xl font-extrabold tracking-tight">
              colSenate
            </Link>
            <nav aria-label="Principal" className="-mx-2 flex flex-wrap">
              {sections.map(([href, label]) => (
                <Link key={href} href={href} className="px-2 py-2 font-medium hover:underline">
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main id="contenido" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-12">
          {children}
        </main>
        <footer className="border-t border-line text-sm text-muted">
          <div className="mx-auto max-w-5xl px-4 py-6">
            Datos de{" "}
            <a className="text-link underline" href="https://congresovisible.uniandes.edu.co/">
              Congreso Visible, Universidad de los Andes
            </a>
            . Sitio independiente, sin vínculo con el Congreso ni con la Universidad.
          </div>
        </footer>
      </body>
    </html>
  );
}

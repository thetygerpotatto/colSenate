import Link from "next/link";
import { PageTitle } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PageTitle intro="Puede que el enlace esté mal escrito o que aún no tengamos ese registro.">
        No encontramos esta página
      </PageTitle>
      <Link href="/proyectos" className="text-link underline">
        Ver los proyectos
      </Link>
    </>
  );
}

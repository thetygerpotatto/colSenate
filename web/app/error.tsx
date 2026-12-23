"use client";

import { useEffect } from "react";
import { buttonClass, PageTitle } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <>
      <PageTitle intro="No pudimos cargar la información. Inténtalo de nuevo en un momento.">
        Algo falló
      </PageTitle>
      <button className={buttonClass} onClick={() => retry()}>
        Reintentar
      </button>
    </>
  );
}

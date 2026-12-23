# colSenate

Consulta los proyectos de ley y las leyes del Congreso de Colombia: quién los propuso y en qué van.
Los votos individuales llegarán en una segunda fase.

- `web/`: sitio en Next.js
- `ingest/`: carga de datos en Python
- `db/migrations/`: esquema de PostgreSQL

## Desarrollo

Requisitos: Docker, Node 22 o superior y Python 3.12 o superior.

```sh
docker compose up -d --wait

cd ingest
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/ingest migrate
.venv/bin/ingest legislators
.venv/bin/ingest bills

cd ../web
npm install
npm run dev
```

El sitio queda en http://localhost:3000. La primera carga completa tarda varios minutos porque
hace como máximo dos solicitudes simultáneas a la fuente.

## Actualizar los datos

- `ingest bills` revisa todos los proyectos del periodo y sus cambios de estado.
- `ingest bills --since 2026-12-01` trae solo los radicados desde esa fecha; no actualiza los anteriores.
- `ingest bills --term 9` carga el periodo 2022–2026.
- Las páginas se guardan 12 horas en `ingest/.cache`; usa `--max-age-hours 0` para ignorarlas.

Si un registro no tiene la forma esperada, el comando lo informa y termina con error.

## Pruebas

```sh
cd ingest && .venv/bin/ruff check . && .venv/bin/mypy && .venv/bin/pytest
cd web && npm run lint && npm run typecheck && npm run build
```

Las pruebas de `ingest` crean y borran una base de datos temporal en el servidor de desarrollo.

## Producción

El sitio cabe en los planes gratuitos de [Neon](https://neon.com) (PostgreSQL), [Vercel](https://vercel.com)
(web) y GitHub Actions (carga diaria). Vercel Hobby es solo para uso no comercial.

1. **Neon**: crea un proyecto en AWS us-east-1, la región más cercana a las funciones de Vercel.
   Copia las dos conexiones: la directa y la *pooled* (su servidor contiene `-pooler`).
2. **GitHub**: en *Settings → Secrets and variables → Actions*, crea el secreto `DATABASE_URL` con la
   conexión directa. Al llegar a `main`, `.github/workflows/ingest.yml` carga los datos cada día a
   las 5:17 a. m. de Bogotá. Para la primera carga, ejecútalo a mano en *Actions → Ingest*.
3. **Vercel**: importa el repositorio con `web` como *Root Directory* y define las variables:
   - `DATABASE_URL` (obligatoria): la conexión *pooled*.
   - `CONTACT_URL`: enlace para reportar errores, visible en Metodología.

**Antes de tener la autorización de la fuente**, define `DATABASE_URL` solo para el entorno *Preview*:
producción mostrará un error en vez de datos. Comprueba que *Deployment Protection* esté activa para
que las vistas previas pidan iniciar sesión. Para publicar, agrega la variable a *Production* y
vuelve a desplegar.

Las consultas se guardan en caché hasta 6 horas (`web/lib/cached.ts`), así que los datos nuevos
pueden tardar ese tiempo en aparecer. En desarrollo no hay caché.

GitHub desactiva las tareas programadas de un repositorio público tras 60 días sin actividad;
se reactivan en la pestaña *Actions*.

## Fuente de los datos

[Congreso Visible](https://congresovisible.uniandes.edu.co/), Universidad de los Andes. No
encontramos una licencia publicada: hay que pedir autorización y acordar la atribución antes de
publicar el sitio.

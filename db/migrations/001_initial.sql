CREATE EXTENSION IF NOT EXISTS unaccent;

-- Spanish search that ignores accents: "nino" finds "niño".
CREATE TEXT SEARCH CONFIGURATION es (COPY = spanish);
ALTER TEXT SEARCH CONFIGURATION es
  ALTER MAPPING FOR hword, hword_part, word WITH unaccent, spanish_stem;

CREATE TABLE terms (
  id integer PRIMARY KEY,
  name text NOT NULL,
  start_year integer NOT NULL,
  end_year integer NOT NULL
);

CREATE TABLE parties (
  id integer PRIMARY KEY,
  name text NOT NULL,
  color text
);

-- IDs in these tables are the source's own IDs.
CREATE TABLE legislators (
  id integer PRIMARY KEY,
  first_names text NOT NULL,
  last_names text NOT NULL,
  photo_path text,
  source text NOT NULL,
  source_id text NOT NULL,
  source_url text NOT NULL,
  fetched_at timestamptz NOT NULL,
  UNIQUE (source, source_id)
);

CREATE TABLE memberships (
  legislator_id integer NOT NULL REFERENCES legislators ON DELETE CASCADE,
  term_id integer NOT NULL REFERENCES terms,
  chamber text NOT NULL CHECK (chamber IN ('camara', 'senado')),
  party_id integer REFERENCES parties,
  constituency text,
  PRIMARY KEY (legislator_id, term_id, chamber)
);
CREATE INDEX ON memberships (term_id, chamber);
CREATE INDEX ON memberships (party_id);

CREATE TABLE bills (
  id integer PRIMARY KEY,
  term_id integer NOT NULL REFERENCES terms,
  origin_chamber text CHECK (origin_chamber IN ('camara', 'senado')),
  number_camara text,
  number_senado text,
  title text NOT NULL,
  alias text,
  summary_html text,
  summary_text text,
  bill_type text,
  initiative text,
  topic text,
  secondary_topic text,
  filed_on date,
  merged_into_id integer,
  current_status_id integer,
  current_status text,
  current_status_on date,
  law_number text,
  enacted_on date,
  source text NOT NULL,
  source_id text NOT NULL,
  source_url text NOT NULL,
  fetched_at timestamptz NOT NULL,
  search tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('public.es', coalesce(alias, '')), 'A') ||
    setweight(to_tsvector('public.es', title), 'B') ||
    setweight(to_tsvector('public.es', coalesce(summary_text, '')), 'C')
  ) STORED,
  UNIQUE (source, source_id)
);
CREATE INDEX ON bills USING gin (search);
CREATE INDEX ON bills (filed_on DESC);
CREATE INDEX ON bills (current_status_id);
CREATE INDEX ON bills (topic);
CREATE INDEX ON bills (enacted_on DESC) WHERE enacted_on IS NOT NULL;

CREATE TABLE bill_authors (
  bill_id integer NOT NULL REFERENCES bills ON DELETE CASCADE,
  position integer NOT NULL,
  legislator_id integer REFERENCES legislators,
  -- Authors outside Congress, such as ministers.
  person_name text,
  party_id integer REFERENCES parties,
  PRIMARY KEY (bill_id, position),
  CHECK ((legislator_id IS NULL) <> (person_name IS NULL)),
  UNIQUE (bill_id, legislator_id)
);
CREATE INDEX ON bill_authors (legislator_id);
CREATE INDEX ON bill_authors (party_id);

CREATE TABLE bill_status_events (
  id integer PRIMARY KEY,
  bill_id integer NOT NULL REFERENCES bills ON DELETE CASCADE,
  -- 0 is the most recent, as ordered by the source.
  position integer NOT NULL,
  occurred_on date,
  status_id integer NOT NULL,
  status text NOT NULL,
  chamber text CHECK (chamber IN ('camara', 'senado')),
  note text,
  gazette text,
  gazette_path text
);
CREATE INDEX ON bill_status_events (bill_id, position);

CREATE TABLE ingest_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL,
  term_id integer NOT NULL,
  finished_at timestamptz NOT NULL DEFAULT now(),
  source_total integer NOT NULL,
  loaded integer NOT NULL,
  failed integer NOT NULL
);

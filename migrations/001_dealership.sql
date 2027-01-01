CREATE TABLE IF NOT EXISTS vehicles (
  slug text PRIMARY KEY,
  position bigint GENERATED ALWAYS AS IDENTITY,
  revision integer NOT NULL DEFAULT 1,
  detail jsonb NOT NULL CHECK (detail->>'slug' = slug AND jsonb_typeof(detail->'published') = 'boolean')
);

CREATE TABLE IF NOT EXISTS vehicle_images (
  id uuid PRIMARY KEY,
  image bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('test-drive', 'enquiry', 'callback', 'quote')),
  name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL DEFAULT '',
  vehicle text REFERENCES vehicles(slug),
  showroom text NOT NULL DEFAULT '',
  date date,
  time time,
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'New' CHECK (status IN ('New','Contacted','Confirmed','Completed','Closed','Cancelled')),
  notes text NOT NULL DEFAULT '',
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (type <> 'test-drive' OR (date IS NOT NULL AND time IS NOT NULL AND vehicle IS NOT NULL AND showroom <> '' AND email <> ''))
);
CREATE INDEX IF NOT EXISTS leads_created ON leads (created_at DESC, id);
CREATE INDEX IF NOT EXISTS leads_type ON leads (type, created_at DESC, id);

CREATE TABLE IF NOT EXISTS dealer_sessions (
  digest text PRIMARY KEY,
  expires timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS dealer_limits (
  bucket text PRIMARY KEY,
  hits int NOT NULL,
  expires timestamptz NOT NULL
);

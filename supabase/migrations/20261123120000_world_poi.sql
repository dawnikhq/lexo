-- Lexo world POI service (option 3). Public, read-only, no personal data.
create table if not exists public.world_poi (
  id text primary key,                       -- osm/<type>/<id>
  name text not null,
  kind text not null,                        -- attraction|museum|viewpoint|historic|natural|park|artwork
  lat double precision not null,
  lng double precision not null,
  notable boolean not null default false,    -- wikipedia/wikidata-tagged
  wikipedia text,
  wikidata text,
  updated_at timestamptz not null default now()
);
create index if not exists world_poi_lat_idx on public.world_poi (lat);
create index if not exists world_poi_lng_idx on public.world_poi (lng);
alter table public.world_poi enable row level security;
drop policy if exists world_poi_read on public.world_poi;
create policy world_poi_read on public.world_poi for select using (true);
-- No insert/update/delete policies: writes go only through the service role.

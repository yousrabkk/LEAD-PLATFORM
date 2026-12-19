create schema app;

create table app.meta (id int primary key default 1 check (id = 1), secret text not null);
create table app.settings (id int primary key default 1 check (id = 1), "interestRoutes" jsonb not null default '{}', stories jsonb not null default '{}');

create table app.lcs (
  id uuid primary key default gen_random_uuid(), seq bigserial,
  name text not null, city text not null, cities text[] not null default '{}',
  email text not null default '', active boolean not null default true
);
create table app.users (
  id uuid primary key, seq bigserial,
  name text not null, email text not null unique, "passwordHash" text not null,
  role text not null check (role in ('SUPER_ADMIN','LC_ADMIN')),
  "lcId" uuid references app.lcs(id), active boolean not null default true, "createdAt" timestamptz not null
);
create table app.campaigns (
  id uuid primary key default gen_random_uuid(), seq bigserial,
  name text not null, slug text not null unique, location text not null default '',
  "startDate" text, "endDate" text, "lcId" uuid references app.lcs(id),
  active boolean not null default true, "createdAt" timestamptz not null default now()
);
create table app.leads (
  id uuid primary key, seq bigserial,
  ref text not null unique, "clientId" text unique,
  "firstName" text not null, "lastName" text not null default '', email text not null,
  phone text not null, "phoneKey" text not null, age int, city text not null, "lcPref" text,
  interests text[] not null default '{}', "heardFrom" text not null,
  "campaignId" uuid not null references app.campaigns(id), source text not null,
  "lcId" uuid references app.lcs(id), "routedBy" text not null, status text not null,
  "createdAt" timestamptz not null, "updatedAt" timestamptz not null,
  "firstContactAt" timestamptz, "consentAt" timestamptz not null,
  "assignedEpmId" uuid references app.users(id), "followUpAt" text, demo boolean
);
create table app.events (
  id uuid primary key, seq bigserial,
  title text not null, date text not null, location text not null default '', university text not null default '',
  "campaignId" uuid references app.campaigns(id) on delete set null, "lcId" uuid references app.lcs(id), status text not null,
  organizers text[] not null default '{}', participants text[] not null default '{}', "documentLinks" text[] not null default '{}',
  "expectedAttendance" int not null default 0, "confirmedAttendance" int not null default 0, "actualAttendance" int not null default 0,
  "universityClub" text not null default '', "representativeName" text not null default '', "representativeContact" text not null default '',
  "communicationOwnerId" text, checklist text[] not null default '{}', tasks text[] not null default '{}',
  "coordinationUpdates" text[] not null default '{}', notes text not null default '',
  "createdAt" timestamptz not null, "updatedAt" timestamptz not null
);
create table app.interactions (
  id uuid primary key, seq bigserial,
  "leadId" uuid not null references app.leads(id) on delete cascade, "userId" uuid references app.users(id),
  "userName" text not null, type text not null, notes text not null, "createdAt" timestamptz not null
);
create table app.status_history (
  id uuid primary key, seq bigserial,
  "leadId" uuid not null references app.leads(id) on delete cascade,
  "from" text, "to" text not null, by text not null, at timestamptz not null
);
create table app.assignments (
  id uuid primary key, seq bigserial,
  "leadId" uuid not null references app.leads(id) on delete cascade,
  "lcId" uuid references app.lcs(id), rule text not null, by text not null, at timestamptz not null
);
create table app.audit (
  id uuid primary key, seq bigserial,
  actor text not null, action text not null, entity text not null, detail text not null default '', at timestamptz not null
);

create index on app.users ("lcId");
create index on app.campaigns ("lcId");
create index on app.leads ("phoneKey");
create index on app.leads (email);
create index on app.leads ("lcId", status);
create index on app.leads ("campaignId");
create index on app.leads ("assignedEpmId");
create index on app.events ("campaignId");
create index on app.events ("lcId");
create index on app.interactions ("leadId");
create index on app.interactions ("userId");
create index on app.status_history ("leadId");
create index on app.assignments ("leadId");
create index on app.assignments ("lcId");

insert into app.meta (secret) values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
insert into app.settings (stories) values ('{"main":"","volunteering":"","teaching":"","talent":""}');
insert into app.lcs (name, city, cities)
select name, city, array[city] from (values
  (1,'AIESEC in Babez','Algiers'), (2,'AIESEC in Ben Aknoun','Algiers'), (3,'AIESEC in Béjaïa','Béjaïa'),
  (4,'AIESEC in Constantine','Constantine'), (5,'AIESEC in Oran','Oran'), (6,'AIESEC in Tlemcen','Tlemcen'),
  (7,'AIESEC Extension Sidi Bel Abbès','Sidi Bel Abbès'), (8,'AIESEC in Blida','Blida')
) v(n, name, city) order by n;
insert into app.campaigns (name, slug, location) values ('General (direct link)', 'general', 'Online / Offline');

-- The password is not stored here. After applying: alter role app_server password '...';
create role app_server login;
grant usage on schema app to app_server;
grant select, insert, update, delete on all tables in schema app to app_server;
grant usage on all sequences in schema app to app_server;

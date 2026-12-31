create table services (
  id int generated always as identity primary key,
  name varchar(100) not null,
  duration_min int not null check (duration_min > 0),
  price_km decimal(8,2) not null check (price_km >= 0),
  active boolean not null default true
);

create table users (
  id int generated always as identity primary key,
  email varchar(255) not null unique,
  password_hash varchar(255) not null
);

create table appointments (
  id int generated always as identity primary key,
  service_id int not null references services(id),
  client_name varchar(100) not null,
  client_email varchar(255) not null,
  note text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status varchar(20) not null default 'pending'
    check (status in ('pending', 'confirmed', 'rejected')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  exclude using gist (tstzrange(starts_at, ends_at) with &&)
    where (status = 'confirmed')
);

create table working_hours (
  day_of_week int primary key check (day_of_week between 1 and 7),
  opens_at time,
  closes_at time,
  is_closed boolean not null default false
);

create table blocked_times (
  id int generated always as identity primary key,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason varchar(200),
  check (ends_at > starts_at)
);

create table gallery (
  id int generated always as identity primary key,
  image_url varchar(500) not null,
  title varchar(100),
  created_at timestamptz not null default now()
);

alter table services enable row level security;
alter table users enable row level security;
alter table appointments enable row level security;
alter table working_hours enable row level security;
alter table blocked_times enable row level security;
alter table gallery enable row level security;

insert into services (name, duration_min, price_km) values
  ('Šišanje', 45, 20.00),
  ('Feniranje', 30, 15.00),
  ('Svadbena frizura', 90, 100.00);

insert into working_hours (day_of_week, opens_at, closes_at, is_closed) values
  (1, null, null, true),
  (2, '09:00', '20:00', false),
  (3, '09:00', '20:00', false),
  (4, '09:00', '20:00', false),
  (5, '09:00', '20:00', false),
  (6, '09:00', '16:00', false),
  (7, null, null, true);
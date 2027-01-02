-- Safe to run more than once. Deleting a user deletes everything they own.
create table if not exists flux_transactions (
  id bigint generated always as identity primary key,
  user_id text not null references "user" (id) on delete cascade,
  date date not null,
  description text not null,
  amount numeric(12, 2) not null check (amount > 0),
  type text not null check (type in ('EXPENSE', 'INCOME')),
  category text not null
);
create index if not exists flux_transactions_user_date on flux_transactions (user_id, date desc, id desc);

create table if not exists flux_budgets (
  user_id text not null references "user" (id) on delete cascade,
  category text not null,
  amount numeric(12, 2) not null check (amount > 0),
  primary key (user_id, category)
);

create table if not exists flux_goals (
  id bigint generated always as identity primary key,
  user_id text not null references "user" (id) on delete cascade,
  name text not null,
  target numeric(12, 2) not null check (target > 0),
  saved numeric(12, 2) not null check (saved >= 0),
  target_date date
);
create index if not exists flux_goals_user on flux_goals (user_id);

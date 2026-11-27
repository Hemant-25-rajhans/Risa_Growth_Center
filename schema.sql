-- RISA Growth Center: sponsorship command center schema
-- Paste this whole file into Supabase -> SQL Editor -> Run. Safe to re-run (drops and recreates).

drop table if exists seed_bundle, change_log, tasks, payments_received, payment_schedule, activations,
  opportunity_history, opportunities, brand_qualification, interactions, contacts,
  sponsor_campaigns, brands, targets, team cascade;

create table team (
  owner_id text primary key,
  owner_name text not null
);

create table targets (
  id serial primary key,
  effective_at timestamptz not null,
  qualified_brands_goal int,
  confirmed_partnerships_goal int,
  cash_collected_goal_inr bigint,
  signed_value_goal_inr bigint,
  target_version text not null,
  source text not null default 'source_data'   -- source_data | assumption | user
);

create table brands (
  brand_id text primary key,
  brand_name text not null,
  industry text,
  owner_id text,
  owner_name text,
  created_at timestamptz
);

create table contacts (
  contact_id text primary key,
  contact_name text,
  job_title text,
  brand_id text references brands(brand_id),
  created_at timestamptz
);

create table sponsor_campaigns (
  sponsor_campaign_id text primary key,
  campaign_name text not null,
  channel text,
  objective text,
  audience text,
  owner_id text,
  owner_name text,
  planned_start_at timestamptz,
  planned_end_at timestamptz,
  created_at timestamptz,
  status text not null default 'active',          -- active | paused | stopped | scaling
  budget_inr bigint default 0,                      -- assumption (not in source data)
  spent_inr bigint default 0,                       -- assumption (not in source data)
  budget_source text default 'assumption',
  notes text,
  updated_at timestamptz default now()
);

create table interactions (
  interaction_id text primary key,
  attempt_id text,
  origin_interaction_id text,
  brand_id text references brands(brand_id),
  contact_id text,
  sponsor_campaign_id text references sponsor_campaigns(sponsor_campaign_id),
  owner_id text,
  channel text,
  event_type text,
  outcome text,
  summary text,
  occurred_at timestamptz
);

create table brand_qualification (
  history_id text primary key,
  brand_id text references brands(brand_id),
  qualification_status text,
  reason text,
  sponsor_campaign_id text,
  effective_at timestamptz
);

create table opportunities (
  opportunity_id text primary key,
  opportunity_name text,
  brand_id text references brands(brand_id),
  primary_contact_id text,
  sponsor_campaign_id text references sponsor_campaigns(sponsor_campaign_id),
  support_type text,                                -- cash | in_kind
  created_at timestamptz
);

create table opportunity_history (
  history_id text primary key,
  opportunity_id text references opportunities(opportunity_id),
  brand_id text,
  stage text,
  proposed_value_inr bigint,
  confirmed_value_inr bigint,
  owner_id text,
  owner_name text,
  effective_at timestamptz,
  source text not null default 'source_data'        -- source_data | user
);

create table activations (
  activation_id text primary key,
  brand_id text,
  opportunity_id text,
  attendee_campaign_id text,
  attendee_campaign_name text,
  activation_note text,
  linked_at timestamptz
);

-- Not in source data: payment terms per confirmed deal (simulated from stated assumptions)
create table payment_schedule (
  schedule_id text primary key,
  opportunity_id text references opportunities(opportunity_id),
  tranche text,                 -- advance | balance
  amount_due_inr bigint,
  due_at timestamptz,
  is_simulated boolean not null default true,
  note text
);

-- Not in source data: cash receipts (simulated seed + user-recorded)
create table payments_received (
  payment_id text primary key,
  opportunity_id text references opportunities(opportunity_id),
  amount_inr bigint not null,
  received_at timestamptz not null,
  method text,
  is_simulated boolean not null default false,
  note text,
  created_at timestamptz default now()
);

create table tasks (
  task_id text primary key default ('TK' || substr(md5(random()::text), 1, 8)),
  title text not null,
  description text,
  owner_name text,
  due_at date,
  status text not null default 'todo',             -- todo | in_progress | blocked | done
  priority text default 'medium',                   -- high | medium | low
  related_type text,                                -- opportunity | campaign | brand | none
  related_id text,
  created_by text default 'user',                   -- user | ai_copilot (confirmed by user)
  rationale text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table change_log (
  id bigserial primary key,
  entity text,
  entity_id text,
  action text,
  detail jsonb,
  actor text default 'user',
  changed_at timestamptz default now()
);

-- Original data snapshot used by "Restore original data" (one row per table)
create table seed_bundle (
  table_name text primary key,
  rows jsonb not null,
  loaded_at timestamptz default now()
);

-- Lock everything down: the browser never talks to the DB directly.
-- Only server functions (service_role key) can read/write.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname='public' loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Server functions use the service_role key; make sure it can read/write.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

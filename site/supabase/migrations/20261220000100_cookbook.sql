-- Apply before loading any private data. Child references must share an owner.
create table public.recipes (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  source_id bigint,
  title text not null check (btrim(title) <> ''),
  description text,
  source_url text,
  credit text,
  original_yield text,
  servings numeric check (servings > 0),
  cooking_time text,
  minutes numeric check (minutes >= 0),
  prep_minutes numeric check (prep_minutes >= 0),
  notes jsonb not null default '[]',
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  primary key (owner_id, id),
  unique (owner_id, source_id)
);

create table public.ingredients (
  owner_id uuid not null default auth.uid(),
  recipe_id uuid not null,
  section_position integer not null default 0,
  section text,
  position integer not null,
  original_line text not null,
  quantity text,
  unit text,
  ingredient_name text,
  primary key (owner_id, recipe_id, section_position, position),
  foreign key (owner_id, recipe_id) references public.recipes(owner_id, id) on delete cascade
);

create table public.instructions (
  owner_id uuid not null default auth.uid(),
  recipe_id uuid not null,
  section_position integer not null default 0,
  section text,
  position integer not null,
  step_text text not null,
  primary key (owner_id, recipe_id, section_position, position),
  foreign key (owner_id, recipe_id) references public.recipes(owner_id, id) on delete cascade
);

create table public.collections (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  primary key (owner_id, id),
  unique (owner_id, name)
);

create table public.recipe_collections (
  owner_id uuid not null default auth.uid(),
  recipe_id uuid not null,
  collection_id uuid not null,
  primary key (owner_id, recipe_id, collection_id),
  foreign key (owner_id, recipe_id) references public.recipes(owner_id, id) on delete cascade,
  foreign key (owner_id, collection_id) references public.collections(owner_id, id) on delete cascade
);

do $$
declare
  t text;
begin
  foreach t in array array['recipes','ingredients','instructions','collections','recipe_collections']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy owner_only on public.%I for all to authenticated
      using (owner_id = (select auth.uid()))
      with check (owner_id = (select auth.uid()))', t);
  end loop;
end;
$$;

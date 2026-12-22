-- Run as the signed-in user so existing owner policies apply to every write.
create function public.change_cookbook(change jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  action_name text := change->>'kind';
  item jsonb := change->'recipe';
  target uuid := (change->>'id')::uuid;
begin
  if action_name = 'recipe' then
    target := (item->>'id')::uuid;
    insert into public.recipes
      (id,title,description,original_yield,minutes,cooking_time,notes,source_url)
    values (target,item->>'title',item->>'description',item->>'original_yield',
      (item->>'minutes')::numeric,item->>'cooking_time',item->'notes',item->>'source_url');

    insert into public.ingredients (recipe_id,position,original_line)
      select target,i.position,i.original_line
      from jsonb_to_recordset(item->'ingredients') as i(position integer,original_line text);
    insert into public.instructions (recipe_id,position,step_text)
      select target,s.position,s.step_text
      from jsonb_to_recordset(item->'instructions') as s(position integer,step_text text);
    insert into public.recipe_collections (recipe_id,collection_id)
      select target,value::uuid from jsonb_array_elements_text(change->'ids');
    return;
  elsif action_name = 'delete' then
    delete from public.collections where id = target and owner_id = auth.uid();
    return;
  elsif action_name = 'new' then
    insert into public.collections (id,name) values (target,change->>'name');
  elsif action_name = 'edit' then
    update public.collections set name = change->>'name'
      where id = target and owner_id = auth.uid();
    if not found then raise exception 'Collection unavailable'; end if;
    delete from public.recipe_collections where collection_id = target and owner_id = auth.uid();
  else
    raise exception 'Unknown cookbook action';
  end if;

  insert into public.recipe_collections (collection_id,recipe_id)
    select target,value::uuid from jsonb_array_elements_text(change->'ids');
end;
$$;

revoke execute on function public.change_cookbook(jsonb) from public, anon;
grant execute on function public.change_cookbook(jsonb) to authenticated;

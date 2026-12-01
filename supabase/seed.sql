insert into support.workspace_status (id, label, dataset)
values (true, 'Local support workspace', 'synthetic')
on conflict (id) do nothing;

-- VendaFácil — SQL de instalação/atualização. Execute no SQL Editor do Supabase.
-- Este arquivo não contém credenciais; pode ser versionado no repositório.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null default '', email text,
 role text not null default 'customer' check (role in ('admin','staff','customer')),
 admin_validated boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists admin_validated boolean not null default false;

create table if not exists public.products (
 id uuid primary key default gen_random_uuid(), name text not null,
 reference_price numeric(12,2) not null default 0 check(reference_price>=0),
 brand text not null default '', category text not null default '', sku text unique,
 description text not null default '', size text not null default '', image_url text,
 price numeric(12,2) not null check(price>=0), stock integer not null default 0 check(stock>=0),
 active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.product_costs (
 product_id uuid primary key references public.products(id) on delete cascade,
 cost numeric(12,2) not null default 0 check(cost>=0), updated_at timestamptz not null default now()
);
do $$ begin
 if exists (select 1 from information_schema.columns where table_schema='public' and table_name='products' and column_name='cost') then
   execute 'insert into public.product_costs(product_id,cost) select id,cost from public.products on conflict(product_id) do update set cost=excluded.cost';
   execute 'alter table public.products drop column cost';
 end if;
end $$;
alter table public.products add column if not exists reference_price numeric(12,2);
update public.products set reference_price=price where reference_price is null or (reference_price=0 and price>0);
alter table public.products alter column reference_price set not null;
alter table public.products alter column reference_price set default 0;

create table if not exists public.orders (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.profiles(id),
 status text not null default 'pending' check(status in ('pending','confirmed','preparing','ready','completed','cancelled')),
 total numeric(12,2) not null default 0, discount_total numeric(12,2) not null default 0, notes text not null default '', created_at timestamptz not null default now()
);
alter table public.orders add column if not exists payment_method text not null default 'a_combinar';
do $$ begin
 if not exists (select 1 from pg_constraint where conname='orders_payment_method_valid') then
  alter table public.orders add constraint orders_payment_method_valid check(payment_method in ('a_combinar','pix','dinheiro','cartao'));
 end if;
end $$;

alter table public.orders add column if not exists installments integer not null default 1;
do $$ begin
 if not exists (select 1 from pg_constraint where conname='orders_installments_valid') then
  alter table public.orders add constraint orders_installments_valid check(installments between 1 and 99);
 end if;
end $$;

create table if not exists public.order_items (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
 product_id uuid references public.products(id), quantity integer not null check(quantity>0), unit_price numeric(12,2) not null check(unit_price>=0), reference_unit_price numeric(12,2) not null default 0 check(reference_unit_price>=0)
);
alter table public.orders add column if not exists discount_total numeric(12,2) not null default 0;
alter table public.order_items add column if not exists reference_unit_price numeric(12,2) not null default 0;
update public.order_items oi set reference_unit_price=oi.unit_price where reference_unit_price=0;

do $$ begin
 if not exists (select 1 from pg_constraint where conname='products_reference_not_below_sale') then
  alter table public.products add constraint products_reference_not_below_sale check(reference_price>=price);
 end if;
end $$;

-- Se uma integração ou inserção administrativa omitir o preço de referência,
-- usa o próprio preço de venda como referência, evitando produtos inválidos.
create or replace function public.set_product_reference_price() returns trigger
language plpgsql set search_path=public,pg_temp
as $$ begin
 if new.reference_price is null or (new.reference_price=0 and new.price>0) then
  new.reference_price:=new.price;
 end if;
 return new;
end $$;
drop trigger if exists products_reference_price_default on public.products;
create trigger products_reference_price_default
before insert or update of price,reference_price on public.products
for each row execute function public.set_product_reference_price();

create table if not exists public.expenses (
 id uuid primary key default gen_random_uuid(), description text not null,
 amount numeric(12,2) not null check(amount>0), created_at timestamptz not null default now(),
 created_by uuid not null references public.profiles(id)
);

create or replace function public.current_role() returns text
language sql stable security definer set search_path=public,pg_temp
as $$ select role from public.profiles where id=auth.uid() $$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path=public,pg_temp
as $$ select coalesce(public.current_role() in ('admin','staff'),false) $$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path=public,pg_temp
as $$ select coalesce(public.current_role()='admin',false) $$;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public,pg_temp
as $$ begin
 insert into public.profiles(id,full_name,email,role)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.email,'customer')
 on conflict(id) do nothing;
 return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_costs enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.expenses enable row level security;

drop policy if exists "profile read self or staff" on public.profiles;
drop policy if exists "profile update admin only" on public.profiles;
drop policy if exists "products public active read" on public.products;
drop policy if exists "products staff insert" on public.products;
drop policy if exists "products staff update" on public.products;
drop policy if exists "products admin delete" on public.products;
drop policy if exists "product costs admin only" on public.product_costs;
drop policy if exists "orders customer or staff read" on public.orders;
drop policy if exists "order items customer or staff read" on public.order_items;
drop policy if exists "expenses admin read" on public.expenses;
drop policy if exists "expenses admin insert" on public.expenses;
drop policy if exists "expenses admin delete" on public.expenses;

create policy "profile read self or staff" on public.profiles for select to authenticated
using(id=auth.uid() or public.is_staff());
create policy "profile update admin only" on public.profiles for update to authenticated
using(public.is_admin()) with check(public.is_admin());
create policy "products public active read" on public.products for select to anon,authenticated
using(active=true or public.is_staff());
create policy "products staff insert" on public.products for insert to authenticated with check(public.is_staff());
create policy "products staff update" on public.products for update to authenticated using(public.is_staff()) with check(public.is_staff());
create policy "products admin delete" on public.products for delete to authenticated using(public.is_admin());
create policy "product costs admin only" on public.product_costs for all to authenticated
using(public.is_admin()) with check(public.is_admin());
create policy "orders customer or staff read" on public.orders for select to authenticated
using(customer_id=auth.uid() or public.is_staff());
create policy "order items customer or staff read" on public.order_items for select to authenticated
using(exists(select 1 from public.orders o where o.id=order_id and (o.customer_id=auth.uid() or public.is_staff())));
create policy "expenses admin read" on public.expenses for select to authenticated using(public.is_admin());
create policy "expenses admin insert" on public.expenses for insert to authenticated with check(public.is_admin() and created_by=auth.uid());
create policy "expenses admin delete" on public.expenses for delete to authenticated using(public.is_admin());

drop function if exists public.place_order(jsonb,text);
drop function if exists public.place_order(jsonb,text,text);
create or replace function public.place_order(p_items jsonb,p_notes text default '',p_payment_method text default 'pix',p_installments integer default 1) returns uuid
language plpgsql security definer set search_path=public,pg_temp
as $$
declare v_order uuid; v_total numeric(12,2):=0; v_reference_total numeric(12,2):=0; v_discount numeric(12,2):=0; v_item jsonb; v_pid uuid; v_qty int; v_price numeric(12,2); v_reference numeric(12,2); v_stock int; v_validated boolean;
begin
 if auth.uid() is null then raise exception 'Faça login para realizar o pedido.'; end if;
 if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Carrinho inválido.'; end if;
 if jsonb_array_length(p_items)=0 or jsonb_array_length(p_items)>50 then raise exception 'Carrinho inválido.'; end if;
 if length(coalesce(p_notes,''))>500 then raise exception 'Observação muito longa.'; end if;
  if p_payment_method is null or p_payment_method not in ('a_combinar','pix','dinheiro','cartao') then raise exception 'Forma de pagamento inválida.'; end if;
 if p_installments is null or p_installments<1 or p_installments>99 then raise exception 'Quantidade de parcelas inválida.'; end if;
 select (admin_validated and role='customer') into v_validated from public.profiles where id=auth.uid();
 if p_payment_method='a_combinar' and not coalesce(v_validated,false) then raise exception 'A opção A combinar está disponível somente para clientes com cadastro validado pelo administrador.'; end if;
 if p_payment_method<>'a_combinar' and p_installments<>1 then raise exception 'Parcelamento disponível somente na opção A combinar.'; end if;
 if (select count(distinct item.value->>'product_id') from jsonb_array_elements(p_items) as item(value)) <> jsonb_array_length(p_items) then raise exception 'Remova produtos duplicados do carrinho.'; end if;
 for v_item in select * from jsonb_array_elements(p_items) loop
   v_pid := (v_item->>'product_id')::uuid; v_qty := (v_item->>'quantity')::int;
   if v_qty is null or v_qty<1 or v_qty>99 then raise exception 'Quantidade inválida.'; end if;
   select price,reference_price,stock into v_price,v_reference,v_stock from public.products where id=v_pid and active=true for update;
   if not found then raise exception 'Produto indisponível.'; end if;
   if v_stock<v_qty then raise exception 'Estoque insuficiente para um dos produtos.'; end if;
   if v_reference<v_price then raise exception 'Preço de referência inválido para um dos produtos.'; end if;
   v_total:=v_total+(v_price*v_qty); v_reference_total:=v_reference_total+(v_reference*v_qty);
 end loop;
 v_discount:=greatest(0,v_reference_total-v_total);
 if p_installments>1 and (p_payment_method<>'a_combinar' or v_total<=100 or floor(v_total/p_installments)<50) then
   raise exception 'Parcelamento inválido: pedidos devem superar R$ 100,00 e cada parcela deve ser de pelo menos R$ 50,00.';
 end if;
 insert into public.orders(customer_id,total,discount_total,notes,payment_method,installments)
 values(auth.uid(),v_total,v_discount,coalesce(p_notes,''),p_payment_method,p_installments) returning id into v_order;
 for v_item in select * from jsonb_array_elements(p_items) loop
   v_pid := (v_item->>'product_id')::uuid; v_qty := (v_item->>'quantity')::int;
   select price,reference_price into v_price,v_reference from public.products where id=v_pid;
   insert into public.order_items(order_id,product_id,quantity,unit_price,reference_unit_price) values(v_order,v_pid,v_qty,v_price,v_reference);
   update public.products set stock=stock-v_qty,updated_at=now() where id=v_pid;
 end loop;
 return v_order;
end $$;

create or replace function public.set_order_status(p_order_id uuid,p_status text) returns void
language plpgsql security definer set search_path=public,pg_temp
as $$
declare v_old text;
begin
 if not public.is_staff() then raise exception 'Permissão insuficiente.'; end if;
 if p_status is null or p_status not in ('confirmed','preparing','ready','completed','cancelled') then raise exception 'Status inválido.'; end if;
 select status into v_old from public.orders where id=p_order_id for update;
 if not found then raise exception 'Pedido não encontrado.'; end if;
 if v_old in ('cancelled','completed') then raise exception 'Pedido finalizado não pode ser alterado.'; end if;
 if v_old=p_status then return; end if;
 if not ((v_old='pending' and p_status in ('confirmed','cancelled')) or
         (v_old='confirmed' and p_status in ('preparing','cancelled')) or
         (v_old='preparing' and p_status in ('ready','cancelled')) or
         (v_old='ready' and p_status in ('completed','cancelled'))) then
   raise exception 'Transição de status não permitida.';
 end if;
 if p_status='cancelled' then
   update public.products p set stock=p.stock+x.qty,updated_at=now()
   from (select product_id,sum(quantity)::integer qty from public.order_items where order_id=p_order_id and product_id is not null group by product_id) x
   where p.id=x.product_id;
 end if;
 update public.orders set status=p_status where id=p_order_id;
end $$;

revoke all on public.profiles,public.products,public.product_costs,public.orders,public.order_items,public.expenses from anon,authenticated;
grant usage on schema public to anon,authenticated;
grant select on public.products to anon,authenticated;
grant insert,update,delete on public.products to authenticated;
grant select,insert,update,delete on public.product_costs to authenticated;
grant select,update on public.profiles to authenticated;
grant select on public.orders,public.order_items to authenticated;
grant select,insert,delete on public.expenses to authenticated;
revoke all on function public.place_order(jsonb,text,text,integer) from public,anon;
grant execute on function public.place_order(jsonb,text,text,integer) to authenticated;
revoke all on function public.set_order_status(uuid,text) from public,anon;
grant execute on function public.set_order_status(uuid,text) to authenticated;
revoke all on function public.current_role() from public;
revoke all on function public.is_staff() from public;
revoke all on function public.is_admin() from public;
-- Necessário para a política de leitura pública do catálogo, que avalia is_staff().
-- As funções retornam apenas o papel do usuário autenticado atual; para anon, retornam false/null.
grant execute on function public.current_role() to anon,authenticated;
grant execute on function public.is_staff() to anon,authenticated;
grant execute on function public.is_admin() to anon,authenticated;

-- Depois de criar a primeira conta pelo aplicativo, promova-a a administradora:
-- update public.profiles set role='admin' where email='SEU_EMAIL_DE_CADASTRO';

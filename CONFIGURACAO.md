# VendaFácil — instalação e ativação

## O que está entregue
Aplicativo web responsivo com estrutura PWA instalável, autenticação Supabase, catálogo público, cadastro de clientes, carrinho, criação de pedidos com validação transacional de preço/estoque, histórico de pedidos, área de produtos para equipe, operação de pedidos, gestão de usuários e despesas para administrador e exportação CSV.

## 1. Criar o banco gratuito

Use o plano Free para iniciar. Ele é adequado para testes e uma operação pequena, mas não oferece garantia de disponibilidade nem backups automáticos; não o trate como infraestrutura crítica sem cópias de segurança próprias.

1. Crie uma conta no Supabase e um projeto.
2. No projeto, abra **SQL Editor** e execute todo o conteúdo de `supabase.sql`.
3. Em **Project Settings → API** (ou Connect), copie a Project URL e a chave pública `anon`/`publishable`.
4. Nunca copie a chave `service_role`/secret para o aplicativo.

## 2. Publicar gratuitamente sem abandonar o GitHub
1. Crie um repositório no GitHub e envie todos os arquivos desta pasta para a raiz. O GitHub continua sendo o local do código.
2. Crie uma conta gratuita na Cloudflare e abra **Workers & Pages → Create → Pages → Connect to Git**.
3. Conecte o GitHub e selecione o repositório VendaFácil. Escolha implantação de site estático; use `exit 0` como comando de build e `.` como diretório de saída; mantenha o diretório raiz do projeto como padrão (raiz do repositório).
4. Publique. A Cloudflare fornecerá um endereço HTTPS `*.pages.dev`. O arquivo `_headers` já acompanha a configuração de cabeçalhos de segurança.
5. A Cloudflare Pages oferece plano Free; os limites atuais incluem até 500 builds/mês e 20.000 arquivos por projeto. Confira os limites oficiais antes de crescer.

**Por que não GitHub Pages ou Supabase Storage?** Os termos oficiais do GitHub proíbem usar Pages como hospedagem gratuita para operar um negócio online ou e-commerce. O Supabase Storage serve arquivos, mas a documentação informa que arquivos HTML são entregues como texto simples, não como página executável. O GitHub permanece como repositório e o Supabase como banco/autenticação; a Cloudflare Pages é apenas a hospedagem estática adicional necessária para publicar o site corretamente.

## 3. Conectar e criar administrador
1. Abra `config.js` no repositório e preencha `url` com a Project URL e `anonKey` com a chave pública `sb_publishable_...` (ou `anon` legada). Faça commit e aguarde a Cloudflare publicar. Assim a configuração vale para todos os visitantes; não é necessário digitar a chave em cada aparelho. A tela manual continua disponível para testes locais.
2. Nunca coloque em `config.js` a chave `service_role`, `sb_secret`, senhas ou tokens privados. A chave anon/publishable é pública e depende de RLS ativa.
3. Abra o VendaFácil publicado e crie sua conta pelo botão **Criar conta**. Confirme o e-mail caso a confirmação esteja habilitada.
4. No Supabase → SQL Editor, execute o comando abaixo substituindo pelo e-mail da sua conta:
   `update public.profiles set role='admin' where email='seu-email@exemplo.com';`
5. Saia e entre novamente no app. A área Administração estará disponível.
6. Cadastre produtos manualmente ou use a área **Importar catálogo por planilha**. Baixe `modelo-catalogo.csv`, preencha com produtos e preços que você tenha autorização para utilizar e importe. SKU existente atualiza o produto; SKU novo cria um produto. A coluna `cost` é importada somente pelo administrador.
7. Para produtos Boticário, consulte o portal/app de revendedor e o Catálogo Digital oficial. Não foi localizada API/exportação pública autorizada para sincronizar automaticamente o catálogo completo; portanto, não automatize login, scraping ou cópia em massa sem autorização do Grupo Boticário.
8. Antes de abrir o cadastro ao público, configure proteção contra abuso/captcha nas opções de autenticação do Supabase e revise as opções de confirmação de e-mail.

## 4. Instalar no celular
- Android: abra o endereço HTTPS no Chrome e escolha **Instalar app** ou **Adicionar à tela inicial**.
- iPhone: abra no Safari, toque em Compartilhar e escolha **Adicionar à Tela de Início**.
- Computador: use o ícone de instalação do navegador, quando disponível.

## Segurança e operação
- O banco centralizado sincroniza contas e aparelhos conectados ao mesmo projeto.
- RLS limita leitura de pedidos aos seus clientes e equipe; custos de produtos ficam em tabela privada acessível apenas ao administrador; novos cadastros recebem papel `customer`.
- A primeira conta não vira administradora automaticamente: faça a promoção pelo SQL acima.
- Preços e estoque dos pedidos são recalculados/validados no banco por uma função transacional; funcionários alteram apenas o status via RPC, sem permissão para alterar total/cliente.
- O custo de aquisição fica separado dos dados públicos do catálogo e só o administrador pode consultá-lo. A chave pública é apropriada para frontend somente porque as políticas RLS estão ativadas. Nunca exponha `service_role`.
- O cache offline guarda apenas os arquivos básicos da interface. Pedidos, login e alterações exigem internet.
- O pacote não inclui gateway de pagamento, Pix automático, cartão, emissão fiscal, cálculo de frete, API oficial do Grupo Boticário nem sincronização de estoque com fornecedor. A importação CSV é manual e depende de dados obtidos legitimamente.
- Custos de processamento de pagamento, domínio próprio, excedentes/upgrade do banco e serviços externos podem existir. Planos gratuitos têm limites e não são garantia de operação comercial em escala.
- Relatórios são gerenciais e não substituem sistema contábil/fiscal.

## Arquivos
- `index.html`, `styles.css`, `app.js`: interface e lógica. `config.js`: configuração pública global do Supabase. `modelo-catalogo.csv`: modelo de importação de produtos.
- `supabase.sql`: estrutura do banco, políticas e função segura de pedidos.
- `manifest.webmanifest`, `sw.js`, `icon.svg`, `icon-192.png`, `icon-512.png`: instalação PWA e cache da interface. `_headers`: cabeçalhos HTTP de segurança para Cloudflare Pages.

## Limitação importante desta entrega
Este é um pacote-fonte revisado para configuração e publicação, não um serviço já hospedado ou certificado para produção. A sincronização multiaparelho só começa depois de criar/configurar o projeto Supabase e publicar o site. Não há credenciais externas embutidas.

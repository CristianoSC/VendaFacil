# VendaFácil — configuração e ativação

## Situação do projeto
O repositório GitHub guarda o código-fonte e o arquivo `supabase.sql`. O Supabase fornece banco de dados e autenticação. A Cloudflare hospeda a aplicação web/PWA. A publicação e a sincronização entre aparelhos só estarão ativas depois de concluir as etapas abaixo.

O arquivo `supabase.sql` está na raiz do repositório e pode ser consultado/baixado diretamente pelo GitHub. O modelo CSV é gerado pelo próprio aplicativo no botão **Baixar modelo CSV**. A configuração Supabase é informada na tela inicial e fica salva no navegador/aparelho.

## 1. Configurar o Supabase
1. Abra seu projeto no Supabase (o plano Free pode servir para iniciar).
2. Abra **SQL Editor**.
3. Abra o arquivo `supabase.sql` na raiz deste repositório, copie todo o conteúdo e execute no SQL Editor. O arquivo não contém chaves nem credenciais e fica versionado junto ao código.
4. Em **Project Settings → API** (ou **Connect**), copie a **Project URL** e a chave pública **publishable** ou **anon** legada.
5. Nunca use `service_role`, `sb_secret`, senha ou token privado no aplicativo.

## 2. Publicar pela Cloudflare Pages usando o GitHub
**Para este projeto, use Cloudflare Pages (site estático), não o fluxo Workers Builds.** O VendaFácil é HTML, CSS e JavaScript estáticos e não precisa de um Worker com comando Wrangler.

1. Na Cloudflare, abra **Workers & Pages** → **Create application**.
2. Se aparecer a escolha, selecione **Pages** ou **Continue to Pages** (não crie um Worker).
3. Escolha **Connect to Git** / **Import an existing Git repository**, autorize o GitHub e selecione `CristianoSC/VendaFacil`.
4. Na configuração de build, selecione **None** ou nenhum framework.
5. Deixe **Build command** vazio, se permitido. Se o formulário exigir um comando, use `exit 0`.
6. Em **Build output directory**, informe `.` (ponto), pois o `index.html` está na raiz do repositório.
7. Em **Root directory / Path**, mantenha a raiz padrão do repositório (`/` ou vazio, conforme a tela).
8. Selecione a branch de produção `main` e clique em **Save and Deploy**.

A Cloudflare Pages deve fornecer um endereço HTTPS terminado em `.pages.dev`. Não é necessário criar API token, variável de ambiente ou chave Supabase na etapa de hospedagem. Não preencha o fluxo de **Workers Builds** com comandos Wrangler: se a tela mostrar **Deploy command** ou pedir configuração de Worker, volte e escolha Pages.

Documentação oficial: [Cloudflare Pages — configuração de build](https://developers.cloudflare.com/pages/configuration/build-configuration/) e [integração Git](https://developers.cloudflare.com/pages/get-started/git-integration/).

## 3. Conectar o aplicativo ao banco
1. Abra o endereço HTTPS publicado.
2. Na tela **Configure sua loja**, informe a Project URL e a chave pública publishable/anon.
3. Clique em **Conectar banco de dados**. A configuração fica salva somente naquele navegador/aparelho; em outro celular, repita essa conexão uma vez.
4. Crie sua conta em **Criar conta**. Novas contas recebem o perfil de cliente.
5. No Supabase → SQL Editor, promova sua conta inicial a administrador, substituindo o e-mail pelo usado no cadastro:

```sql
update public.profiles
set role='admin'
where email='SEU_EMAIL_DE_CADASTRO';
```

6. Saia e entre novamente. A área Administração deverá aparecer se o SQL e a promoção tiverem sido executados corretamente.

## 4. Produtos e catálogo
1. Na área Produtos, clique em **Baixar modelo CSV** para gerar uma planilha de exemplo.
2. Preencha os produtos e importe o CSV no aplicativo. Use dados, imagens e descrições que você tenha autorização para utilizar.
3. O VendaFácil não acessa automaticamente a conta/portal de revendedor do Grupo Boticário. Não foi confirmada uma API pública autorizada para sincronização automática do catálogo.

## 5. Instalar no celular
- Android: abra o endereço HTTPS no Chrome e escolha **Instalar app** ou **Adicionar à tela inicial**.
- iPhone: abra no Safari, toque em Compartilhar e escolha **Adicionar à Tela de Início**.
- Computador: use o ícone de instalação do navegador, quando disponível.

## Preços, promoções e privacidade comercial
- `reference_price` registra o preço normal/de referência (por exemplo, o preço divulgado pelo Grupo Boticário); `price` registra o preço efetivo de venda da loja. O sistema calcula o desconto pela diferença entre eles. Informe um valor de referência verdadeiro e vigente, sem inflá-lo artificialmente para anunciar desconto.
- A loja pode definir seu próprio preço de venda, inclusive abaixo do preço promocional divulgado pelo Grupo. Atualize o preço de referência e o preço de venda conforme a promoção vigente.
- O custo de compra fica em tabela separada (`product_costs`), com acesso exclusivo ao administrador pelas políticas RLS. Não é exibido no catálogo nem no pedido do cliente.
- Na instalação/atualização do banco, o SQL ajusta referências antigas vazias ou zeradas para o preço de venda e aplica uma proteção para que novos produtos sem referência informada usem o próprio preço de venda.
- O cliente vê o preço de venda, o desconto promocional e o total do pedido; nunca vê o custo de aquisição.

## Segurança, limites e itens ainda não incluídos
- O banco centraliza os dados; aparelhos conectados ao mesmo projeto compartilham catálogo, contas e pedidos.
- O aplicativo usa chave pública no navegador e depende das políticas RLS do SQL para proteger os dados.
- Nunca exponha `service_role`, `sb_secret`, senhas ou tokens privados.
- O cache offline guarda apenas os arquivos básicos da interface. Login, pedidos e alterações precisam de internet.
- Ainda não há gateway de pagamento, Pix automático, cartão, emissão fiscal, cálculo de frete ou integração oficial com o Grupo Boticário.
- Planos gratuitos têm limites e não garantem disponibilidade, backup automático ou operação comercial em escala. Domínio próprio, pagamentos, frete, serviços fiscais e excedentes podem gerar custos.
- Relatórios são gerenciais e não substituem controle contábil/fiscal.

## Arquivos no repositório
`index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, ícones, `_headers` e `supabase.sql`. O modelo CSV é gerado pelo aplicativo; não é necessário manter um arquivo de configuração com credenciais no repositório.


### Formas de pagamento
No fechamento do pedido, o cliente pode selecionar **A combinar**, Pix, dinheiro ou cartão. A escolha fica registrada no pedido e aparece no histórico, na área administrativa e na exportação CSV. A opção “A combinar” permite acertar a forma de pagamento diretamente com o cliente; o aplicativo não processa pagamentos nem cobra automaticamente.


## Validação de clientes e parcelamento
- Novos cadastros começam como **não validados**.
- Em Administração → usuários, o administrador define **Cadastro validado: Sim/Não**.
- Somente clientes com cadastro validado visualizam e podem selecionar **A combinar**. O banco também bloqueia essa forma de pagamento para contas não validadas.
- Na opção **A combinar**, pedidos acima de R$ 100,00 podem ser parcelados. O aplicativo calcula as opções possíveis e não permite parcela inferior a R$ 50,00. Exemplo: pedido de R$ 150,00 permite 2x de R$ 75,00 ou 3x de R$ 50,00.
- O parcelamento é registrado no pedido. O VendaFácil não cobra nem processa as parcelas; o acerto é feito diretamente com o cliente.

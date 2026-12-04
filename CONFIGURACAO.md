# VendaFácil — configuração e ativação

## Situação do projeto
O repositório GitHub guarda o código-fonte. O Supabase fornece banco de dados e autenticação. A Cloudflare hospeda a aplicação web/PWA. A publicação e a sincronização entre aparelhos só estarão ativas depois de concluir as etapas abaixo.

**Importante:** por decisão de segurança e organização, estes arquivos não ficam na raiz do repositório público: `config.js`, `supabase.sql` e `modelo-catalogo.csv`.
- A URL e a chave pública do Supabase são informadas na tela inicial e ficam salvas no navegador/aparelho.
- O SQL é executado separadamente no SQL Editor do Supabase, usando o arquivo `VendaFacil-supabase-atualizado.sql` fornecido fora do GitHub.
- O modelo CSV é gerado pelo próprio aplicativo no botão **Baixar modelo CSV**.

## 1. Configurar o Supabase
1. Abra seu projeto no Supabase (o plano Free pode servir para iniciar).
2. Abra **SQL Editor**.
3. Cole e execute todo o conteúdo do arquivo SQL fornecido separadamente. Não envie esse arquivo ao repositório público.
4. Em **Project Settings → API** (ou **Connect**), copie a **Project URL** e a chave pública **publishable** ou **anon** legada.
5. Nunca use `service_role`, `sb_secret`, senha ou token privado no aplicativo.

## 2. Publicar pela Cloudflare usando o GitHub
1. Mantenha o repositório `CristianoSC/VendaFacil` e a branch `main`.
2. Na Cloudflare, conecte o repositório em **Workers & Pages** e configure hospedagem de arquivos estáticos.
3. Use a raiz do repositório como diretório do projeto e diretório de saída dos arquivos estáticos, conforme os campos disponíveis.
4. Se houver **Build command**, deixe vazio quando permitido. Não crie API token nem variável de ambiente para o Supabase nesta etapa.
5. Conclua a implantação e aguarde a Cloudflare fornecer o endereço HTTPS.

A interface da Cloudflare pode variar entre Pages e Workers Builds. Se a tela não oferecer claramente publicação de arquivos estáticos, pare e informe os campos exibidos; não invente comandos nem preencha valores de token.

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

## Segurança, limites e itens ainda não incluídos
- O banco centraliza os dados; aparelhos conectados ao mesmo projeto compartilham catálogo, contas e pedidos.
- O aplicativo usa chave pública no navegador e depende das políticas RLS do SQL para proteger os dados.
- Nunca exponha `service_role`, `sb_secret`, senhas ou tokens privados.
- O cache offline guarda apenas os arquivos básicos da interface. Login, pedidos e alterações precisam de internet.
- Ainda não há gateway de pagamento, Pix automático, cartão, emissão fiscal, cálculo de frete ou integração oficial com o Grupo Boticário.
- Planos gratuitos têm limites e não garantem disponibilidade, backup automático ou operação comercial em escala. Domínio próprio, pagamentos, frete, serviços fiscais e excedentes podem gerar custos.
- Relatórios são gerenciais e não substituem controle contábil/fiscal.

## Arquivos no repositório
`index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, ícones e `_headers`. Os arquivos SQL e cópias locais de configuração permanecem fora do repositório público.

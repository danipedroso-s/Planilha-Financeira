# Planilha Financeira - Santtiago

Dashboard financeiro que lê a aba **Base financeira** de uma planilha privada do Google Sheets. HTML, CSS e JavaScript puros, sem servidor, sem dependências e sem etapa de compilação.

## Como o acesso funciona

- O site é público, mas **não contém nenhum dado**. Quem abre o link vê só a tela de login.
- A pessoa clica em **Entrar com Google** e o navegador lê a planilha direto do Google, com a conta dela.
- Só aparecem dados para contas com quem a planilha está **compartilhada no Google Drive**. Para tirar o acesso de alguém, basta remover a pessoa do compartilhamento.
- Enquanto o app OAuth estiver em modo de **teste** no Google Cloud, só os e-mails cadastrados como usuários de teste conseguem entrar (camada extra).
- Somente leitura (`spreadsheets.readonly`). Nada é gravado na planilha e nenhum token ou lançamento é salvo no navegador. Ao clicar em **Sair**, a autorização é revogada.

## Configuração

`public/config.js` guarda os IDs públicos: o `clientId` OAuth, o ID da planilha e o ID da aba (`sheetId`). O ID da aba continua valendo se ela for renomeada. Nunca coloque client secret, tokens ou senhas no repositório.

O dashboard lê a partir da linha 4 (cabeçalho `Ano, Mês, Natureza, Descrição, Categoria, Valor planejado, Vencimento, Pagar com salário, Pago/recebido em, Fonte de renda, Situação`) até a coluna M.

## Publicar (Vercel)

1. Importe o repositório na Vercel com **Framework Preset: Other**, sem comando de build. A saída é `public/` (definida em `vercel.json`).
2. Em **Settings → Deployment Protection**, deixe a proteção da Vercel **desligada para Production**. Quem controla o acesso agora é o login Google.
3. Em **Settings → Environment Variables**, apague as variáveis antigas (`GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` etc.). Elas não são mais usadas.
4. No **Google Cloud → APIs e serviços → Credenciais**, abra o cliente OAuth de `config.js` e adicione o endereço do site em **Origens JavaScript autorizadas** (por exemplo `https://planilha-financeira.vercel.app`). Para testar localmente, inclua também `http://localhost:8080`.
5. Em **Tela de consentimento OAuth / Público**, cadastre como usuários de teste os e-mails Google que podem entrar.
6. Confira se a **Google Sheets API** está ativada no mesmo projeto do Google Cloud.

## Testar localmente

```bash
npx serve public -l 8080
```

Abra `http://localhost:8080` (o endereço precisa estar nas origens autorizadas do OAuth).

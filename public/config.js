// Configuração pública. O clientId OAuth é público: nunca coloque client secret ou tokens aqui.
// Quem decide o acesso é o compartilhamento da planilha no Google Drive.
window.PLANILHA_CONFIG = Object.freeze({
  clientId: "1042189089079-e23lkumpci2lkger1oothn621hj4olfd.apps.googleusercontent.com",
  spreadsheetId: "1ZJg4UDYPZ-9_PIblQF41K95MvE5DKkk5OwP4P7y0rKI",
  sheetId: 321864201, // aba "Base financeira", pelo ID: pode ser renomeada
  firstRow: 4,        // linha do cabeçalho (Ano, Mês, Natureza…)
});

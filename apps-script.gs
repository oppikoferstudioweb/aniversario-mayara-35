/**
 * Google Apps Script — Convite Mayara · 35
 * Como usar:
 * 1. Crie uma planilha no Google Sheets com 2 abas: "RSVP" e "Mural".
 * 2. Na aba "RSVP", linha 1: Data/Hora | Nome | Presença | Adultos | Crianças | Acompanhantes | Recado
 * 3. Na aba "Mural", linha 1: Data | Nome | Recado | Aprovado
 * 4. Extensões > Apps Script > cole este código > Implantar > Nova implantação > App da Web
 *    (Executar como: Eu | Quem pode acessar: Qualquer pessoa).
 * 5. Cole a URL gerada em `googleScriptUrl` no arquivo `script.js`.
 */

function getSheetByNames(ss, candidates) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var name = sheets[i].getName().toLowerCase();
    for (var j = 0; j < candidates.length; j++) {
      if (name === candidates[j].toLowerCase()) return sheets[i];
    }
  }
  return null;
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var data = JSON.parse(e.postData.contents);
  var now = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  var rsvpSheet = getSheetByNames(ss, ['RSVP']);
  if (rsvpSheet) {
    rsvpSheet.appendRow([
      now,
      data.name || '',
      data.attendance === 'sim' ? 'Confirmado' : 'Não poderá ir',
      data.adults || 0,
      data.children || 0,
      data.companions || '',
      data.message || ''
    ]);
  }

  if (data.message && String(data.message).trim() !== '') {
    var muralSheet = getSheetByNames(ss, ['recados', 'mural']);
    if (muralSheet) {
      muralSheet.appendRow([
        Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM'),
        data.name || '',
        String(data.message).trim(),
        'SIM'
      ]);
    }
  }

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'mural';
  if (action !== 'mural') {
    return ContentService
      .createTextOutput(JSON.stringify({ messages: [] }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var muralSheet = getSheetByNames(ss, ['recados', 'mural']);
  var messages = [];

  if (muralSheet && muralSheet.getLastRow() > 1) {
    var rows = muralSheet.getRange(2, 1, muralSheet.getLastRow() - 1, 4).getValues();
    for (var i = rows.length - 1; i >= 0; i--) {
      var approved = String(rows[i][3] || '').toUpperCase();
      if (approved === 'SIM' || approved === '') {
        messages.push({
          date: String(rows[i][0] || ''),
          name: String(rows[i][1] || ''),
          message: String(rows[i][2] || '')
        });
      }
    }
  }

  return ContentService
    .createTextOutput(JSON.stringify({ messages: messages }))
    .setMimeType(ContentService.MimeType.JSON);
}

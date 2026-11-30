/**
 * Google Apps Script — Convite Mayara · 35 (com Alertas em tempo real no Gmail)
 *
 * COMO ATUALIZAR SUA IMPLANTAÇÃO EXISTENTE (SEM MUDAR A URL DO SITE):
 * 1. Na sua planilha, abra: Extensões > Apps Script.
 * 2. Substitua todo o código por este arquivo.
 * 3. Salve (Ctrl+S).
 * 4. Para testar na hora: no menu superior escolha a função `testarAlertas` e clique em "Executar"
 *    (na primeira vez, o Google pedirá para autorizar o envio de e-mail).
 * 5. Clique em: Implantar > Gerenciar implantações > ícone de lápis (Editar) >
 *    Versão: "Nova versão" > Implantar. (Isso mantém a mesma URL já ligada ao site!)
 */

var CONFIG_ALERTAS = {
  emailDestino: 'wallaceoppikofer@gmail.com',
  // Opcional: só preencha se o script NÃO tiver sido aberto de dentro da planilha (Extensões > Apps Script).
  // É o código que fica na URL da planilha entre /d/ e /edit
  spreadsheetId: '16Y3JzsvLf6K7vG6aHzBZU_Vaxkx83Ewu71SExhomzeY'
};

/**
 * FUNÇÃO DE TESTE RÁPIDO (Deixada no topo para você poder clicar direto em "Executar")
 */
function testarAlertas() {
  var ss = obterPlanilha();
  var rsvpSheet = getSheetByNames(ss, ['RSVP']);
  var now = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var resumo = calcularResumoConfirmados(rsvpSheet);

  Logger.log('Planilha encontrada: ' + ss.getName());
  Logger.log('Destino configurado: ' + (CONFIG_ALERTAS.emailDestino || Session.getActiveUser().getEmail()));
  Logger.log('Cota diaria restante de e-mails: ' + MailApp.getRemainingDailyQuota());

  enviarAlertas({
    name: 'Teste do Wallace',
    attendance: 'sim',
    adults: 2,
    children: 1,
    companions: 'Ana e Pedro',
    message: 'Mal podemos esperar para comemorar os 35 da Mayara!'
  }, now, resumo, true);

  Logger.log('E-mail disparado com sucesso!');
}

function obterPlanilha() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss && CONFIG_ALERTAS.spreadsheetId) {
    ss = SpreadsheetApp.openById(String(CONFIG_ALERTAS.spreadsheetId).trim());
  }
  if (!ss) {
    throw new Error('Planilha não encontrada. Abra o Apps Script por dentro da planilha (Extensões > Apps Script) ou preencha spreadsheetId em CONFIG_ALERTAS.');
  }
  return ss;
}

function getSheetByNames(ss, candidates) {
  if (!ss) ss = obterPlanilha();
  if (!candidates || !candidates.length) return null;
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    var name = sheets[i].getName().toLowerCase();
    for (var j = 0; j < candidates.length; j++) {
      if (name === candidates[j].toLowerCase()) return sheets[i];
    }
  }
  return null;
}

function calcularResumoConfirmados(rsvpSheet) {
  var resumo = { confirmacoes: 0, adultos: 0, criancas: 0, totalPessoas: 0 };
  if (!rsvpSheet || rsvpSheet.getLastRow() <= 1) return resumo;

  var rows = rsvpSheet.getRange(2, 1, rsvpSheet.getLastRow() - 1, 5).getValues();
  for (var i = 0; i < rows.length; i++) {
    var status = String(rows[i][2] || '').toLowerCase();
    if (status.indexOf('confirmado') !== -1) {
      var ad = Number(rows[i][3]) || 0;
      var cr = Number(rows[i][4]) || 0;
      resumo.confirmacoes += 1;
      resumo.adultos += ad;
      resumo.criancas += cr;
      resumo.totalPessoas += (ad + cr);
    }
  }
  return resumo;
}

function enviarAlertas(payload, nowStr, resumo, throwOnError) {
  var confirmado = payload.attendance === 'sim';
  var nome = String(payload.name || 'Convidado').trim();
  var adultos = Number(payload.adults) || 0;
  var criancas = Number(payload.children) || 0;
  var acompanhantes = String(payload.companions || '').trim();
  var recado = String(payload.message || '').trim();

  var emojiStatus = confirmado ? '🎉' : '💌';
  var textoStatus = confirmado ? 'CONFIRMOU PRESENÇA' : 'Não poderá ir';

  var linhas = [
    emojiStatus + ' Mayara 35 · ' + textoStatus,
    '',
    'Nome: ' + nome,
    'Horário: ' + nowStr
  ];

  if (confirmado) {
    linhas.push('Pessoas: ' + (adultos + criancas) + ' (' + adultos + ' adulto(s)' + (criancas > 0 ? ' + ' + criancas + ' criança(s)' : '') + ')');
    if (acompanhantes) {
      linhas.push('Acompanhantes: ' + acompanhantes);
    }
  }

  if (recado) {
    linhas.push('Recado p/ Mayara: "' + recado + '"');
  }

  linhas.push('');
  linhas.push('Placar da Pizzaria: ' + resumo.totalPessoas + ' pessoa(s) confirmada(s) (' + resumo.adultos + ' adultos + ' + resumo.criancas + ' crianças)');

  var mensagemTexto = linhas.join('\n');

  try {
    var email = CONFIG_ALERTAS.emailDestino || Session.getActiveUser().getEmail();
    if (email) {
      var assunto = (confirmado ? '✅ Confirmado: ' : '💌 Resposta: ') + nome + ' — Mayara 35 (' + resumo.totalPessoas + ' pessoas)';
      var htmlBody =
        '<div style="font-family:Arial,sans-serif;max-width:520px;color:#1e293b;line-height:1.5;">' +
          '<h2 style="margin:0 0 12px;color:#263B30;">' + emojiStatus + ' ' + textoStatus + '</h2>' +
          '<p style="margin:4px 0;"><strong>Nome:</strong> ' + nome + '</p>' +
          (confirmado
            ? '<p style="margin:4px 0;"><strong>Pessoas:</strong> ' + (adultos + criancas) + ' (' + adultos + ' adulto(s)' + (criancas > 0 ? ' + ' + criancas + ' criança(s)' : '') + ')</p>'
            : '') +
          (confirmado && acompanhantes
            ? '<p style="margin:4px 0;"><strong>Acompanhantes:</strong> ' + acompanhantes + '</p>'
            : '') +
          (recado
            ? '<div style="margin:12px 0;padding:12px 14px;background:#f7f4ee;border-left:3px solid #263B30;border-radius:6px;"><strong>Recado para a Mayara:</strong><br>“' + recado + '”</div>'
            : '') +
          '<hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;">' +
          '<p style="margin:0;font-size:13px;color:#475569;">📊 <strong>Placar atualizado da reserva:</strong> ' +
            resumo.totalPessoas + ' pessoa(s) confirmada(s) (' + resumo.adultos + ' adultos + ' + resumo.criancas + ' crianças)</p>' +
          '<p style="margin:6px 0 0;font-size:11px;color:#94a3b8;">Registrado em ' + nowStr + '</p>' +
        '</div>';

      MailApp.sendEmail({
        to: email,
        subject: assunto,
        body: mensagemTexto,
        htmlBody: htmlBody
      });
    } else if (throwOnError) {
      throw new Error('Nenhum e-mail de destino encontrado.');
    }
  } catch (errMail) {
    Logger.log('Erro ao enviar e-mail: ' + errMail);
    if (throwOnError) throw errMail;
  }
}

function doPost(e) {
  var ss = obterPlanilha();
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

  var resumo = calcularResumoConfirmados(rsvpSheet);
  enviarAlertas(data, now, resumo);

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

  var ss = obterPlanilha();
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

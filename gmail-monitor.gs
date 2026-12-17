// NairaFlow Gmail Bank Alert Monitor (Google Apps Script)
// 1. Paste into https://script.google.com, Save, and run `setup()` once.
// 2. Deploy -> Manage deployments -> Edit -> Version: New version -> Deploy.

const LABEL_NAME = 'NairaFlow_Logged';
const NTFY_TOPIC = 'nairaflow-taiwo-9921';
// Optional: set a secret word here (e.g. 'mysecret123') and append ?key=mysecret123 to your URL in NairaFlow
const SYNC_KEY = '';

function setup() {
  const props = PropertiesService.getScriptProperties();
  // Only track emails arriving AFTER setup() is run
  props.setProperty('startTime', String(Math.floor(Date.now() / 1000)));
  props.setProperty('lastScanMs', String(Date.now()));
  props.setProperty('alerts', '[]');
  props.setProperty('processedMsgIds', '[]');

  // Avoid duplicate triggers (every 5 mins stays well under Google's daily Gmail quota)
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('scanBankAlerts').timeBased().everyMinutes(5).create();
}

function extractTransactionAmount(body) {
  // Remove balance phrases so "Available balance is ₦50,000" is never picked over the actual transaction
  const cleaned = body.replace(/(?:available\s*balance|avail\.?\s*bal|account\s*balance|current\s*balance|ledger\s*balance|bal(?:ance)?\s*:)\s*(?:is|:)?\s*(?:NGN|₦|N(?=\s*[\d,]))?\s*[\d,]+(?:\.\d{1,2})?\s*(?:NGN|₦)?/gi, ' ');

  const specific = cleaned.match(/(?:your\s+transfer\s+of|credited\s+with|debited\s+with|tran\s*amt|transaction\s*amount|amount)\s*:?\s*(?:NGN|₦|N(?=\s*[\d,]))\s*([\d,]+(?:\.\d{1,2})?)/i)
    || cleaned.match(/(?:NGN|₦|N(?=\s*[\d,]))\s*([\d,]+(?:\.\d{1,2})?)\s*(?:has\s+left|was\s+credited|was\s+debited)/i);
  if (specific) return parseFloat(specific[1].replace(/,/g, '')) || 0;

  const fallback = cleaned.match(/(?:NGN|₦)\s*([\d,]+(?:\.\d{1,2})?)/i)
    || cleaned.match(/\b([\d,]+(?:\.\d{1,2})?)\s*NGN\b/i)
    || cleaned.match(/\bN\s*([\d,]+(?:\.\d{1,2})?)\b/);
  return fallback ? (parseFloat(fallback[1].replace(/,/g, '')) || 0) : 0;
}

function parseAlertMessage(msgId, from, subject, plainOrHtml, dateIso, startSec) {
  const msgSec = Math.floor(new Date(dateIso).getTime() / 1000);
  if (startSec && msgSec <= Number(startSec)) return null;

  const plain = (plainOrHtml || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  const body = (from + ' ' + subject + ' ' + plain).replace(/\s+/g, ' ').slice(0, 2500);

  // Wide filter: catches OPay, ALAT/Wema, Access, Moniepoint, Kuda, GTBank, Zenith, UBA, PalmPay, FirstBank, etc.
  // plus any debit/credit/transfer/payment/alert phrasing (user can discard unwanted items in NairaFlow).
  const isBankAlert = /\b(acct|account|avail\.?\s*bal|available\s*balance|tran\s*amt|credit|credited|debit|debited|transaction|transfer|deposit|withdrawal|withdraw|inflow|outflow|payment|paid|received|sent|has\s+left|pos|atm|opay|alat|wema|access|moniepoint|kuda|palmpay|gtbank|gtb|zenith|uba|firstbank|fidelity|sterling|stanbic|polaris|union\s*bank|providus|fairmoney|carbon|chipper)\b/i.test(body);
  if (!isBankAlert) return null;

  const amount = extractTransactionAmount(body);
  if (!amount || amount <= 0) return null;

  const subjText = `${from} ${subject}`;
  const subjCredit = /\b(credit|credited|cr|received|inflow|deposit|salary|payroll)\b/i.test(subjText);
  const subjDebit = /\b(debit|debited|dr|withdrawal|withdraw|sent|paid|outflow|purchase)\b/i.test(subjText);

  let isDebit = false;
  if (subjDebit && !subjCredit) {
    isDebit = true;
  } else if (subjCredit && !subjDebit) {
    isDebit = false;
  } else {
    isDebit = /\b(debit|debited|dr|withdrawal|withdraw|withdrawn|sent|transfer\s+to|your\s+transfer\s+of|has\s+left|paid|payment\s+to|outflow|purchase|pos|atm|deducted|spent|airtime|bill\s+payment|charge)\b/i.test(body);
  }

  const nameMatch = body.match(/(?:Name|Beneficiary|Recipient)\s*:\s*([A-Za-z0-9 .&-]{2,35})/i);
  const recipient = nameMatch ? nameMatch[1].trim() : '';
  const snippet = (recipient ? `${subject} (${recipient})` : subject).slice(0, 90);

  return {
    id: msgId,
    type: isDebit ? 'debit' : 'credit',
    amount: amount,
    date: dateIso,
    snippet: snippet
  };
}

function safeJsonParse(raw, fallback) {
  try { return JSON.parse(raw || '') || fallback; } catch (e) { return fallback; }
}

function scanBankAlerts() {
  const props = PropertiesService.getScriptProperties();
  const startTime = props.getProperty('startTime') || String(Math.floor(Date.now() / 1000));
  const lastScanMs = Number(props.getProperty('lastScanMs') || (Number(startTime) * 1000));
  const nowMs = Date.now();
  const processed = safeJsonParse(props.getProperty('processedMsgIds'), []);
  const processedSet = {};
  processed.forEach(id => processedSet[id] = true);

  // Limit to 10 most recent threads and skip any thread with no new messages since lastScanMs
  const threads = GmailApp.search('newer_than:1d', 0, 10);
  const existing = safeJsonParse(props.getProperty('alerts'), []);
  let newAlertsCount = 0;

  for (let i = 0; i < threads.length; i++) {
    const t = threads[i];
    if (t.getLastMessageDate().getTime() <= lastScanMs - 60000) break;
    const msgs = t.getMessages();
    msgs.forEach(msg => {
      try {
        const msgId = msg.getId();
        if (processedSet[msgId]) return;
        processedSet[msgId] = true;
        processed.push(msgId);

        const rawBody = msg.getPlainBody() || msg.getBody();
        const parsed = parseAlertMessage(
          msgId,
          msg.getFrom(),
          msg.getSubject(),
          rawBody,
          msg.getDate().toISOString(),
          startTime
        );
        if (parsed) {
          existing.unshift(parsed);
          newAlertsCount++;
        }
      } catch (e) {}
    });
  }

  props.setProperty('lastScanMs', String(nowMs));

  if (newAlertsCount > 0) {
    try {
      // Privacy-safe push: no amounts or email subjects sent to ntfy.sh
      const resp = UrlFetchApp.fetch('https://ntfy.sh/' + NTFY_TOPIC, {
        method: 'post',
        contentType: 'text/plain; charset=utf-8',
        payload: 'New bank alert. Open NairaFlow to review.',
        muteHttpExceptions: true,
        headers: {
          'Title': 'NairaFlow',
          'Priority': 'high',
          'Tags': 'bell',
          'Click': 'https://taiwochamp.github.io/naira-flow/'
        }
      });
      props.setProperty('lastNtfyStatus', 'HTTP ' + resp.getResponseCode() + ' at ' + new Date().toISOString());
    } catch (e) {
      props.setProperty('lastNtfyStatus', 'Error: ' + e.message);
    }
  }

  props.setProperty('alerts', JSON.stringify(existing.slice(0, 50)));
  props.setProperty('processedMsgIds', JSON.stringify(processed.slice(-300)));
}

function testNtfy() {
  const resp = UrlFetchApp.fetch('https://ntfy.sh/' + NTFY_TOPIC, {
    method: 'post',
    contentType: 'text/plain; charset=utf-8',
    payload: 'New bank alert. Open NairaFlow to review.',
    muteHttpExceptions: true,
    headers: {
      'Title': 'NairaFlow Connected!',
      'Priority': 'high',
      'Tags': 'white_check_mark',
      'Click': 'https://taiwochamp.github.io/naira-flow/'
    }
  });
  Logger.log('ntfy response: HTTP ' + resp.getResponseCode() + ' ' + resp.getContentText());
}

function ingestWebhookAlert(title, text, from) {
  const cleanTitle = String(title || '').trim();
  const cleanText = String(text || '').trim();
  const cleanFrom = String(from || cleanTitle || 'Gmail Notification').trim();
  const combined = `${cleanTitle}\n${cleanText}`.trim();

  if (!combined) {
    return { ok: false, added: false, reason: 'empty_payload' };
  }

  const bucket5Min = Math.floor(Date.now() / (5 * 60 * 1000));
  const dedupId = 'push_' + bucket5Min + '_' + hashAlertText(`${cleanTitle}|${cleanText.slice(0, 160)}`);
  const nowIso = new Date().toISOString();

  const alert = parseAlertMessage(dedupId, cleanFrom, cleanTitle || 'Bank Alert', combined, nowIso, 0);
  if (!alert) {
    return { ok: true, added: false, reason: 'ignored_or_unrecognized' };
  }

  const props = PropertiesService.getScriptProperties();
  const existing = safeJsonParse(props.getProperty('alerts'), []);
  const processed = safeJsonParse(props.getProperty('processedMsgIds'), []);

  if (processed.includes(dedupId) || existing.some(a => a && a.id === dedupId)) {
    return { ok: true, added: false, reason: 'duplicate', alert };
  }

  const merged = [alert, ...existing].slice(0, 50);
  const nextProcessed = [dedupId, ...processed].slice(0, 300);
  props.setProperty('alerts', JSON.stringify(merged));
  props.setProperty('processedMsgIds', JSON.stringify(nextProcessed));

  if (NTFY_TOPIC && typeof UrlFetchApp !== 'undefined') {
    try {
      UrlFetchApp.fetch(`https://ntfy.sh/${NTFY_TOPIC}`, {
        method: 'post',
        payload: 'New bank alert. Open NairaFlow to review.',
        headers: {
          'Title': 'NairaFlow Alert',
          'Priority': 'high',
          'Tags': 'bank,moneybag'
        }
      });
    } catch (err) {}
  }

  return { ok: true, added: true, alert };
}

function doGet(e) {
  if (!SYNC_KEY || !e || !e.parameter || e.parameter.key !== SYNC_KEY) {
    return ContentService.createTextOutput(JSON.stringify({ error: 'Unauthorized: Configure SYNC_KEY in script and pass ?key=...' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e.parameter.text || e.parameter.title) {
    const result = ingestWebhookAlert(e.parameter.title || '', e.parameter.text || '', e.parameter.from || '');
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const props = PropertiesService.getScriptProperties();
  const lastScanMs = Number(props.getProperty('lastScanMs') || 0);
  let scanError = '';
  if (Date.now() - lastScanMs > 60000) {
    try {
      scanBankAlerts();
    } catch (err) {
      scanError = err.message || String(err);
    }
  }
  const alerts = safeJsonParse(props.getProperty('alerts'), []);
  return ContentService.createTextOutput(JSON.stringify(scanError ? { alerts, scanError } : { alerts }))
    .setMimeType(ContentService.MimeType.JSON);
}

function hashAlertText(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function doPost(e) {
  let payload = {};
  const rawBody = e && e.postData && e.postData.contents ? String(e.postData.contents) : '';
  if (rawBody) {
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed && typeof parsed === 'object') payload = parsed;
    } catch (err) {
      payload = { text: rawBody };
    }
  }

  const key = (e && e.parameter && e.parameter.key) || payload.key || '';
  if (!SYNC_KEY || key !== SYNC_KEY) {
    return ContentService.createTextOutput(JSON.stringify({ error: 'Unauthorized: Configure SYNC_KEY in script and pass ?key=...' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const title = payload.title || (e && e.parameter && e.parameter.title) || '';
  const text = payload.text || payload.body || (e && e.parameter && e.parameter.text) || '';
  const from = payload.from || (e && e.parameter && e.parameter.from) || '';

  const result = ingestWebhookAlert(title, text, from);
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

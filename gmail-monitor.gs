// NairaFlow Gmail Bank Alert Monitor (Google Apps Script)
// 1. Paste into https://script.google.com, Save, and run `setup()` once.
// 2. Deploy -> Manage deployments -> Edit -> New version -> Deploy.

const LABEL_NAME = 'NairaFlow_Logged';
const NTFY_TOPIC = 'nairaflow-taiwo-9921';

function setup() {
  if (!GmailApp.getUserLabelByName(LABEL_NAME)) {
    GmailApp.createLabel(LABEL_NAME);
  }
  const props = PropertiesService.getScriptProperties();
  // Only track emails arriving AFTER setup() is run
  props.setProperty('startTime', String(Math.floor(Date.now() / 1000)));
  props.setProperty('alerts', '[]');

  // Avoid duplicate triggers
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('scanBankAlerts').timeBased().everyMinutes(1).create();
}

function scanBankAlerts() {
  const label = GmailApp.getUserLabelByName(LABEL_NAME) || GmailApp.createLabel(LABEL_NAME);
  const props = PropertiesService.getScriptProperties();
  const startTime = props.getProperty('startTime') || String(Math.floor(Date.now() / 1000));

  // Reliable search: last 24h, not yet logged (exact startTime & bank filtering happens in JS below)
  const query = `newer_than:1d -label:${LABEL_NAME}`;
  const threads = GmailApp.search(query, 0, 30);
  const existing = JSON.parse(props.getProperty('alerts') || '[]');

  threads.forEach(t => {
    const msg = t.getMessages().pop();
    const msgSec = Math.floor(msg.getDate().getTime() / 1000);
    if (msgSec <= Number(startTime)) {
      t.addLabel(label);
      return;
    }

    const plain = msg.getPlainBody() || msg.getBody().replace(/<[^>]+>/g, ' ');
    const body = (msg.getFrom() + ' ' + msg.getSubject() + ' ' + plain).replace(/\s+/g, ' ').slice(0, 2000);

    // Must match real bank alert structure or one of your 4 banks + Naira amount
    const isBankAlert = /(acct|account|avail\.?\s*bal|available\s*balance|tran\s*amt|credit\s*alert|debit\s*alert|transaction\s*alert|transaction\s*no|transfer\s*details|your\s+transfer\s+of|you\s+received|you\s+sent|alat|wema|opay|access\s*bank|moniepoint)/i.test(body);
    const match = body.match(/(?:NGN|₦)\s*([\d,]+(?:\.\d{1,2})?)/i);

    if (isBankAlert && match) {
      const amount = parseFloat(match[1].replace(/,/g, '')) || 0;
      if (amount > 0) {
        const isDebit = /\b(debit|debited|dr|withdrawal|withdraw|sent|transfer to|your transfer of|paid|outflow|purchase)\b/i.test(body);
        const snippet = msg.getSubject().slice(0, 80);
        existing.unshift({
          id: msg.getId(),
          type: isDebit ? 'debit' : 'credit',
          amount: amount,
          date: msg.getDate().toISOString(),
          snippet: snippet
        });

        try {
          UrlFetchApp.fetch('https://ntfy.sh/' + NTFY_TOPIC, {
            method: 'post',
            contentType: 'text/plain; charset=utf-8',
            payload: (isDebit ? 'Debit: -NGN ' : 'Credit: +NGN ') + amount.toLocaleString() + ' | ' + snippet + ' (Tap to log in NairaFlow)',
            headers: {
              'Title': isDebit ? 'NairaFlow: New Withdrawal' : 'NairaFlow: Money In!',
              'Priority': 'high',
              'Tags': isDebit ? 'money_with_wings' : 'moneybag',
              'Click': 'https://taiwochamp.github.io/naira-flow/'
            }
          });
        } catch (e) {}
      }
    }
    t.addLabel(label);
  });

  props.setProperty('alerts', JSON.stringify(existing.slice(0, 50)));
}

function testNtfy() {
  UrlFetchApp.fetch('https://ntfy.sh/' + NTFY_TOPIC, {
    method: 'post',
    contentType: 'text/plain; charset=utf-8',
    payload: 'Your 24/7 NairaFlow bank alert push notifications are live! Tap to open NairaFlow.',
    headers: {
      'Title': 'NairaFlow Connected!',
      'Priority': 'high',
      'Tags': 'white_check_mark',
      'Click': 'https://taiwochamp.github.io/naira-flow/'
    }
  });
}

function doGet() {
  scanBankAlerts();
  const props = PropertiesService.getScriptProperties();
  const alerts = JSON.parse(props.getProperty('alerts') || '[]');
  return ContentService.createTextOutput(JSON.stringify({ alerts }))
    .setMimeType(ContentService.MimeType.JSON);
}

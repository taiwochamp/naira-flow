// NairaFlow Gmail Bank Alert Monitor (Google Apps Script)
// 1. Go to https://script.google.com -> New Project
// 2. Paste this code, save, and run `setup()` once to create the label & trigger
// 3. Click Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
// 4. Copy the Web App URL and paste it into NairaFlow -> Gmail Sync!

const LABEL_NAME = 'NairaFlow_Logged';

function setup() {
  if (!GmailApp.getUserLabelByName(LABEL_NAME)) {
    GmailApp.createLabel(LABEL_NAME);
  }
  // Run every 15 minutes
  ScriptApp.newTrigger('scanBankAlerts').timeBased().everyMinutes(15).create();
}

function scanBankAlerts() {
  const label = GmailApp.getUserLabelByName(LABEL_NAME) || GmailApp.createLabel(LABEL_NAME);
  const query = '(credit OR debit OR alert OR transaction OR transfer) newer_than:2d -label:' + LABEL_NAME;
  const threads = GmailApp.search(query, 0, 20);
  const props = PropertiesService.getScriptProperties();
  const existing = JSON.parse(props.getProperty('alerts') || '[]');

  threads.forEach(t => {
    const msg = t.getMessages().pop();
    const body = (msg.getSubject() + ' ' + msg.getPlainBody()).slice(0, 1000);
    const match = body.match(/(?:NGN|₦|N)\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (match) {
      const amount = parseFloat(match[1].replace(/,/g, '')) || 0;
      if (amount > 0) {
        const isDebit = /\b(debit|dr|withdrawal|withdraw|sent|transfer to)\b/i.test(body);
        existing.unshift({
          id: msg.getId(),
          type: isDebit ? 'debit' : 'credit',
          amount: amount,
          date: msg.getDate().toISOString(),
          snippet: msg.getSubject().slice(0, 80)
        });
      }
    }
    t.addLabel(label);
  });

  props.setProperty('alerts', JSON.stringify(existing.slice(0, 50)));
}

function doGet() {
  scanBankAlerts();
  const props = PropertiesService.getScriptProperties();
  const alerts = JSON.parse(props.getProperty('alerts') || '[]');
  return ContentService.createTextOutput(JSON.stringify({ alerts }))
    .setMimeType(ContentService.MimeType.JSON);
}

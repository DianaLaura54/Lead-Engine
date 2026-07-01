/**
 * Triggers.gs
 * Installable triggers + the custom spreadsheet menu.
 *
 * Run installTriggers() once (from the editor or the menu) to wire up:
 *   - a time-driven trigger that runs processNewLeads() every 5 minutes
 *   - a Form-submit / edit hook is optional (see note below)
 */

function installTriggers() {
  removeTriggers_(); // avoid duplicates on re-run

  ScriptApp.newTrigger('processNewLeads')
    .timeBased()
    .everyMinutes(5)
    .create();

  SpreadsheetApp.getActiveSpreadsheet().toast('Triggers installed: processNewLeads every 5 min.');
}

function removeTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'processNewLeads') ScriptApp.deleteTrigger(t);
  });
}

/**
 * Runs automatically when the spreadsheet opens. Adds a "Lead Engine" menu so
 * a non-technical operator can run things manually without the script editor.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Lead Engine')
    .addItem('Process new leads now', 'processNewLeads')
    .addSeparator()
    .addItem('Install / refresh triggers', 'installTriggers')
    .addItem('Send test Slack message', 'sendTestSlack_')
    .addItem('Seed sample lead', 'seedSampleLead_')
    .addToUi();
}

/* ----------------------- convenience actions --------------------- */

function sendTestSlack_() {
  SlackService.notifyNewLead(
    { name: 'Test Lead', company: 'Acme Co', email: 'test@example.com', phone: '555-0100', dealValue: 7500, source: 'Manual test' },
    'TEST123',
    true,
    { whenLabel: 'tomorrow at 10:00 AM' }
  );
  SpreadsheetApp.getActiveSpreadsheet().toast('Test Slack message sent.');
}

function seedSampleLead_() {
  const sheet = getLeadSheet_();
  const table = readTable_(sheet);
  const row = {
    'Timestamp': new Date(),
    'Name': 'Jordan Rivera',
    'Email': 'jordan.rivera@example.com',
    'Company': 'Northwind Labs',
    'Phone': '555-0142',
    'Deal Value': 8200,
    'Source': 'Website form',
    'Status': 'New',
  };
  const ordered = table.headers.map(function (h) { return row[h] !== undefined ? row[h] : ''; });
  sheet.appendRow(ordered);
  SpreadsheetApp.getActiveSpreadsheet().toast('Sample lead added. Run "Process new leads now".');
}

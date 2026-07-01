/**
 * Config.gs
 * Central configuration. Secrets live in Script Properties, NOT in code.
 *
 * Set them once from the Apps Script editor:
 *   File > Project properties > Script properties
 * or run setupScriptProperties() below after pasting your own values.
 */

const CONFIG = {
  // --- Sheet ---
  SHEET_NAME: 'Leads',
  // Row 1 is the header. Columns are addressed by header name (see COLS).
  HEADER_ROW: 1,

  // --- Business rules ---
  // A lead at/above this deal value triggers a priority Slack alert + immediate follow-up.
  HIGH_VALUE_THRESHOLD: 5000,
  // How many calendar days out to schedule the follow-up.
  FOLLOWUP_DAYS_OUT: 2,
  FOLLOWUP_DURATION_MIN: 30,

  // --- Google services ---
  // Drive folder where a JSON record of every synced lead is archived.
  ARCHIVE_FOLDER_NAME: 'Lead Engine — Archive',
  // From-name on the welcome email.
  SENDER_NAME: 'The Acme Team',

  // --- CRM (HubSpot used as the reference implementation) ---
  // Swappable: see CrmService.gs. Any REST CRM works with minor edits.
  CRM_BASE_URL: 'https://api.hubapi.com',

  // --- Property keys (do not change unless you also update Script Properties) ---
  PROP_CRM_TOKEN: 'CRM_TOKEN',          // HubSpot private-app token
  PROP_SLACK_WEBHOOK: 'SLACK_WEBHOOK',  // Incoming webhook URL
  PROP_SLACK_BOT_TOKEN: 'SLACK_BOT_TOKEN', // (optional) for Web API calls
  PROP_SLACK_CHANNEL: 'SLACK_CHANNEL',  // (optional) e.g. "#sales-leads"
};

// Header-name -> zero-based column index is resolved at runtime, but we keep
// the canonical header list here so the sheet can be auto-provisioned.
const COLS = [
  'Timestamp',
  'Name',
  'Email',
  'Company',
  'Phone',
  'Deal Value',
  'Source',
  'Status',     // New | Synced | Error
  'CRM ID',
  'Synced At',
  'Notes',
];

/**
 * One-time helper. Paste your real values, run once, then DELETE the values
 * so they aren't committed anywhere. They persist in Script Properties.
 */
function setupScriptProperties() {
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    [CONFIG.PROP_CRM_TOKEN]: 'pat-na1-xxxxxxxx-your-hubspot-token',
    [CONFIG.PROP_SLACK_WEBHOOK]: 'https://hooks.slack.com/services/T000/B000/XXXX',
    // Optional — only needed if you use the Web API path in SlackService.gs
    [CONFIG.PROP_SLACK_BOT_TOKEN]: 'xoxb-...',
    [CONFIG.PROP_SLACK_CHANNEL]: '#sales-leads',
  });
  Logger.log('Script properties set. Now clear the literal values from this function.');
}

function getProp_(key) {
  const v = PropertiesService.getScriptProperties().getProperty(key);
  if (!v) throw new Error('Missing Script Property: ' + key + ' (run setupScriptProperties)');
  return v;
}

function getPropOptional_(key) {
  return PropertiesService.getScriptProperties().getProperty(key) || '';
}

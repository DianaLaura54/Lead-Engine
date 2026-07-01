/**
 * Leads.gs
 * Core orchestration: read the sheet, process each new lead through the
 * full pipeline (CRM -> Slack -> Gmail -> Calendar -> Drive), write results back.
 *
 * Designed to be idempotent: a lead is only processed when Status is empty or
 * "New", and the row is flipped to "Synced" (with a CRM ID) on success, so
 * re-running never double-creates contacts or re-sends emails.
 */

/** Entry point — wired to the time-driven trigger and the custom menu. */
function processNewLeads() {
  const sheet = getLeadSheet_();
  const table = readTable_(sheet);
  if (table.rows.length === 0) {
    Logger.log('No data rows.');
    return;
  }

  let processed = 0;
  let errors = 0;

  table.rows.forEach((row, i) => {
    const sheetRow = CONFIG.HEADER_ROW + 1 + i; // actual 1-based sheet row
    const status = String(row['Status'] || '').trim().toLowerCase();
    if (status && status !== 'new') return; // skip Synced/Error/anything custom

    try {
      const lead = normalizeLead_(row);
      validateLead_(lead); // throws on bad data

      // 1) CRM — create or update the contact, get back an ID.
      const crmId = CrmService.upsertContact(lead);

      // 2) Google services — welcome email + auto follow-up + archive.
      const followUp = scheduleFollowUp_(lead);
      GmailService.sendWelcome(lead, followUp);
      ArchiveService.write(lead, crmId);

      // 3) Slack — standard ping for every lead, loud ping for high-value.
      const isHighValue = lead.dealValue >= CONFIG.HIGH_VALUE_THRESHOLD;
      SlackService.notifyNewLead(lead, crmId, isHighValue, followUp);

      // 4) Write results back to the sheet.
      writeBack_(table, sheetRow, {
        'Status': 'Synced',
        'CRM ID': crmId,
        'Synced At': new Date(),
      });
      processed++;
    } catch (err) {
      errors++;
      writeBack_(table, sheetRow, {
        'Status': 'Error',
        'Notes': String(err && err.message ? err.message : err).slice(0, 480),
      });
      SlackService.notifyError_(row['Email'] || '(no email)', err);
      console.error('Lead row ' + sheetRow + ' failed: ' + err);
    }
  });

  Logger.log('Done. processed=%s errors=%s', processed, errors);
}

/** Turn a raw sheet row object into a clean, typed lead object. */
function normalizeLead_(row) {
  const num = parseFloat(String(row['Deal Value'] || '0').replace(/[^0-9.\-]/g, ''));
  return {
    name: String(row['Name'] || '').trim(),
    email: String(row['Email'] || '').trim().toLowerCase(),
    company: String(row['Company'] || '').trim(),
    phone: String(row['Phone'] || '').trim(),
    dealValue: isNaN(num) ? 0 : num,
    source: String(row['Source'] || 'Sheet').trim(),
  };
}

function validateLead_(lead) {
  if (!lead.name) throw new Error('Missing name');
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(lead.email);
  if (!emailOk) throw new Error('Invalid or missing email: ' + lead.email);
}

/** Create the follow-up calendar event and return its details for reuse. */
function scheduleFollowUp_(lead) {
  return CalendarService.createFollowUp(lead);
}

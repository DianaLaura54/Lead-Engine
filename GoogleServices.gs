/**
 * GoogleServices.gs
 * Native Google service integrations: Gmail (welcome email), Calendar
 * (auto follow-up), and Drive (JSON archive of every synced lead).
 */

/* ----------------------------- Gmail ----------------------------- */
const GmailService = (function () {
  function sendWelcome(lead, followUp) {
    const subject = 'Thanks for reaching out, ' + lead.name.split(/\s+/)[0] + '!';
    const html =
      '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#222;line-height:1.5">' +
      '<p>Hi ' + escapeHtml_(lead.name.split(/\s+/)[0]) + ',</p>' +
      '<p>Thanks for getting in touch' + (lead.company ? ' — great to hear from someone at ' + escapeHtml_(lead.company) : '') + '. ' +
      'We\u2019ve received your details and a member of our team will reach out around <strong>' +
      escapeHtml_(followUp.whenLabel) + '</strong>.</p>' +
      '<p>If anything changes in the meantime, just reply to this email.</p>' +
      '<p>Talk soon,<br>' + escapeHtml_(CONFIG.SENDER_NAME) + '</p>' +
      '</div>';

    // MailApp is simplest; GmailApp.sendEmail also works and threads better.
    GmailApp.sendEmail(lead.email, subject, plainText_(lead, followUp), {
      htmlBody: html,
      name: CONFIG.SENDER_NAME,
    });
  }

  function plainText_(lead, followUp) {
    return 'Hi ' + lead.name.split(/\s+/)[0] + ',\n\n' +
      'Thanks for getting in touch. A member of our team will reach out around ' +
      followUp.whenLabel + '.\n\nTalk soon,\n' + CONFIG.SENDER_NAME;
  }

  function escapeHtml_(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  return { sendWelcome: sendWelcome };
})();

/* --------------------------- Calendar ---------------------------- */
const CalendarService = (function () {
  function createFollowUp(lead) {
    const start = new Date();
    start.setDate(start.getDate() + CONFIG.FOLLOWUP_DAYS_OUT);
    start.setHours(10, 0, 0, 0); // 10:00 AM local
    const end = new Date(start.getTime() + CONFIG.FOLLOWUP_DURATION_MIN * 60000);

    const title = 'Follow up: ' + lead.name + (lead.company ? ' (' + lead.company + ')' : '');
    const description =
      'Auto-created by Lead Engine.\n' +
      'Email: ' + lead.email + '\n' +
      'Phone: ' + (lead.phone || '—') + '\n' +
      'Est. value: $' + lead.dealValue + '\n' +
      'Source: ' + lead.source;

    const event = CalendarApp.getDefaultCalendar().createEvent(title, start, end, {
      description: description,
      guests: lead.email,
      sendInvites: false, // set true to invite the lead directly
    });
    event.addPopupReminder(60);

    return {
      eventId: event.getId(),
      when: start,
      whenLabel: Utilities.formatDate(start, Session.getScriptTimeZone(), 'EEE, MMM d \'at\' h:mm a'),
    };
  }

  return { createFollowUp: createFollowUp };
})();

/* ----------------------------- Drive ----------------------------- */
const ArchiveService = (function () {
  function folder_() {
    const it = DriveApp.getFoldersByName(CONFIG.ARCHIVE_FOLDER_NAME);
    return it.hasNext() ? it.next() : DriveApp.createFolder(CONFIG.ARCHIVE_FOLDER_NAME);
  }

  function write(lead, crmId) {
    const record = Object.assign({}, lead, {
      crmId: crmId,
      archivedAt: new Date().toISOString(),
    });
    const name = 'lead_' + lead.email.replace(/[^a-z0-9]+/gi, '_') + '_' + Date.now() + '.json';
    folder_().createFile(name, JSON.stringify(record, null, 2), 'application/json');
  }

  return { write: write };
})();

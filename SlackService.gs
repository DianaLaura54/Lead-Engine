/**
 * SlackService.gs
 * Slack notifications. Two paths supported:
 *   1) Incoming Webhook (simplest, always used here) -> SLACK_WEBHOOK
 *   2) Web API chat.postMessage (optional, richer) -> SLACK_BOT_TOKEN + SLACK_CHANNEL
 *
 * Messages use Block Kit so high-value leads stand out visually.
 */

const SlackService = (function () {
  function postWebhook_(blocksPayload) {
    const url = getProp_(CONFIG.PROP_SLACK_WEBHOOK);
    const res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(blocksPayload),
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) {
      throw new Error('Slack webhook failed: ' + res.getContentText().slice(0, 200));
    }
  }

  // Optional richer path using the Web API. Falls back to webhook if no token.
  function postWebApi_(blocks, text) {
    const token = getPropOptional_(CONFIG.PROP_SLACK_BOT_TOKEN);
    const channel = getPropOptional_(CONFIG.PROP_SLACK_CHANNEL);
    if (!token || !channel) return false;
    const res = UrlFetchApp.fetch('https://slack.com/api/chat.postMessage', {
      method: 'post',
      contentType: 'application/json; charset=utf-8',
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({ channel: channel, text: text, blocks: blocks }),
      muteHttpExceptions: true,
    });
    const body = JSON.parse(res.getContentText());
    if (!body.ok) throw new Error('Slack API error: ' + body.error);
    return true;
  }

  function send_(blocks, fallbackText) {
    // Prefer the Web API if configured, otherwise the webhook.
    if (!postWebApi_(blocks, fallbackText)) {
      postWebhook_({ text: fallbackText, blocks: blocks });
    }
  }

  function notifyNewLead(lead, crmId, isHighValue, followUp) {
    const tag = isHighValue ? ':fire: *HIGH-VALUE LEAD*' : ':inbox_tray: New lead';
    const value = lead.dealValue ? '$' + lead.dealValue.toLocaleString() : '—';
    const fallback = tag.replace(/[:*_]/g, '') + ': ' + lead.name + ' (' + value + ')';

    const blocks = [
      { type: 'section', text: { type: 'mrkdwn', text: tag + '\n*' + lead.name + '*' + (lead.company ? ' — ' + lead.company : '') } },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: '*Email:*\n' + lead.email },
          { type: 'mrkdwn', text: '*Phone:*\n' + (lead.phone || '—') },
          { type: 'mrkdwn', text: '*Est. value:*\n' + value },
          { type: 'mrkdwn', text: '*Source:*\n' + lead.source },
          { type: 'mrkdwn', text: '*Follow-up:*\n' + followUp.whenLabel },
          { type: 'mrkdwn', text: '*CRM:*\n<' + CONFIG.CRM_BASE_URL.replace('api.hubapi.com', 'app.hubspot.com') + '|view contact ' + crmId + '>' },
        ],
      },
      { type: 'context', elements: [{ type: 'mrkdwn', text: 'Logged by Lead Engine · ' + new Date().toLocaleString() }] },
    ];
    send_(blocks, fallback);
  }

  function notifyError_(email, err) {
    const blocks = [
      { type: 'section', text: { type: 'mrkdwn', text: ':warning: *Lead sync failed*\n`' + email + '`\n>' + String(err && err.message ? err.message : err).slice(0, 300) } },
    ];
    try {
      send_(blocks, 'Lead sync failed: ' + email);
    } catch (e) {
      console.error('Could not post Slack error: ' + e);
    }
  }

  return { notifyNewLead: notifyNewLead, notifyError_: notifyError_ };
})();

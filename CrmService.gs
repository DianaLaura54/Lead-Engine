/**
 * CrmService.gs
 * CRM integration. Reference implementation targets HubSpot's REST API, but
 * the public surface is just upsertContact(lead) -> crmId, so swapping in
 * Salesforce, Pipedrive, Zoho, etc. only touches this file.
 *
 * HubSpot endpoints used:
 *   - Search:  POST /crm/v3/objects/contacts/search   (find by email)
 *   - Create:  POST /crm/v3/objects/contacts
 *   - Update:  PATCH /crm/v3/objects/contacts/{id}
 */

const CrmService = (function () {
  function authHeaders_() {
    return {
      Authorization: 'Bearer ' + getProp_(CONFIG.PROP_CRM_TOKEN),
      'Content-Type': 'application/json',
    };
  }

  function call_(method, path, payload) {
    const res = UrlFetchApp.fetch(CONFIG.CRM_BASE_URL + path, {
      method: method,
      headers: authHeaders_(),
      payload: payload ? JSON.stringify(payload) : undefined,
      muteHttpExceptions: true,
    });
    const code = res.getResponseCode();
    const body = res.getContentText();
    if (code < 200 || code >= 300) {
      throw new Error('CRM ' + method + ' ' + path + ' failed (' + code + '): ' + body.slice(0, 300));
    }
    return body ? JSON.parse(body) : {};
  }

  function findByEmail_(email) {
    const result = call_('post', '/crm/v3/objects/contacts/search', {
      filterGroups: [
        { filters: [{ propertyName: 'email', operator: 'EQ', value: email }] },
      ],
      properties: ['email'],
      limit: 1,
    });
    return result.results && result.results.length ? result.results[0].id : null;
  }

  function toProperties_(lead) {
    const parts = lead.name.split(/\s+/);
    return {
      email: lead.email,
      firstname: parts[0] || '',
      lastname: parts.slice(1).join(' ') || '',
      company: lead.company,
      phone: lead.phone,
      // Custom-ish props HubSpot exposes by default:
      lifecyclestage: 'lead',
      hs_lead_status: 'NEW',
      // Free-form note about value/source goes on the contact:
      message: 'Source: ' + lead.source + ' | Est. value: $' + lead.dealValue,
    };
  }

  /** Create the contact if new, update it if it already exists. Returns CRM ID. */
  function upsertContact(lead) {
    const existingId = findByEmail_(lead.email);
    const props = toProperties_(lead);
    if (existingId) {
      call_('patch', '/crm/v3/objects/contacts/' + existingId, { properties: props });
      return existingId;
    }
    const created = call_('post', '/crm/v3/objects/contacts', { properties: props });
    return created.id;
  }

  return { upsertContact: upsertContact };
})();

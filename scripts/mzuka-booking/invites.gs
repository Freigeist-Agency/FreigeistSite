// Personalised booking invite helpers for Joel's Google Apps Script (Code.gs).
// Sheet tab "Invites" columns:
// code, name, company, email, phone, size, role, campaign, created, expires, used_at

const INVITE_SHEET = 'Invites';
const INVITE_CODE_RE = /^[A-Za-z0-9_-]{16,32}$/;
const INVITE_TTL_DAYS = 14;
const INVITE_BASE_URL = 'https://www.freigeist.agency/Mzuka/';
const INVITE_COLUMNS = [
  'code', 'name', 'company', 'email', 'phone',
  'size', 'role', 'campaign', 'created', 'expires', 'used_at',
];

function inviteSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(INVITE_SHEET);
  if (!sheet) throw new Error('Missing sheet "' + INVITE_SHEET + '"');
  return sheet;
}

function inviteColMap_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const map = {};
  INVITE_COLUMNS.forEach((col, fallbackIdx) => {
    const idx = headers.indexOf(col);
    map[col] = idx >= 0 ? idx : fallbackIdx;
  });
  return map;
}

function maskEmail_(email) {
  const s = String(email || '').trim();
  const at = s.indexOf('@');
  if (at < 1) return '';
  return s[0] + '•••••' + s.slice(at);
}

function maskPhone_(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return '';
  const last3 = digits.slice(-3);
  if (/^(254|0)[17]/.test(digits)) {
    const prefix = digits.startsWith('254') ? digits[3] : digits[1];
    return '+254 ' + prefix + '•• ••• ' + last3;
  }
  return '+••• ••• ••• ' + last3;
}

function newInviteCode_() {
  const hex = Utilities.getUuid().replace(/-/g, '');
  const bytes = [];
  for (let i = 0; i < 24; i += 2) {
    const b = parseInt(hex.slice(i, i + 2), 16);
    bytes.push(b > 127 ? b - 256 : b);
  }
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function findInviteRow_(sheet, col, code) {
  if (!INVITE_CODE_RE.test(String(code || ''))) return null;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const width = Math.max(sheet.getLastColumn(), INVITE_COLUMNS.length);
  const rows = sheet.getRange(2, 1, lastRow - 1, width).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][col.code] || '').trim() === code) {
      return { rowNum: i + 2, values: rows[i] };
    }
  }
  return null;
}

function isInviteExpired_(expiresVal) {
  if (!expiresVal) return true;
  const exp = expiresVal instanceof Date ? expiresVal : new Date(expiresVal);
  if (Number.isNaN(exp.getTime())) return true;
  return exp.getTime() <= Date.now();
}

// Called from doGet when ?invite=<code> is present. Returns masked data only while unexpired.
function inviteLookup_(code) {
  const clean = String(code || '').trim();
  if (!INVITE_CODE_RE.test(clean)) return { ok: false };

  const sheet = inviteSheet_();
  const col = inviteColMap_(sheet);
  const found = findInviteRow_(sheet, col, clean);
  if (!found) return { ok: false };

  const row = found.values;
  if (isInviteExpired_(row[col.expires])) return { ok: false };

  const fullName = String(row[col.name] || '').trim();
  const firstName = (fullName.split(/\s+/)[0] || '').slice(0, 80);
  return {
    ok: true,
    invite: {
      first_name: firstName,
      company: String(row[col.company] || '').trim().slice(0, 80),
      size: String(row[col.size] || '').trim(),
      role: String(row[col.role] || '').trim(),
      email_masked: maskEmail_(row[col.email]).slice(0, 80),
      phone_masked: maskPhone_(row[col.phone]).slice(0, 80),
    },
  };
}

// Sheet menu action: creates a 16-char base64url code, 14-day expiry, and shows the invite link.
function makeInvite() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSheet();
  if (sheet.getName() !== INVITE_SHEET) {
    ui.alert('Open the "' + INVITE_SHEET + '" tab and select a lead row first.');
    return;
  }

  const rowNum = sheet.getActiveRange().getRow();
  if (rowNum < 2) {
    ui.alert('Select a data row (row 2 or below).');
    return;
  }

  const col = inviteColMap_(sheet);
  const code = newInviteCode_();
  const now = new Date();
  const expires = new Date(now.getTime() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

  sheet.getRange(rowNum, col.code + 1).setValue(code);
  if (!sheet.getRange(rowNum, col.created + 1).getValue()) {
    sheet.getRange(rowNum, col.created + 1).setValue(now);
  }
  sheet.getRange(rowNum, col.expires + 1).setValue(expires);

  const link = INVITE_BASE_URL + '?b=' + encodeURIComponent(code) + '#book';
  ui.alert('Invite link (valid 14 days)', link, ui.ButtonSet.OK);
}

// Called from doPost inside the booking lock before validating email/phone.
// When body.invite is valid and unexpired, fills blank email/phone from the sheet and stamps used_at.
function resolveInviteForBooking_(body) {
  if (!body || !body.invite) return { ok: false };
  const clean = String(body.invite).trim();
  if (!INVITE_CODE_RE.test(clean)) return { ok: false };

  const sheet = inviteSheet_();
  const col = inviteColMap_(sheet);
  const found = findInviteRow_(sheet, col, clean);
  if (!found) return { ok: false };

  const row = found.values;
  if (isInviteExpired_(row[col.expires])) return { ok: false };

  if (!String(body.email || '').trim()) {
    body.email = String(row[col.email] || '').trim();
  }
  if (!String(body.phone || '').trim()) {
    body.phone = String(row[col.phone] || '').trim();
  }
  sheet.getRange(found.rowNum, col.used_at + 1).setValue(new Date());

  return {
    ok: true,
    campaign: String(row[col.campaign] || '').trim(),
  };
}

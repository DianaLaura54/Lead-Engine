/**
 * SheetService.gs
 * Thin helpers over SpreadsheetApp so the rest of the code works with
 * header names instead of fragile column letters/indexes.
 */

function getLeadSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_NAME);
    sheet.getRange(CONFIG.HEADER_ROW, 1, 1, COLS.length).setValues([COLS]);
    sheet.setFrozenRows(CONFIG.HEADER_ROW);
    sheet.getRange(CONFIG.HEADER_ROW, 1, 1, COLS.length).setFontWeight('bold');
  }
  return sheet;
}

/**
 * Read the whole table into an array of objects keyed by header name,
 * plus a map from header -> column index for fast write-back.
 */
function readTable_(sheet) {
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const headers = sheet
    .getRange(CONFIG.HEADER_ROW, 1, 1, lastCol)
    .getValues()[0]
    .map(String);

  const colIndex = {};
  headers.forEach((h, i) => (colIndex[h] = i));

  const numRows = lastRow - CONFIG.HEADER_ROW;
  const rows = [];
  if (numRows > 0) {
    const values = sheet
      .getRange(CONFIG.HEADER_ROW + 1, 1, numRows, lastCol)
      .getValues();
    values.forEach((r) => {
      const obj = {};
      headers.forEach((h, i) => (obj[h] = r[i]));
      rows.push(obj);
    });
  }
  return { sheet, headers, colIndex, rows };
}

/** Write a partial {headerName: value} update to a single row. */
function writeBack_(table, sheetRow, updates) {
  Object.keys(updates).forEach((header) => {
    const idx = table.colIndex[header];
    if (idx === undefined) return; // header not present, skip silently
    table.sheet.getRange(sheetRow, idx + 1).setValue(updates[header]);
  });
}

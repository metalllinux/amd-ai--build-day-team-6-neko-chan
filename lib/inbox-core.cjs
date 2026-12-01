const path = require("node:path");

const SUPPORTED_EXTENSIONS = new Set([".txt", ".csv", ".json", ".md", ".eml"]);

function isSupportedInboxFile(filename) {
  if (!filename || filename.startsWith(".")) return false;
  return SUPPORTED_EXTENSIONS.has(path.extname(filename).toLowerCase());
}

function dealIdFromFile(filename, content = "") {
  const match = `${filename}\n${content}`.match(/D-\d{3}/i);
  return match ? match[0].toUpperCase() : null;
}

function activityTypeFromFile(filename) {
  const name = filename.toLowerCase();
  if (name.endsWith(".eml") || /mail|メール/.test(name)) return "email";
  if (/chat|slack|チャット/.test(name)) return "ビジネスチャット";
  if (/meeting|online|オンライン/.test(name)) return "オンライン商談";
  if (/phone|call|電話/.test(name)) return "電話";
  return "音声レポート";
}

module.exports = {
  activityTypeFromFile,
  dealIdFromFile,
  isSupportedInboxFile,
};

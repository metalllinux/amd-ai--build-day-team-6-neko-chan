import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import databasePackage from "./local-database.cjs";
import inboxCore from "./inbox-core.cjs";
import { getDeals } from "./store.js";
import { processActivity } from "./activity-service.js";

const { LocalDatabase } = databasePackage;
const { activityTypeFromFile, dealIdFromFile, isSupportedInboxFile } = inboxCore;
const database = new LocalDatabase(
  process.env.NEKO_DATABASE_PATH || path.join(process.cwd(), "data", "neko-chan.sqlite"),
);
const inboxDirectory = process.env.NEKO_INBOX_DIR || path.join(process.cwd(), "data", "inbox");
const activeImports = new Set();
let activeScan = null;

function publicImport(record) {
  if (!record) return null;
  const { file_path, ...visible } = record;
  return visible;
}

export function getInboxStatus() {
  fs.mkdirSync(inboxDirectory, { recursive: true });
  return {
    folder: inboxDirectory,
    supported_extensions: [".txt", ".csv", ".json", ".md", ".eml"],
    imports: database.listInboxImports().map(publicImport),
  };
}

export async function importInboxFile(filename, { extract, retryFailed = false } = {}) {
  if (path.basename(filename) !== filename || !isSupportedInboxFile(filename)) {
    throw new Error("取り込めるファイルではありません");
  }

  const filePath = path.join(inboxDirectory, filename);
  const buffer = await fs.promises.readFile(filePath);
  const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");
  const previous = database.getInboxImport(filePath);
  const duplicate = database.getInboxImportByHash(fileHash);

  if (activeImports.has(filePath)) {
    return { skipped: true, record: publicImport(previous) };
  }
  if (duplicate && (["completed", "review"].includes(duplicate.status) || (duplicate.status === "failed" && !retryFailed))) {
    return { skipped: true, record: publicImport(duplicate) };
  }

  const file = {
    file_path: filePath,
    file_name: filename,
    file_hash: fileHash,
    file_size: buffer.length,
  };
  database.beginInboxImport(file);
  activeImports.add(filePath);

  let stageNumber = null;
  try {
    const content = buffer.toString("utf8");
    const dealId = dealIdFromFile(filename, content);
    if (!dealId) throw new Error("ファイル名または本文に商談ID（例: D-001）が必要です");
    if (!getDeals().some(deal => deal.deal_id === dealId)) {
      throw new Error(`商談 ${dealId} が見つかりません`);
    }

    const response = await processActivity({
      deal_id: dealId,
      activity_type: activityTypeFromFile(filename),
      content,
    }, extract);
    stageNumber = response.extraction?.suggested_stage_num || null;
    const result = {
      status: response.updated_deal?.needs_review ? "review" : "completed",
      deal_id: response.updated_deal?.deal_id || dealId,
      suggested_stage: stageNumber,
      stage_label: response.extraction?.suggested_stage || null,
      evidence_quote: response.extraction?.evidence_quote || null,
    };
    database.finishInboxImport(filePath, result);
  } catch (error) {
    database.finishInboxImport(filePath, {
      status: "failed",
      deal_id: dealIdFromFile(filename, buffer.toString("utf8")),
      suggested_stage: stageNumber,
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    activeImports.delete(filePath);
  }

  return { skipped: false, record: publicImport(database.getInboxImport(filePath)) };
}

export async function scanInbox(options = {}) {
  if (activeScan) return activeScan;

  activeScan = (async () => {
    fs.mkdirSync(inboxDirectory, { recursive: true });
    const files = (await fs.promises.readdir(inboxDirectory))
      .filter(isSupportedInboxFile)
      .sort();
    const results = [];
    for (const filename of files) {
      results.push(await importInboxFile(filename, options));
    }
    return {
      processed: results.filter(result => !result.skipped).length,
      skipped: results.filter(result => result.skipped).length,
      imports: getInboxStatus().imports,
    };
  })();

  try {
    return await activeScan;
  } finally {
    activeScan = null;
  }
}

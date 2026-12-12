import { medicationNextAt } from './public/medication-schedule.js';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { planMethods } from './public/feeding-options.js';
import { abnormalCategories } from './public/abnormal-options.js';
import { temperatureLevel } from './public/temperature-reference.js';
import { observationPrompts, observationResponseLabels } from './public/development-prompts.js';
import { growthMilestones } from './public/growth-milestones-data.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 18744);
const dataDir = process.env.DATA_DIR || join(__dirname, 'data');
const publicDir = join(__dirname, 'public');
const vaccinationSchedule = JSON.parse(readFileSync(join(__dirname, 'docs', 'vaccination-schedule.json'), 'utf8'));
mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(join(dataDir, 'babycare.sqlite'));
const hadCommonMedicines=Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='common_medicines'").get());
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    interval_hours REAL NOT NULL DEFAULT 3,
    amount_ml INTEGER NOT NULL DEFAULT 120,
    feeding_type TEXT NOT NULL DEFAULT 'formula',
    formula_brand TEXT NOT NULL DEFAULT '',
    formula_stage INTEGER NOT NULL DEFAULT 1
  );
  INSERT OR IGNORE INTO settings (id, interval_hours) VALUES (1, 3);
  CREATE TABLE IF NOT EXISTS feedings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fed_at TEXT NOT NULL,
    amount_ml INTEGER CHECK (amount_ml > 0 AND amount_ml <= 2000),
    feeding_method TEXT NOT NULL DEFAULT 'unknown',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((feeding_method = 'direct' AND amount_ml IS NULL) OR (feeding_method IN ('formula','breast_bottle','unknown') AND amount_ml IS NOT NULL))
  );
  CREATE INDEX IF NOT EXISTS idx_feedings_fed_at ON feedings (fed_at DESC);
  CREATE TABLE IF NOT EXISTS baby_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL DEFAULT '',
    birthday TEXT,
    sex TEXT NOT NULL DEFAULT ''
  );
  INSERT OR IGNORE INTO baby_profile (id, name) VALUES (1, '');
  CREATE TABLE IF NOT EXISTS weights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    measured_on TEXT NOT NULL UNIQUE,
    weight_grams INTEGER NOT NULL CHECK (weight_grams BETWEEN 100 AND 100000),
    recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS lengths (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    measured_on TEXT NOT NULL UNIQUE,
    length_mm INTEGER NOT NULL CHECK (length_mm BETWEEN 100 AND 2500),
    recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS stools (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    occurred_at TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '未记录',
    photo BLOB NOT NULL,
    photo_type TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_stools_time ON stools (occurred_at DESC);
  CREATE TABLE IF NOT EXISTS diapers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    occurred_at TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    diaper_type TEXT NOT NULL DEFAULT 'wet'
  );
  CREATE INDEX IF NOT EXISTS idx_diapers_time ON diapers (occurred_at DESC);
  CREATE TABLE IF NOT EXISTS abnormalities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    occurred_at TEXT NOT NULL,
    observations TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    photo BLOB,
    photo_type TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_abnormalities_time ON abnormalities (occurred_at DESC);
  CREATE TABLE IF NOT EXISTS common_medicines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    unit TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS medication_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    medicine_id INTEGER NOT NULL,
    dose TEXT NOT NULL,
    unit TEXT NOT NULL,
    mode TEXT NOT NULL CHECK(mode IN ('daily','interval')),
    daily_time TEXT,
    timezone_offset INTEGER NOT NULL DEFAULT -480,
    interval_hours REAL,
    start_at TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS medications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    occurred_at TEXT NOT NULL,
    medicines TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    photo BLOB,
    photo_type TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_medications_time ON medications (occurred_at DESC);
  CREATE TABLE IF NOT EXISTS development_assessments (
    birthday TEXT NOT NULL,
    age_months INTEGER NOT NULL CHECK (age_months IN (3, 6, 8, 12, 18, 24, 30, 36)),
    responses TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (birthday, age_months)
  );
  CREATE TABLE IF NOT EXISTS development_observations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    birthday TEXT NOT NULL,
    observed_on TEXT NOT NULL,
    prompt_id TEXT NOT NULL,
    prompt_text TEXT NOT NULL,
    context TEXT NOT NULL,
    response TEXT NOT NULL CHECK (response IN ('observed','not_yet','unsure')),
    note TEXT NOT NULL DEFAULT '',
    UNIQUE (birthday, observed_on)
  );
  CREATE TABLE IF NOT EXISTS growth_milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    birthday TEXT NOT NULL,
    milestone_id TEXT NOT NULL,
    occurred_on TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (birthday, milestone_id)
  );
  CREATE INDEX IF NOT EXISTS idx_growth_milestones_date ON growth_milestones (birthday, occurred_on DESC);
`);
// Seed names only on first creation; units depend on the family's actual formulation.
if(!hadCommonMedicines)db.prepare("INSERT INTO common_medicines (name) VALUES ('维生素AD'),('维生素D3')").run();
try { db.exec('ALTER TABLE settings ADD COLUMN amount_ml INTEGER NOT NULL DEFAULT 120'); } catch (error) {
  if (!String(error.message).includes('duplicate column name')) throw error;
}
try { db.exec("ALTER TABLE settings ADD COLUMN feeding_type TEXT NOT NULL DEFAULT 'formula'"); } catch (error) {
  if (!String(error.message).includes('duplicate column name')) throw error;
}
try { db.exec("ALTER TABLE settings ADD COLUMN formula_brand TEXT NOT NULL DEFAULT ''"); } catch (error) {
  if (!String(error.message).includes('duplicate column name')) throw error;
}
try { db.exec('ALTER TABLE settings ADD COLUMN formula_stage INTEGER NOT NULL DEFAULT 1'); } catch (error) {
  if (!String(error.message).includes('duplicate column name')) throw error;
}
try {
  db.exec('ALTER TABLE weights ADD COLUMN recorded_at TEXT');
  db.exec("UPDATE weights SET recorded_at = measured_on || 'T12:00:00.000Z' WHERE recorded_at IS NULL");
} catch (error) {
  if (!String(error.message).includes('duplicate column name')) throw error;
}
try { db.exec('ALTER TABLE abnormalities ADD COLUMN photo BLOB'); } catch (error) { if (!String(error.message).includes('duplicate column name')) throw error; }
try { db.exec('ALTER TABLE abnormalities ADD COLUMN photo_type TEXT'); } catch (error) { if (!String(error.message).includes('duplicate column name')) throw error; }
try { db.exec("ALTER TABLE stools ADD COLUMN color TEXT NOT NULL DEFAULT '未记录'"); } catch (error) { if (!String(error.message).includes('duplicate column name')) throw error; }

// Rebuild only the old feedings schema, preserving records, IDs, timestamps and sequence.
if (db.prepare('PRAGMA table_info(feedings)').all().find(column=>column.name==='amount_ml').notnull) {
  const sequence=Number(db.prepare("SELECT seq FROM sqlite_sequence WHERE name='feedings'").get()?.seq||0);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`ALTER TABLE feedings RENAME TO feedings_legacy;
      CREATE TABLE feedings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fed_at TEXT NOT NULL,
        amount_ml INTEGER CHECK (amount_ml > 0 AND amount_ml <= 2000),
        feeding_method TEXT NOT NULL DEFAULT 'unknown',
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CHECK ((feeding_method = 'direct' AND amount_ml IS NULL) OR (feeding_method IN ('formula','breast_bottle','unknown') AND amount_ml IS NOT NULL))
      );
      INSERT INTO feedings (id,fed_at,amount_ml,feeding_method,note,created_at)
        SELECT id,fed_at,amount_ml,'unknown',note,created_at FROM feedings_legacy;
      DROP TABLE feedings_legacy;
      CREATE INDEX idx_feedings_fed_at ON feedings (fed_at DESC);`);
    db.prepare("UPDATE sqlite_sequence SET seq=MAX(seq,?) WHERE name='feedings'").run(sequence);
    db.exec('COMMIT');
  } catch(error) {db.exec('ROLLBACK');throw error;}
}
try { db.exec("ALTER TABLE settings ADD COLUMN breast_method TEXT NOT NULL DEFAULT 'direct'"); } catch(error) {if(!String(error.message).includes('duplicate column name'))throw error;}
for(const column of ['left_duration_seconds','right_duration_seconds']){
  if(!db.prepare('PRAGMA table_info(feedings)').all().some(item=>item.name===column))db.exec(`ALTER TABLE feedings ADD COLUMN ${column} INTEGER CHECK (${column} IS NULL OR (${column} >= 0 AND ${column} <= 86400))`);
}

for(const column of ['birth_weight_grams','birth_length_mm']){
  if(!db.prepare('PRAGMA table_info(baby_profile)').all().some(item=>item.name===column))db.exec(`ALTER TABLE baby_profile ADD COLUMN ${column} INTEGER`);
}
if(!db.prepare('PRAGMA table_info(baby_profile)').all().some(item=>item.name==='sex'))db.exec("ALTER TABLE baby_profile ADD COLUMN sex TEXT NOT NULL DEFAULT ''");
if(!db.prepare('PRAGMA table_info(diapers)').all().some(item=>item.name==='diaper_type'))db.exec("ALTER TABLE diapers ADD COLUMN diaper_type TEXT NOT NULL DEFAULT 'unclassified'");

const statements = {
  list: db.prepare('SELECT id, fed_at, amount_ml, feeding_method, left_duration_seconds, right_duration_seconds, note, created_at FROM feedings ORDER BY fed_at DESC LIMIT ?'),
  countToday: db.prepare('SELECT COUNT(*) AS count FROM feedings WHERE fed_at >= ? AND fed_at < ?'),
  amountToday: db.prepare('SELECT COALESCE(SUM(amount_ml), 0) AS amount FROM feedings WHERE fed_at >= ? AND fed_at < ?'),
  feedingWindow: db.prepare(`SELECT COUNT(*) AS count, COALESCE(SUM(amount_ml), 0) AS amount,
    SUM(CASE WHEN feeding_method='direct' THEN 1 ELSE 0 END) AS direct_count,
    SUM(CASE WHEN feeding_method='direct' AND left_duration_seconds IS NOT NULL AND right_duration_seconds IS NOT NULL THEN 1 ELSE 0 END) AS timed_direct_count,
    COALESCE(SUM(CASE WHEN feeding_method='direct' THEN left_duration_seconds ELSE 0 END),0) AS left_seconds,
    COALESCE(SUM(CASE WHEN feeding_method='direct' THEN right_duration_seconds ELSE 0 END),0) AS right_seconds,
    MIN(fed_at) AS first_at, MAX(fed_at) AS last_at FROM feedings WHERE fed_at > ? AND fed_at <= ?`),
  todayFeedingTimes: db.prepare('SELECT fed_at FROM feedings WHERE fed_at >= ? AND fed_at < ? ORDER BY fed_at ASC'),
  stoolCountToday: db.prepare('SELECT COUNT(*) AS count FROM stools WHERE occurred_at >= ? AND occurred_at < ?'),
  stoolCountWindow: db.prepare('SELECT COUNT(*) AS count FROM stools WHERE occurred_at > ? AND occurred_at <= ?'),
  diaperCountToday: db.prepare("SELECT COUNT(*) AS count FROM diapers WHERE diaper_type='wet' AND occurred_at > ? AND occurred_at <= ?"),
  latest: db.prepare('SELECT id, fed_at, amount_ml, feeding_method, left_duration_seconds, right_duration_seconds, note, created_at FROM feedings ORDER BY fed_at DESC LIMIT 1'),
  latestDirect: db.prepare("SELECT id, fed_at, left_duration_seconds, right_duration_seconds FROM feedings WHERE feeding_method='direct' AND fed_at<=? ORDER BY fed_at DESC, id DESC LIMIT 1"),
  create: db.prepare('INSERT INTO feedings (fed_at, amount_ml, feeding_method, left_duration_seconds, right_duration_seconds, note) VALUES (?, ?, ?, ?, ?, ?)'),
  remove: db.prepare('DELETE FROM feedings WHERE id = ?'),
  settings: db.prepare('SELECT interval_hours, amount_ml, feeding_type, breast_method, formula_brand, formula_stage FROM settings WHERE id = 1'),
  updateSettings: db.prepare('UPDATE settings SET interval_hours = ?, amount_ml = ?, feeding_type = ?, formula_brand = ?, formula_stage = ?, breast_method = ? WHERE id = 1'),
  profile: db.prepare('SELECT name, birthday, birth_weight_grams, birth_length_mm, sex FROM baby_profile WHERE id = 1'),
  updateProfile: db.prepare('UPDATE baby_profile SET name = ?, birthday = ?, birth_weight_grams = ?, birth_length_mm = ?, sex = ? WHERE id = 1'),
  milestones: db.prepare('SELECT id, birthday, milestone_id AS milestoneId, occurred_on AS occurredOn, created_at AS createdAt, updated_at AS updatedAt FROM growth_milestones WHERE birthday = ? ORDER BY occurred_on DESC, id DESC'),
  milestoneByKey: db.prepare('SELECT id, birthday, milestone_id AS milestoneId, occurred_on AS occurredOn, created_at AS createdAt, updated_at AS updatedAt FROM growth_milestones WHERE birthday = ? AND milestone_id = ?'),
  createMilestone: db.prepare(`INSERT OR IGNORE INTO growth_milestones (birthday, milestone_id, occurred_on) VALUES (?, ?, ?)`),
  updateMilestone: db.prepare(`UPDATE growth_milestones SET occurred_on = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND birthday = ?`),
  weights: db.prepare('SELECT id, measured_on, weight_grams, recorded_at FROM weights ORDER BY measured_on DESC LIMIT 30'),
  saveWeight: db.prepare("INSERT INTO weights (measured_on, weight_grams, recorded_at) VALUES (?, ?, datetime('now')) ON CONFLICT(measured_on) DO UPDATE SET weight_grams = excluded.weight_grams, recorded_at = excluded.recorded_at"),
  removeWeight: db.prepare('DELETE FROM weights WHERE id = ?'),
  lengths: db.prepare('SELECT id, measured_on, length_mm, recorded_at FROM lengths ORDER BY measured_on DESC LIMIT 30'),
  weightLogs: db.prepare(`SELECT * FROM (
    SELECT id, measured_on, weight_grams, recorded_at,
      LAG(weight_grams) OVER (ORDER BY measured_on) AS previous_weight_grams,
      LAG(measured_on) OVER (ORDER BY measured_on) AS previous_measured_on
    FROM weights
  ) WHERE measured_on >= ? AND measured_on <= ? ORDER BY measured_on DESC`),
  lengthLogs: db.prepare(`SELECT * FROM (
    SELECT id, measured_on, length_mm, recorded_at,
      LAG(length_mm) OVER (ORDER BY measured_on) AS previous_length_mm,
      LAG(measured_on) OVER (ORDER BY measured_on) AS previous_measured_on
    FROM lengths
  ) WHERE measured_on >= ? AND measured_on <= ? ORDER BY measured_on DESC`),
  saveLength: db.prepare("INSERT INTO lengths (measured_on, length_mm, recorded_at) VALUES (?, ?, datetime('now')) ON CONFLICT(measured_on) DO UPDATE SET length_mm = excluded.length_mm, recorded_at = excluded.recorded_at"),
  removeLength: db.prepare('DELETE FROM lengths WHERE id = ?'),
  abnormalities: db.prepare('SELECT id, occurred_at, observations, note, photo IS NOT NULL AS has_photo FROM abnormalities ORDER BY occurred_at DESC LIMIT 50'),
  saveAbnormality: db.prepare('INSERT INTO abnormalities (occurred_at, observations, note, photo, photo_type) VALUES (?, ?, ?, ?, ?)'),
  abnormalPhoto: db.prepare('SELECT photo, photo_type FROM abnormalities WHERE id = ?'),
  removeAbnormality: db.prepare('DELETE FROM abnormalities WHERE id = ?'),
  medications: db.prepare('SELECT id, occurred_at, medicines, note, photo IS NOT NULL AS has_photo FROM medications ORDER BY occurred_at DESC LIMIT 50'),
  saveMedication: db.prepare('INSERT INTO medications (occurred_at, medicines, note, photo, photo_type) VALUES (?, ?, ?, ?, ?)'),
  medicationPhoto: db.prepare('SELECT photo, photo_type FROM medications WHERE id = ?'),
  removeMedication: db.prepare('DELETE FROM medications WHERE id = ?'),
  stools: db.prepare('SELECT id, occurred_at, note, color, length(photo) > 0 AS has_photo FROM stools ORDER BY occurred_at DESC LIMIT 50'),
  saveStool: db.prepare('INSERT INTO stools (occurred_at, note, color, photo, photo_type) VALUES (?, ?, ?, ?, ?)'),
  stoolPhoto: db.prepare('SELECT photo, photo_type FROM stools WHERE id = ?'),
  removeStool: db.prepare('DELETE FROM stools WHERE id = ?')
  ,diapers: db.prepare('SELECT id, occurred_at, note, diaper_type FROM diapers ORDER BY occurred_at DESC LIMIT 50')
  ,saveDiaper: db.prepare("INSERT INTO diapers (occurred_at, note, diaper_type) VALUES (?, ?, 'wet')")
  ,removeDiaper: db.prepare('DELETE FROM diapers WHERE id = ?')
};

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    if (!req.headers['content-type']?.startsWith('application/json')) {
      req.resume(); return reject(Object.assign(new Error('请求格式不正确'), { status: 415 }));
    }
    req.setEncoding('utf8');
    let raw = '';
    let tooLarge = false;
    req.on('data', chunk => {
      if (tooLarge) return;
      raw += chunk;
      if (Buffer.byteLength(raw) > 3_000_000) { tooLarge = true; raw = ''; reject(Object.assign(new Error('照片过大，请选择更小的照片'), { status: 413 })); }
    });
    req.on('end', () => {
      if (tooLarge) return;
      try {
        const body = raw ? JSON.parse(raw) : {};
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
        resolveBody(body);
      } catch { reject(Object.assign(new Error('请求格式不正确'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

function validDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && validDate(`${value}T00:00:00.000Z`);
}

function today(req) {
  return validDay(req.headers['x-today']) ? req.headers['x-today'] : new Date().toISOString().slice(0, 10);
}

function readAbnormality(row) { return {...row, has_photo:Boolean(row.has_photo), observations:JSON.parse(row.observations)}; }
function readMedication(row) { return {...row, has_photo:Boolean(row.has_photo), medicines:JSON.parse(row.medicines)}; }
function photoFromData(value) {
  const match=typeof value==='string'&&value.match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return value ? null : {photo:null,type:null};
  const photo=Buffer.from(match[2],'base64');
  const validImage=match[1]==='jpeg' ? photo.subarray(0,3).equals(Buffer.from([255,216,255]))&&photo.subarray(-2).equals(Buffer.from([255,217])) : photo.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  return validImage&&photo.length<=2_000_000 ? {photo,type:`image/${match[1]}`} : null;
}
function finiteOptionalNumber(value,min,max,integer=false) { return value===undefined || (typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max&&(!integer||Number.isInteger(value))); }
function validateObservations(observations) {
  if (!Array.isArray(observations) || !observations.length || observations.length !== 1) return null;
  const seen=new Set(), result=[];
  for (const item of observations) {
    if (!item || typeof item!=='object') return null;
    const category=abnormalCategories.find(category=>category.id===item.category);
    if (!category) return null;
    const allowedSymptoms=[...category.symptoms,...(category.legacySymptoms||[])];
    if (seen.has(item.category) || !Array.isArray(item.symptoms) || item.symptoms.length > allowedSymptoms.length || item.symptoms.some(symptom=>!allowedSymptoms.includes(symptom))) return null;
    seen.add(item.category);
    const symptoms=[...new Set(item.symptoms)];
    if (category.symptoms.length && !symptoms.length && !['temperature','jaundice'].includes(category.id)) return null;
    const normalized={category:category.id,symptoms};
    const copyString=(key,max=100)=>{if(item[key]!==undefined){if(typeof item[key]!=='string'||item[key].trim().length>max)return false;normalized[key]=item[key].trim();}return true;};
    if (category.id==='temperature') {
      const { temperatureC, customMeasurementSite } = item;
      const site = typeof item.measurementSite === 'string' ? item.measurementSite.trim() : '';
      if (symptoms.length > 1 || !Number.isFinite(temperatureC) || temperatureC < 20 || temperatureC > 45 ||
          Math.abs(temperatureC * 10 - Math.round(temperatureC * 10)) > 1e-8 || !site || site.length > 60 ||
          (customMeasurementSite !== undefined && typeof customMeasurementSite !== 'boolean')) return null;
      const level = temperatureLevel(customMeasurementSite ? '' : site, temperatureC);
      const labels = { high:'体温偏高', low:'体温偏低', normal:'体温在参考范围内' };
      normalized.temperatureC = temperatureC;
      normalized.measurementSite = site;
      if (customMeasurementSite) normalized.customMeasurementSite = true;
      normalized.symptoms = level ? [labels[level]] : [];
    }
    if (category.id==='jaundice') {
      if (item.jaundiceSites!==undefined && (!Array.isArray(item.jaundiceSites)||item.jaundiceSites.some(site=>!['眼白','脸部','躯干','手臂或腿','手掌或脚底'].includes(site)))) return null;
      if (item.discoveredAt!==undefined && (typeof item.discoveredAt!=='string'||item.discoveredAt.length>16)) return null;
      if (!finiteOptionalNumber(item.bilirubinValue,0,2000)||item.bilirubinValue!==undefined&&Math.abs(item.bilirubinValue*10-Math.round(item.bilirubinValue*10))>1e-8 || item.bilirubinValue!==undefined&&!['mg','umol'].includes(item.bilirubinUnit) || typeof item.phototherapy!=='boolean') return null;
      if(item.jaundiceSites) normalized.jaundiceSites=[...new Set(item.jaundiceSites)]; if(item.discoveredAt) normalized.discoveredAt=item.discoveredAt; if(item.bilirubinValue!==undefined){normalized.bilirubinValue=item.bilirubinValue;normalized.bilirubinUnit=item.bilirubinUnit;} normalized.phototherapy=item.phototherapy;
    }
    if (category.id==='vomiting' && (!copyString('vomitingAppearance',20)||!finiteOptionalNumber(item.occurrenceCount,1,99,true)||!finiteOptionalNumber(item.minutesSinceFeeding,0,1440,true))) return null;
    if (category.id==='skin' && !copyString('bodyPart')) return null;
    if (category.id==='eyes' && (!copyString('eyeSide',10)||item.eyeSide!==undefined&&!['左眼','右眼','双眼'].includes(item.eyeSide)||!copyString('mouthLocation'))) return null;
    if (category.id==='activity' && (!finiteOptionalNumber(item.durationMinutes,0,10080,true)||!finiteOptionalNumber(item.occurrenceCount,1,99,true))) return null;
    if (category.id==='breathing' && (!copyString('breathingState',10)||item.breathingState!==undefined&&!['吃奶','睡觉','清醒'].includes(item.breathingState)||!finiteOptionalNumber(item.durationMinutes,0,10080,true))) return null;
    if (category.id==='other') {
      if (typeof item.description!=='string' || !item.description.trim() || item.description.trim().length>1000) return null;
      normalized.description=item.description.trim();
    }
    result.push(normalized);
  }
  return result;
}

function summary(req) {
  const latest = statements.latest.get() || null;
  const intervalHours = Number(statements.settings.get().interval_hours);
  const amountMl = Number(statements.settings.get().amount_ml);
  const settings = statements.settings.get();
  const dayStart = req.headers['x-day-start'];
  const dayEnd = req.headers['x-day-end'];
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const validRange = validDate(dayStart) && validDate(dayEnd) && Date.parse(dayEnd) > Date.parse(dayStart) && Date.parse(dayEnd) - Date.parse(dayStart) <= 27 * 3600000;
  const rangeStart = validRange ? dayStart : start.toISOString();
  const rangeEnd = validRange ? dayEnd : end.toISOString();
  const feedingTimes = statements.todayFeedingTimes.all(rangeStart, rangeEnd).map(row => Date.parse(row.fed_at));
  const averageIntervalHours = feedingTimes.length > 1 ? Number((feedingTimes.slice(1).reduce((total, time, index) => total + time - feedingTimes[index], 0) / (feedingTimes.length - 1) / 3600000).toFixed(1)) : null;
  const rollingEnd=now.toISOString(),rollingStart=new Date(now.getTime()-24*3600000).toISOString();
  const rolling=statements.feedingWindow.get(rollingStart,rollingEnd);
  const todayThroughNow=statements.feedingWindow.get(new Date(Date.parse(rangeStart)-1).toISOString(),[rangeEnd,rollingEnd].sort()[0]);
  return {
    latest,
    latestDirect: statements.latestDirect.get(rollingEnd) || null,
    intervalHours,
    amountMl,
    feedingType: settings.feeding_type,
    breastMethod:settings.breast_method,
    formulaBrand: settings.formula_brand,
    formulaStage: Number(settings.formula_stage),
    todayCount: Number(statements.countToday.get(rangeStart, rangeEnd).count),
    todayAmount: Number(statements.amountToday.get(rangeStart, rangeEnd).amount),
    todayRecordedAmount:Number(todayThroughNow.amount),
    todayRecordedCount:Number(todayThroughNow.count),
    todayDirectCount:Number(todayThroughNow.direct_count||0),
    todayBottleCount:Number(todayThroughNow.count)-Number(todayThroughNow.direct_count||0),
    todayTimedDirectCount:Number(todayThroughNow.timed_direct_count||0),
    todayLeftDurationSeconds:Number(todayThroughNow.left_seconds),
    todayRightDurationSeconds:Number(todayThroughNow.right_seconds),
    last24HoursAmount:Number(rolling.amount),
    last24HoursCount:Number(rolling.count),
    last24HoursAverageIntervalHours: Number(rolling.count) > 1
      ? Number(((Date.parse(rolling.last_at) - Date.parse(rolling.first_at)) / (Number(rolling.count) - 1) / 3600000).toFixed(1))
      : null,
    last24HoursDirectCount:Number(rolling.direct_count||0),
    last24HoursBottleCount:Number(rolling.count)-Number(rolling.direct_count||0),
    last24HoursTimedDirectCount:Number(rolling.timed_direct_count||0),
    last24HoursLeftDurationSeconds:Number(rolling.left_seconds),
    last24HoursRightDurationSeconds:Number(rolling.right_seconds),
    last24HoursStart:rollingStart,
    last24HoursEnd:rollingEnd,
    todayAverageIntervalHours: averageIntervalHours,
    todayStoolCount: Number(statements.stoolCountToday.get(rangeStart, rangeEnd).count),
    last24HoursStoolCount: Number(statements.stoolCountWindow.get(rollingStart, rollingEnd).count),
    last24HoursWetDiaperCount: Number(statements.diaperCountToday.get(rollingStart, rollingEnd).count),
    todayDiaperCount: Number(statements.diaperCountToday.get(rollingStart, rollingEnd).count),
    nextAt: latest ? new Date(new Date(latest.fed_at).getTime() + intervalHours * 60 * 60 * 1000).toISOString() : null
  };
}

function medicationPlans() {
  const now=new Date();
  const records=db.prepare('SELECT occurred_at,medicines FROM medications WHERE occurred_at<=? ORDER BY occurred_at DESC').all(now.toISOString()).map(row=>({...row,medicines:JSON.parse(row.medicines)}));
  return db.prepare('SELECT p.*,m.name FROM medication_plans p JOIN common_medicines m ON m.id=p.medicine_id ORDER BY p.id').all().map(plan=>({...plan,enabled:Boolean(plan.enabled),nextAt:medicationNextAt(plan,records,now)}));
}

async function handleApi(req, res, url) {
  if (url.pathname === '/api/references/vaccination-schedule' && req.method === 'GET') {
    return json(res, 200, { schedule: vaccinationSchedule });
  }
  if (url.pathname === '/api/development-assessments' && req.method === 'GET') {
    const assessments = Object.fromEntries(db.prepare('SELECT age_months, responses FROM development_assessments WHERE birthday=?').all(statements.profile.get().birthday ?? '')
      .map(row => [row.age_months, JSON.parse(row.responses)]));
    return json(res, 200, { assessments });
  }
  if (url.pathname === '/api/development-observations' && ['GET', 'POST'].includes(req.method)) {
    const birthday = statements.profile.get().birthday;
    const listObservations = () => db.prepare(`SELECT id, observed_on AS observedOn, prompt_id AS promptId,
      prompt_text AS promptText, context, response, note FROM development_observations WHERE birthday=? ORDER BY observed_on DESC LIMIT 30`).all(birthday ?? '');
    if (req.method === 'GET') return json(res, 200, { birthday, observations: listObservations() });
    const body = await readBody(req);
    if (!birthday || body?.birthday !== birthday) return json(res, 409, { error: '宝宝资料已变更或尚未配置，请刷新后再记录' });
    const day = today(req);
    const prompt = observationPrompts(birthday, day).find(item => item.id === body.promptId);
    if (!prompt || !Object.hasOwn(observationResponseLabels, body.response) || (body.note !== undefined && (typeof body.note !== 'string' || body.note.trim().length > 300))) {
      return json(res, 400, { error: '请选择适合宝宝当前阶段的观察项目和状态，备注不超过300字' });
    }
    const saved = db.prepare(`INSERT OR IGNORE INTO development_observations (birthday, observed_on, prompt_id, prompt_text, context, response, note) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(birthday, day, prompt.id, prompt.text, prompt.context, body.response, body.note?.trim() ?? '');
    return json(res, saved.changes ? 201 : 200, { birthday, observations: listObservations() });
  }
  if (url.pathname === '/api/growth-milestones' && ['GET', 'POST'].includes(req.method)) {
    const birthday = statements.profile.get().birthday;
    const listMilestones = () => statements.milestones.all(birthday ?? '');
    if (req.method === 'GET') return json(res, 200, { birthday, milestones: listMilestones() });
    const body = await readBody(req);
    if (!birthday || body?.birthday !== birthday) return json(res, 409, { error: '宝宝资料已变更或尚未配置，请刷新后再记录' });
    const milestone = growthMilestones.find(item => item.id === body.milestoneId);
    const day = today(req);
    if (!milestone || !validDay(body.occurredOn) || body.occurredOn < birthday || body.occurredOn > day) {
      return json(res, 400, { error: '请选择有效的成长成就和发生日期，日期需要在宝宝生日到今天之间' });
    }
    const saved = statements.createMilestone.run(birthday, milestone.id, body.occurredOn);
    return json(res, saved.changes ? 201 : 200, { birthday, milestone: statements.milestoneByKey.get(birthday, milestone.id), milestones: listMilestones() });
  }
  const milestoneMatch = url.pathname.match(/^\/api\/growth-milestones\/([^/]+)$/);
  if (milestoneMatch && req.method === 'DELETE') {
    const milestoneId = decodeURIComponent(milestoneMatch[1]);
    const birthday = statements.profile.get().birthday;
    const existing = birthday ? statements.milestoneByKey.get(birthday, milestoneId) : null;
    if (!existing) return json(res, 404, { error: '这条成长里程碑不存在，请刷新后重试' });
    db.prepare('DELETE FROM growth_milestones WHERE id = ? AND birthday = ?').run(existing.id, birthday);
    return json(res, 200, { birthday, milestones: statements.milestones.all(birthday) });
  }
  if (milestoneMatch && req.method === 'PUT') {
    const milestoneId = decodeURIComponent(milestoneMatch[1]);
    const body = await readBody(req);
    const birthday = statements.profile.get().birthday;
    const existing = birthday ? statements.milestoneByKey.get(birthday, milestoneId) : null;
    const day = today(req);
    if (!existing) return json(res, 404, { error: '这条成长里程碑不存在，请刷新后重试' });
    if (!validDay(body.occurredOn) || body.occurredOn < birthday || body.occurredOn > day) {
      return json(res, 400, { error: '请选择生日到今天之间的有效发生日期' });
    }
    statements.updateMilestone.run(body.occurredOn, existing.id, birthday);
    return json(res, 200, { birthday, milestone: statements.milestoneByKey.get(birthday, milestoneId), milestones: statements.milestones.all(birthday) });
  }
  const developmentAssessmentMatch = url.pathname.match(/^\/api\/development-assessments\/(\d+)$/);
  if (developmentAssessmentMatch && req.method === 'PUT') {
    const ageMonths = Number(developmentAssessmentMatch[1]);
    const body = await readBody(req);
    const birthday = statements.profile.get().birthday;
    if (!birthday || body.birthday !== birthday) return json(res, 409, { error: '宝宝资料已变更或尚未配置，请刷新并核对生日后再记录' });
    const responses = body.responses;
    if (![3, 6, 8, 12, 18, 24, 30, 36].includes(ageMonths) || !Array.isArray(responses) || responses.length !== 5 || !responses.every(value => ['yes', 'no', 'unsure'].includes(value))) {
      return json(res, 400, { error: '请为该月龄的5项发育标志选择有效状态' });
    }
    db.prepare(`INSERT INTO development_assessments (birthday, age_months, responses, updated_at) VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(birthday, age_months) DO UPDATE SET responses=excluded.responses, updated_at=excluded.updated_at`)
      .run(birthday, ageMonths, JSON.stringify(responses));
    return json(res, 200, { ageMonths, responses });
  }
  const eventMatch=url.pathname.match(/^\/api\/(records|weights|lengths|stools|diapers|medications|abnormalities)\/(\d+)$/);
  const eventKind=eventMatch?.[1],eventId=Number(eventMatch?.[2]);
  const eventTables={records:'feedings',weights:'weights',lengths:'lengths',stools:'stools',diapers:'diapers',medications:'medications',abnormalities:'abnormalities'};
  const editing=eventMatch&&req.method==='PUT';
  const original=eventMatch&&['GET','PUT'].includes(req.method)?db.prepare(`SELECT * FROM ${eventTables[eventKind]} WHERE id=?`).get(eventId):null;
  if(eventMatch&&['GET','PUT'].includes(req.method)&&!original)return json(res,404,{error:'这条记录不存在，可能已被删除，请返回记录列表刷新'});
  if(eventMatch&&req.method==='GET'){
    const {photo,photo_type,...record}=original;
    if(['stools','medications','abnormalities'].includes(eventKind))record.has_photo=Boolean(photo?.length);
    if(eventKind==='medications')record.medicines=JSON.parse(record.medicines);
    if(eventKind==='abnormalities')record.observations=JSON.parse(record.observations);
    return json(res,200,{record});
  }
  // 编辑时未提交照片字段就保留原图；明确传空值才删除。
  const eventPhoto=body=>editing&&body.photo===undefined?{photo:original.photo,type:original.photo_type}:photoFromData(body.photo);
  if(url.pathname==='/api/medication-plans'&&req.method==='GET')return json(res,200,{plans:medicationPlans()});
  const planMatch=url.pathname.match(/^\/api\/medication-plans\/(\d+)$/);
  if((url.pathname==='/api/medication-plans'&&req.method==='POST')||(planMatch&&req.method==='PUT')){
    const body=await readBody(req),id=Number(planMatch?.[1]);
    if(planMatch&&!db.prepare('SELECT id FROM medication_plans WHERE id=?').get(id))return json(res,404,{error:'用药计划不存在'});
    const medicine=Number.isInteger(body.medicineId)?db.prepare('SELECT * FROM common_medicines WHERE id=?').get(body.medicineId):null;
    const dose=typeof body.dose==='string'?body.dose.trim():'';
    const validTime=typeof body.dailyTime==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(body.dailyTime);
    if(!medicine?.unit||!/^\d+(\.\d+)?$/.test(dose)||dose.length>20||Number(dose)<=0||!['daily','interval'].includes(body.mode)||!validDate(body.startAt)||typeof body.enabled!=='boolean'||!Number.isInteger(body.timezoneOffset)||body.timezoneOffset< -840||body.timezoneOffset>720||(body.mode==='daily'&&!validTime)||(body.mode==='interval'&&(!Number.isFinite(body.intervalHours)||body.intervalHours<0.5||body.intervalHours>720||!Number.isInteger(body.intervalHours*2))))return json(res,400,{error:'请选择已配置单位的药品，填写有效剂量、首次参考时间及用药时间方式'});
    if(body.mode==='daily'&&new Date(Date.parse(body.startAt)-body.timezoneOffset*60000).toISOString().slice(11,16)!==body.dailyTime)return json(res,400,{error:'每日时刻应与首次参考时间一致'});
    const existing=db.prepare('SELECT id FROM medication_plans WHERE medicine_id=? AND enabled=1 AND id!=?').get(body.medicineId,id||0);
    if(body.enabled&&existing)return json(res,409,{error:'该药品已有启用中的计划，请修改原计划或先暂停原计划'});
    const args=[body.medicineId,dose,medicine.unit,body.mode,body.mode==='daily'?body.dailyTime:null,body.timezoneOffset,body.mode==='interval'?body.intervalHours:null,body.startAt,Number(body.enabled)];
    if(planMatch)db.prepare('UPDATE medication_plans SET medicine_id=?,dose=?,unit=?,mode=?,daily_time=?,timezone_offset=?,interval_hours=?,start_at=?,enabled=? WHERE id=?').run(...args,id);
    else db.prepare('INSERT INTO medication_plans (medicine_id,dose,unit,mode,daily_time,timezone_offset,interval_hours,start_at,enabled) VALUES (?,?,?,?,?,?,?,?,?)').run(...args);
    return json(res,planMatch?200:201,{plans:medicationPlans()});
  }
  if(planMatch&&req.method==='PATCH'){
    const body=await readBody(req),id=Number(planMatch[1]);
    const plan=db.prepare('SELECT * FROM medication_plans WHERE id=?').get(id);
    if(!plan)return json(res,404,{error:'用药计划不存在'});
    if(typeof body.enabled!=='boolean')return json(res,400,{error:'请指定启用或暂停状态'});
    if(body.enabled&&db.prepare('SELECT id FROM medication_plans WHERE medicine_id=? AND enabled=1 AND id!=?').get(plan.medicine_id,id))return json(res,409,{error:'该药品已有启用中的计划'});
    db.prepare('UPDATE medication_plans SET enabled=? WHERE id=?').run(Number(body.enabled),id);
    return json(res,200,{plans:medicationPlans()});
  }
  if(url.pathname==='/api/common-medicines'&&req.method==='GET')return json(res,200,{medicines:db.prepare('SELECT * FROM common_medicines ORDER BY id').all()});
  const commonMatch=url.pathname.match(/^\/api\/common-medicines\/(\d+)$/);
  if((url.pathname==='/api/common-medicines'&&req.method==='POST')||(commonMatch&&req.method==='PUT')){
    const body=await readBody(req);
    const name=typeof body.name==='string'?body.name.trim():'',unit=typeof body.unit==='string'?body.unit.trim():'';
    if(!name||name.length>50||!unit||unit.length>12)return json(res,400,{error:'请填写药品名称（最多50字）和计量单位（最多12字）'});
    if(commonMatch&&!db.prepare('SELECT id FROM common_medicines WHERE id=?').get(Number(commonMatch[1])))return json(res,404,{error:'常用药品不存在'});
    const duplicate=db.prepare('SELECT id FROM common_medicines WHERE name=? COLLATE NOCASE').get(name);
    if(duplicate&&duplicate.id!==Number(commonMatch?.[1]))return json(res,409,{error:'该药品已在常用药品中，请修改已有药品'});
    if(commonMatch)db.prepare('UPDATE common_medicines SET name=?,unit=? WHERE id=?').run(name,unit,Number(commonMatch[1]));
    else db.prepare('INSERT INTO common_medicines (name,unit) VALUES (?,?)').run(name,unit);
    return json(res,commonMatch?200:201,{medicines:db.prepare('SELECT * FROM common_medicines ORDER BY id').all()});
  }
  if (url.pathname === '/api/logs' && req.method === 'GET') {
    const start = url.searchParams.get('start');
    const end = url.searchParams.get('end');
    const fromDay = url.searchParams.get('fromDay');
    const toDay = url.searchParams.get('toDay');
    if (!validDate(start) || !validDate(end) || start >= end || !validDay(fromDay) || !validDay(toDay) || fromDay > toDay) {
      return json(res, 400, { error: '请选择有效的开始和结束日期' });
    }
    return json(res, 200, {
      records: db.prepare('SELECT id, fed_at, amount_ml, feeding_method, left_duration_seconds, right_duration_seconds, note FROM feedings WHERE fed_at >= ? AND fed_at < ? ORDER BY fed_at DESC').all(start, end),
      weights: statements.weightLogs.all(fromDay, toDay),
      lengths: statements.lengthLogs.all(fromDay, toDay),
      abnormalities: db.prepare('SELECT id, occurred_at, observations, note, photo IS NOT NULL AS has_photo FROM abnormalities WHERE occurred_at >= ? AND occurred_at < ? ORDER BY occurred_at DESC').all(start, end).map(readAbnormality),
      medications: db.prepare('SELECT id, occurred_at, medicines, note, photo IS NOT NULL AS has_photo FROM medications WHERE occurred_at >= ? AND occurred_at < ? ORDER BY occurred_at DESC').all(start, end).map(readMedication),
      stools: db.prepare('SELECT id, occurred_at, note, color, length(photo) > 0 AS has_photo FROM stools WHERE occurred_at >= ? AND occurred_at < ? ORDER BY occurred_at DESC').all(start, end),
      diapers: db.prepare('SELECT id, occurred_at, note, diaper_type FROM diapers WHERE occurred_at >= ? AND occurred_at < ? ORDER BY occurred_at DESC').all(start, end)
    });
  }
  if (url.pathname === '/api/abnormalities' && req.method === 'GET') return json(res, 200, {abnormalities:statements.abnormalities.all().map(readAbnormality)});
  if (url.pathname === '/api/abnormalities' && req.method === 'POST' || editing&&eventKind==='abnormalities') {
    const body=await readBody(req),observations=validateObservations(body.observations),photo=eventPhoto(body);
    if (!validDate(body.occurredAt) || !observations || photo===null || (body.note!==undefined && typeof body.note!=='string') || (body.note?.trim().length||0)>1000) return json(res,400,{error:'请填写有效发现时间和具体异常表现；体温需填写实测值及测量部位；照片格式需为清晰的图片'});
    if(editing){db.prepare('UPDATE abnormalities SET occurred_at=?,observations=?,note=?,photo=?,photo_type=? WHERE id=?').run(body.occurredAt,JSON.stringify(observations),body.note?.trim()||'',photo.photo,photo.type,eventId);return json(res,200,{id:eventId});}
    const result=statements.saveAbnormality.run(body.occurredAt,JSON.stringify(observations),body.note?.trim()||'',photo.photo,photo.type);
    return json(res,201,{id:Number(result.lastInsertRowid)});
  }
  const abnormalPhotoMatch=url.pathname.match(/^\/api\/abnormalities\/(\d+)\/photo$/);
  if (abnormalPhotoMatch && req.method === 'GET') {
    const row=statements.abnormalPhoto.get(Number(abnormalPhotoMatch[1]));
    if(!row?.photo)return json(res,404,{error:'照片不存在'});
    res.writeHead(200,{'Content-Type':row.photo_type,'Content-Length':row.photo.length,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});return res.end(Buffer.from(row.photo));
  }
  const abnormalMatch=url.pathname.match(/^\/api\/abnormalities\/(\d+)$/);
  if (abnormalMatch && req.method==='DELETE') {
    statements.removeAbnormality.run(Number(abnormalMatch[1]));return json(res,200,{abnormalities:statements.abnormalities.all().map(readAbnormality)});
  }
  if (url.pathname === '/api/medications' && req.method === 'GET') return json(res, 200, {medications:statements.medications.all().map(readMedication)});
  if (url.pathname === '/api/medications' && req.method === 'POST' || editing&&eventKind==='medications') {
    const body=await readBody(req),photo=eventPhoto(body);
    const medicines=Array.isArray(body.medicines)&&body.medicines.length>0&&body.medicines.length<=20?body.medicines.map(item=>({name:typeof item?.name==='string'?item.name.trim():'',dose:typeof item?.dose==='string'?item.dose.trim():'',...(item?.medicineId!==undefined?{medicineId:item.medicineId}:{}),...(item?.unit!==undefined?{unit:typeof item.unit==='string'?item.unit.trim():''}:{})})):null;
    const validMedicines=medicines&&medicines.every((item,index)=>item.name.length>0&&item.name.length<=50&&(item.medicineId===undefined||(Number.isInteger(item.medicineId)&&Boolean(db.prepare('SELECT id FROM common_medicines WHERE id=?').get(item.medicineId))))&&item.dose.length<=50&&(body.medicines[index]?.unit===undefined||(typeof body.medicines[index].unit==='string'&&body.medicines[index].unit.trim().length<=12))&&(body.medicines[index]?.dose===undefined||typeof body.medicines[index]?.dose==='string'));
    const note=typeof body.note==='string'?body.note.trim().slice(0,1000):'';
    if(!validDate(body.occurredAt)||!validMedicines||photo===null||(body.note!==undefined&&typeof body.note!=='string')||(body.note?.trim().length||0)>1000) return json(res,400,{error:'请填写有效用药时间和药品名称，剂量为选填文字，备注不超过1000字，照片格式需为清晰的图片'});
    if(editing){db.prepare('UPDATE medications SET occurred_at=?,medicines=?,note=?,photo=?,photo_type=? WHERE id=?').run(body.occurredAt,JSON.stringify(medicines),note,photo.photo,photo.type,eventId);return json(res,200,{id:eventId});}
    const result=statements.saveMedication.run(body.occurredAt,JSON.stringify(medicines),note,photo.photo,photo.type);
    return json(res,201,{id:Number(result.lastInsertRowid)});
  }
  const medicationPhotoMatch=url.pathname.match(/^\/api\/medications\/(\d+)\/photo$/);
  if(medicationPhotoMatch&&req.method==='GET'){
    const row=statements.medicationPhoto.get(Number(medicationPhotoMatch[1]));
    if(!row?.photo)return json(res,404,{error:'照片不存在'});
    res.writeHead(200,{'Content-Type':row.photo_type,'Content-Length':row.photo.length,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});return res.end(Buffer.from(row.photo));
  }
  const medicationMatch=url.pathname.match(/^\/api\/medications\/(\d+)$/);
  if(medicationMatch&&req.method==='DELETE'){
    statements.removeMedication.run(Number(medicationMatch[1]));return json(res,200,{medications:statements.medications.all().map(readMedication)});
  }
  if (url.pathname === '/api/diapers' && req.method === 'GET') return json(res, 200, { diapers: statements.diapers.all() });
  if (url.pathname === '/api/diapers' && req.method === 'POST' || editing&&eventKind==='diapers') {
    const body = await readBody(req);
    if (!validDate(body.occurredAt)) return json(res, 400, { error: '请填写湿尿布更换时间' });
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 160) : '';
    if(editing){db.prepare('UPDATE diapers SET occurred_at=?,note=? WHERE id=?').run(body.occurredAt,note,eventId);return json(res,200,{id:eventId});}
    const result = statements.saveDiaper.run(body.occurredAt, note);
    return json(res, 201, { id: Number(result.lastInsertRowid) });
  }
  const diaperMatch = url.pathname.match(/^\/api\/diapers\/(\d+)$/);
  if (diaperMatch && req.method === 'DELETE') { statements.removeDiaper.run(Number(diaperMatch[1])); return json(res, 200, { diapers: statements.diapers.all() }); }
  if (url.pathname === '/api/stools' && req.method === 'GET') {
    return json(res, 200, { stools: statements.stools.all() });
  }
  if (url.pathname === '/api/stools' && req.method === 'POST' || editing&&eventKind==='stools') {
    const body = await readBody(req);
    if (!validDate(body.occurredAt)) return json(res, 400, { error: '请填写有效的排便时间' });
    const photo = eventPhoto(body);
    if (!photo) return json(res, 400, { error: '照片格式不支持或过大，请重新拍照或选择照片' });
    const colors = ['墨绿色','黄绿色','黄色','棕黄色','棕色','黑色','灰白色','红色','其他','未记录'];
    const color = typeof body.color === 'string' && colors.includes(body.color) ? body.color : '未记录';
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 160) : '';
    // Empty bytes represent an optional photo and keep existing database constraints intact.
    if(editing){db.prepare('UPDATE stools SET occurred_at=?,note=?,color=?,photo=?,photo_type=? WHERE id=?').run(body.occurredAt,note,color,photo.photo||Buffer.alloc(0),photo.type||'',eventId);return json(res,200,{id:eventId});}
    const result = statements.saveStool.run(body.occurredAt, note, color, photo.photo || Buffer.alloc(0), photo.type || '');
    return json(res, 201, { id: Number(result.lastInsertRowid) });
  }
  const photoMatch = url.pathname.match(/^\/api\/stools\/(\d+)\/photo$/);
  if (photoMatch && req.method === 'GET') {
    const row = statements.stoolPhoto.get(Number(photoMatch[1]));
    if (!row?.photo?.length) return json(res, 404, { error: '照片不存在' });
    res.writeHead(200, { 'Content-Type': row.photo_type, 'Content-Length': row.photo.length, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    return res.end(Buffer.from(row.photo));
  }
  const stoolMatch = url.pathname.match(/^\/api\/stools\/(\d+)$/);
  if (stoolMatch && req.method === 'DELETE') {
    statements.removeStool.run(Number(stoolMatch[1]));
    return json(res, 200, { stools: statements.stools.all() });
  }
  if (url.pathname === '/api/baby' && req.method === 'GET') {
    return json(res, 200, { baby: statements.profile.get() });
  }
  if (url.pathname === '/api/baby' && req.method === 'PUT') {
    const body = await readBody(req);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 30 || !validDay(body.birthday) || body.birthday > today(req)) {
      return json(res, 400, { error: '请填写 1-30 字的名字和有效生日，生日不能晚于今天' });
    }
    const previous=statements.profile.get();
    const birthWeight=body.birthWeightGrams===undefined?previous.birth_weight_grams:body.birthWeightGrams;
    const birthLength=body.birthLengthCm===undefined?previous.birth_length_mm:body.birthLengthCm===null?null:typeof body.birthLengthCm==='number'?Math.round(body.birthLengthCm*10):NaN;
    if((birthWeight!==null&&(!Number.isInteger(birthWeight)||birthWeight<100||birthWeight>100000))||(birthLength!==null&&(!Number.isInteger(birthLength)||birthLength<100||birthLength>2500))||(body.birthLengthCm!==undefined&&body.birthLengthCm!==null&&(typeof body.birthLengthCm!=='number'||Math.abs(body.birthLengthCm*10-birthLength)>1e-8)))return json(res,400,{error:'出生体重请填写100～100000克的整数，出生身长请填写10～250厘米，最多一位小数；两项均可留空'});
    const sex = body.sex === undefined ? (previous.sex || '') : body.sex;
    if(!['','male','female'].includes(sex))return json(res,400,{error:'性别请选择男童、女童或暂不设置'});
    statements.updateProfile.run(name, body.birthday,birthWeight,birthLength,sex);
    return json(res, 200, { baby: statements.profile.get() });
  }
  if (url.pathname === '/api/lengths' && req.method === 'GET') return json(res, 200, { lengths: statements.lengths.all() });
  if (url.pathname === '/api/lengths' && req.method === 'PUT' || editing&&eventKind==='lengths') {
    const body = await readBody(req);
    const millimeters = Math.round(body.lengthCm * 10);
    if (!validDay(body.measuredOn) || body.measuredOn > today(req) || typeof body.lengthCm !== 'number' || !Number.isFinite(body.lengthCm) || body.lengthCm < 10 || body.lengthCm > 250 || Math.abs(body.lengthCm * 10 - millimeters) > 1e-8) {
      return json(res, 400, { error: '请填写有效测量日期和 10-250 厘米的身长，最多一位小数，日期不能晚于今天' });
    }
    if(editing){
      if(db.prepare('SELECT id FROM lengths WHERE measured_on=? AND id!=?').get(body.measuredOn,eventId))return json(res,409,{error:'这一天已有身长记录，请选择其他日期或编辑当天那条记录'});
      db.prepare("UPDATE lengths SET measured_on=?,length_mm=?,recorded_at=datetime('now') WHERE id=?").run(body.measuredOn,millimeters,eventId);
    }else statements.saveLength.run(body.measuredOn, millimeters);
    return json(res, 200, { lengths: statements.lengths.all() });
  }
  const lengthMatch = url.pathname.match(/^\/api\/lengths\/(\d+)$/);
  if (lengthMatch && req.method === 'DELETE') {
    statements.removeLength.run(Number(lengthMatch[1]));
    return json(res, 200, { lengths: statements.lengths.all() });
  }
  if (url.pathname === '/api/weights' && req.method === 'GET') {
    return json(res, 200, { weights: statements.weights.all() });
  }
  if (url.pathname === '/api/weights' && req.method === 'PUT' || editing&&eventKind==='weights') {
    const body = await readBody(req);
    if (!validDay(body.measuredOn) || body.measuredOn > today(req) || !Number.isInteger(body.weightGrams) || body.weightGrams < 100 || body.weightGrams > 100000) {
      return json(res, 400, { error: '请填写有效称重日期和 100-100000 克 的体重，日期不能晚于今天' });
    }
    if(editing){
      if(db.prepare('SELECT id FROM weights WHERE measured_on=? AND id!=?').get(body.measuredOn,eventId))return json(res,409,{error:'这一天已有体重记录，请选择其他日期或编辑当天那条记录'});
      db.prepare("UPDATE weights SET measured_on=?,weight_grams=?,recorded_at=datetime('now') WHERE id=?").run(body.measuredOn,body.weightGrams,eventId);
    }else statements.saveWeight.run(body.measuredOn, body.weightGrams);
    return json(res, 200, { weights: statements.weights.all() });
  }
  const weightMatch = url.pathname.match(/^\/api\/weights\/(\d+)$/);
  if (weightMatch && req.method === 'DELETE') {
    statements.removeWeight.run(Number(weightMatch[1]));
    return json(res, 200, { weights: statements.weights.all() });
  }
  if (url.pathname === '/api/records' && req.method === 'GET') {
    return json(res, 200, { records: statements.list.all(50), summary: summary(req) });
  }
  if (url.pathname === '/api/records' && req.method === 'POST' || editing&&eventKind==='records') {
    const body = await readBody(req);
    const settings=statements.settings.get();
    const allowed=planMethods(settings.feeding_type,settings.breast_method);
    if(body.feedingMethod===undefined && settings.feeding_type==='mixed')return json(res,400,{error:'混合喂养请先选择本次喂法'});
    const method=body.feedingMethod===undefined?allowed[0]:body.feedingMethod;
    const amount=method==='direct'?null:body.amountMl;
    if (!validDate(body.fedAt) || !['direct','breast_bottle','formula',...(editing?['unknown']:[])].includes(method) || method==='direct'&&body.amountMl!==undefined&&body.amountMl!==null || method!=='direct'&&(typeof amount!=='number'||!Number.isInteger(amount)||amount<1||amount>2000)) {
      return json(res,400,{error:'请填写有效喂奶时间；亲喂不填写毫升数，瓶喂请填写 1～2000 毫升的实际奶量'});
    }
    const note = typeof body.note === 'string' ? body.note.trim().slice(0,160) : '';
    const hasDuration=body.leftDurationSeconds!=null||body.rightDurationSeconds!=null;
    const left=hasDuration?(body.leftDurationSeconds??0):null,right=hasDuration?(body.rightDurationSeconds??0):null;
    if(hasDuration&&(method!=='direct'||![left,right].every(value=>Number.isInteger(value)&&value>=0&&value<=86400)||left+right>86400))return json(res,400,{error:'亲喂时长请填写有效秒数，总时长不能超过24小时；瓶喂不记录左右侧时长'});
    let id=eventId;
    if(editing)db.prepare('UPDATE feedings SET fed_at=?,amount_ml=?,feeding_method=?,left_duration_seconds=?,right_duration_seconds=?,note=? WHERE id=?').run(body.fedAt,amount,method,left,right,note,eventId);
    else id=Number(statements.create.run(body.fedAt,amount,method,left,right,note).lastInsertRowid);
    const record = db.prepare('SELECT id, fed_at, amount_ml, feeding_method, left_duration_seconds, right_duration_seconds, note, created_at FROM feedings WHERE id = ?').get(id);
    return json(res, editing?200:201, { record, summary: summary(req) });
  }
  const recordMatch = url.pathname.match(/^\/api\/records\/(\d+)$/);
  if (recordMatch && req.method === 'DELETE') {
    statements.remove.run(Number(recordMatch[1]));
    return json(res, 200, { summary: summary(req) });
  }
  if (url.pathname === '/api/settings' && req.method === 'GET') {
    const settings = statements.settings.get();
    return json(res, 200, { intervalHours: Number(settings.interval_hours), amountMl: Number(settings.amount_ml), feedingType: settings.feeding_type, breastMethod:settings.breast_method, formulaBrand: settings.formula_brand, formulaStage: Number(settings.formula_stage) });
  }
  if (url.pathname === '/api/settings' && req.method === 'PUT') {
    const body = await readBody(req);
    const intervalHours = Number(body.intervalHours);
    const feedingType=['formula','breast','mixed'].includes(body.feedingType)?body.feedingType:'';
    const breastMethod=body.breastMethod??statements.settings.get().breast_method;
    const directOnly=feedingType==='breast'&&breastMethod==='direct';
    const amountMl=directOnly?Number(statements.settings.get().amount_ml):body.amountMl;
    const formulaBrand = typeof body.formulaBrand === 'string' ? body.formulaBrand.trim().slice(0, 60) : '';
    const formulaStage = Number(body.formulaStage);
    if (!Number.isFinite(intervalHours) || intervalHours < 0.5 || intervalHours > 24 || !Number.isInteger(intervalHours * 2) || !Number.isInteger(amountMl) || amountMl < 1 || amountMl > 2000 || !feedingType || !['direct','bottle'].includes(breastMethod) || ![1,2,3].includes(formulaStage)) {
      return json(res, 400, { error: '请填写有效的喂奶间隔和一次喂奶量' });
    }
    statements.updateSettings.run(intervalHours, amountMl, feedingType, formulaBrand, feedingType !== 'breast' ? formulaStage : 1,breastMethod);
    const settings = statements.settings.get();
    return json(res, 200, { intervalHours: Number(settings.interval_hours), amountMl: Number(settings.amount_ml), feedingType: settings.feeding_type, breastMethod:settings.breast_method, formulaBrand: settings.formula_brand, formulaStage: Number(settings.formula_stage), summary: summary(req) });
  }
  json(res, 404, { error: '接口不存在' });
}

const audioTypes = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav' };

function serveAudio(req, res, filePath, contentType, size) {
  const headers = { 'Content-Type': contentType, 'Accept-Ranges': 'bytes' };
  const match = req.method === 'GET' && req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  if (match && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (start >= size || end < start) {
      res.writeHead(416, { ...headers, 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, {
      ...headers,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${size}`,
    });
    return createReadStream(filePath, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...headers, 'Content-Length': size });
  if (req.method === 'HEAD') return res.end();
  return createReadStream(filePath).pipe(res);
}

function serveStatic(req, res, url) {
  let pathname = url.pathname === '/' ? '/index.html' : url.pathname;
  pathname = normalize(pathname).replace(/^([.][.][/\\])+/, '');
  const filePath = resolve(publicDir, `.${pathname}`);
  if (!filePath.startsWith(`${publicDir}/`) || !existsSync(filePath)) return json(res, 404, { error: '页面不存在' });
  const file = statSync(filePath);
  if (!file.isFile()) return json(res, 404, { error: '页面不存在' });
  const extension = extname(filePath);
  if (Object.hasOwn(audioTypes, extension)) return serveAudio(req, res, filePath, audioTypes[extension], file.size);
  const contentTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
  res.writeHead(200, { 'Content-Type': contentTypes[extension] || 'application/octet-stream' });
  if (req.method === 'HEAD') return res.end();
  createReadStream(filePath).pipe(res);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else if (req.method === 'GET' || req.method === 'HEAD') serveStatic(req, res, url);
    else json(res, 405, { error: '请求方法不支持' });
  } catch (error) {
    console.error(error);
    json(res, error.status || 500, { error: error.status ? error.message : '服务器出错了，请稍后重试' });
  }
});

server.listen(port, '0.0.0.0', () => console.log(`BabyCare running on http://localhost:${server.address().port}`));

function shutdown() { server.close(() => { db.close(); process.exit(0); }); }
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

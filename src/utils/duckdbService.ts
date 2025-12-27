import * as duckdb from '@duckdb/duckdb-wasm';
import {
  createHospitalAData,
  createHospitalBData,
} from './dataGenerator';

let db: duckdb.AsyncDuckDB | null = null;
let conn: duckdb.AsyncDuckDBConnection | null = null;
let dataLoaded = false;

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
}

export interface TableSchema {
  tableName: string;
  columns: ColumnInfo[];
}

export interface ColumnInfo {
  name: string;
  type: string;
}

export interface SemanticLayerView {
  name: string;
  sql: string;
}

export async function initializeDuckDB(): Promise<void> {
  if (db) return;

  const JSDELIVR_BUNDLES = duckdb.getJsDelivrBundles();

  const bundle = await duckdb.selectBundle(JSDELIVR_BUNDLES);

  const worker_url = URL.createObjectURL(
    new Blob([`importScripts("${bundle.mainWorker!}");`], { type: 'text/javascript' })
  );

  const worker = new Worker(worker_url);
  const logger = new duckdb.ConsoleLogger();
  db = new duckdb.AsyncDuckDB(logger, worker);
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(worker_url);

  conn = await db.connect();
}

export async function loadData(): Promise<void> {
  if (!conn) throw new Error('DuckDB not initialized');
  if (dataLoaded) return;

  const hospitalA = createHospitalAData();
  const hospitalB = createHospitalBData();

  await conn.query('CREATE SCHEMA IF NOT EXISTS hospital_a');
  await conn.query('CREATE SCHEMA IF NOT EXISTS hospital_b');

  await loadTableFromArray(conn, 'hospital_a.patients', hospitalA.patients);
  await loadTableFromArray(conn, 'hospital_a.visits', hospitalA.visits);
  await loadTableFromArray(conn, 'hospital_a.labs', hospitalA.labs);
  await loadTableFromArray(conn, 'hospital_a.departments', hospitalA.departments);

  await loadTableFromArray(conn, 'hospital_b.patients', hospitalB.patients);
  await loadTableFromArray(conn, 'hospital_b.encounters', hospitalB.encounters);
  await loadTableFromArray(conn, 'hospital_b.laboratory', hospitalB.laboratory);
  await loadTableFromArray(conn, 'hospital_b.departments', hospitalB.departments);

  dataLoaded = true;
}

async function loadTableFromArray(
  connection: duckdb.AsyncDuckDBConnection,
  tableName: string,
  data: object[]
): Promise<void> {
  if (data.length === 0) return;

  const firstRow = data[0] as Record<string, unknown>;
  const columns = Object.keys(firstRow);
  const columnDefs = columns.map((col) => {
    const sampleValue = firstRow[col];
    let type = 'VARCHAR';
    if (typeof sampleValue === 'number') {
      type = Number.isInteger(sampleValue) ? 'INTEGER' : 'DOUBLE';
    }
    return `"${col}" ${type}`;
  }).join(', ');

  await connection.query(`CREATE OR REPLACE TABLE ${tableName} (${columnDefs})`);

  const batchSize = 100;
  for (let i = 0; i < data.length; i += batchSize) {
    const batch = data.slice(i, i + batchSize);
    const values = batch.map((row) => {
      const rowRecord = row as Record<string, unknown>;
      const rowValues = columns.map((col) => {
        const val = rowRecord[col];
        if (val === null || val === undefined) return 'NULL';
        if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
        return String(val);
      });
      return `(${rowValues.join(', ')})`;
    }).join(', ');

    await connection.query(`INSERT INTO ${tableName} VALUES ${values}`);
  }
}

const defaultSemanticLayerViews: SemanticLayerView[] = [
  {
    name: 'unified_patients',
    sql: `SELECT
  'Hospital_A' as source_system,
  "患者番号" as patient_id,
  "氏名" as patient_name,
  CAST(substr("生年月日", 1, 4) || '-' || substr("生年月日", 5, 2) || '-' || substr("生年月日", 7, 2) AS DATE) as birth_date,
  CASE
    WHEN "性別コード" = 'M' THEN 'Male'
    WHEN "性別コード" = 'F' THEN 'Female'
  END as gender,
  CAST("登録日" AS DATE) as registration_date,
  EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM CAST(substr("生年月日", 1, 4) || '-' || substr("生年月日", 5, 2) || '-' || substr("生年月日", 7, 2) AS DATE)) as age
FROM hospital_a.patients

UNION ALL

SELECT
  'Hospital_B' as source_system,
  patient_id,
  full_name as patient_name,
  CAST(date_of_birth AS DATE) as birth_date,
  gender,
  CAST(registration_date AS DATE) as registration_date,
  EXTRACT(YEAR FROM CURRENT_DATE) - EXTRACT(YEAR FROM CAST(date_of_birth AS DATE)) as age
FROM hospital_b.patients`
  },
  {
    name: 'unified_encounters',
    sql: `SELECT
  'Hospital_A' as source_system,
  "受診ID" as encounter_id,
  "患者番号" as patient_id,
  CAST("来院日時" AS TIMESTAMP) as encounter_datetime,
  d."診療科名" as department_name,
  "主訴" as chief_complaint,
  "収縮期血圧" as systolic_bp,
  "拡張期血圧" as diastolic_bp,
  NULL as temperature,
  NULL as heart_rate,
  "診療費" / 150.0 as total_charge_usd
FROM hospital_a.visits v
LEFT JOIN hospital_a.departments d ON v."診療科" = d."診療科コード"

UNION ALL

SELECT
  'Hospital_B' as source_system,
  encounter_id,
  patient_id,
  CAST(encounter_datetime AS TIMESTAMP) as encounter_datetime,
  d.dept_name as department_name,
  chief_complaint,
  systolic_bp,
  diastolic_bp,
  temperature_celsius as temperature,
  heart_rate,
  total_charge_usd
FROM hospital_b.encounters e
LEFT JOIN hospital_b.departments d ON e.department_code = d.dept_code`
  },
  {
    name: 'unified_labs',
    sql: `SELECT
  'Hospital_A' as source_system,
  "検査番号" as lab_id,
  "患者番号" as patient_id,
  CAST(substr("検査日", 1, 4) || '-' || substr("検査日", 5, 2) || '-' || substr("検査日", 7, 2) AS DATE) as lab_date,
  "WBC" / 1000.0 as wbc_10e9_per_l,
  "RBC" / 100.0 as rbc_10e12_per_l,
  "HGB" * 10 as hemoglobin_g_per_l,
  "HbA1c" as hba1c_percent,
  CASE
    WHEN "HbA1c" < 5.7 THEN 'Normal'
    WHEN "HbA1c" < 6.5 THEN 'Prediabetes'
    ELSE 'Diabetes'
  END as diabetes_risk
FROM hospital_a.labs

UNION ALL

SELECT
  'Hospital_B' as source_system,
  lab_id,
  patient_id,
  CAST(lab_datetime AS DATE) as lab_date,
  white_blood_cells as wbc_10e9_per_l,
  red_blood_cells as rbc_10e12_per_l,
  hemoglobin as hemoglobin_g_per_l,
  hba1c_percent,
  CASE
    WHEN hba1c_percent < 5.7 THEN 'Normal'
    WHEN hba1c_percent < 6.5 THEN 'Prediabetes'
    ELSE 'Diabetes'
  END as diabetes_risk
FROM hospital_b.laboratory`
  }
];

let currentSemanticLayerViews: SemanticLayerView[] = [...defaultSemanticLayerViews];

export function getSemanticLayerViews(): SemanticLayerView[] {
  return currentSemanticLayerViews;
}

export function getDefaultSemanticLayerViews(): SemanticLayerView[] {
  return defaultSemanticLayerViews;
}

export async function createSemanticLayer(): Promise<void> {
  if (!conn) throw new Error('DuckDB not initialized');

  for (const view of currentSemanticLayerViews) {
    await conn.query(`CREATE OR REPLACE VIEW ${view.name} AS ${view.sql}`);
  }
}

export async function updateSemanticLayerView(name: string, sql: string): Promise<void> {
  if (!conn) throw new Error('DuckDB not initialized');

  await conn.query(`CREATE OR REPLACE VIEW ${name} AS ${sql}`);

  const viewIndex = currentSemanticLayerViews.findIndex(v => v.name === name);
  if (viewIndex >= 0) {
    currentSemanticLayerViews[viewIndex] = { name, sql };
  } else {
    currentSemanticLayerViews.push({ name, sql });
  }
}

export async function getTableSchema(schemaName: string): Promise<TableSchema[]> {
  if (!conn) throw new Error('DuckDB not initialized');

  const tablesResult = await executeQuery(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = '${schemaName}'
  `);

  const schemas: TableSchema[] = [];

  for (const row of tablesResult.rows) {
    const tableName = String(row.table_name);
    const columnsResult = await executeQuery(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = '${schemaName}' AND table_name = '${tableName}'
      ORDER BY ordinal_position
    `);

    schemas.push({
      tableName: `${schemaName}.${tableName}`,
      columns: columnsResult.rows.map(col => ({
        name: String(col.column_name),
        type: String(col.data_type)
      }))
    });
  }

  return schemas;
}

export async function addColumn(tableName: string, columnName: string, columnType: string): Promise<void> {
  if (!conn) throw new Error('DuckDB not initialized');
  await conn.query(`ALTER TABLE ${tableName} ADD COLUMN "${columnName}" ${columnType}`);
}

export async function dropColumn(tableName: string, columnName: string): Promise<void> {
  if (!conn) throw new Error('DuckDB not initialized');
  await conn.query(`ALTER TABLE ${tableName} DROP COLUMN "${columnName}"`);
}

function convertBigIntToNumber(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return Number(value);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return value;
}

export async function executeQuery(sql: string): Promise<QueryResult> {
  if (!conn) throw new Error('DuckDB not initialized');

  const result = await conn.query(sql);
  const columns = result.schema.fields.map((f) => f.name);
  const rows: Record<string, unknown>[] = [];

  for (let i = 0; i < result.numRows; i++) {
    const row: Record<string, unknown> = {};
    for (const col of columns) {
      const colData = result.getChild(col);
      if (colData) {
        row[col] = convertBigIntToNumber(colData.get(i));
      }
    }
    rows.push(row);
  }

  return { columns, rows };
}

export interface AnalysisQuery {
  id: string;
  name: string;
  description: string;
  sql: string;
}

const defaultAnalysisQueries: AnalysisQuery[] = [
  {
    id: 'totalPatients',
    name: '統合患者数',
    description: '両病院の患者総数',
    sql: 'SELECT COUNT(DISTINCT patient_id) as total_patients FROM unified_patients'
  },
  {
    id: 'totalEncounters',
    name: '統合診療件数',
    description: '両病院の診療件数総数',
    sql: 'SELECT COUNT(*) as total_encounters FROM unified_encounters'
  },
  {
    id: 'avgChargePerVisit',
    name: '平均診療費',
    description: '診療1件あたりの平均費用(USD)',
    sql: 'SELECT ROUND(AVG(total_charge_usd), 2) as avg_charge FROM unified_encounters WHERE total_charge_usd IS NOT NULL'
  },
  {
    id: 'hypertensionRate',
    name: '高血圧率',
    description: '高血圧(収縮期>=140または拡張期>=90)の割合',
    sql: `SELECT ROUND(COUNT(CASE WHEN systolic_bp >= 140 OR diastolic_bp >= 90 THEN 1 END) * 100.0 / COUNT(*), 1) as hypertension_rate FROM unified_encounters WHERE systolic_bp IS NOT NULL`
  },
  {
    id: 'patientsByHospital',
    name: '病院別患者数',
    description: '各病院の患者数',
    sql: 'SELECT source_system, COUNT(*) as patient_count FROM unified_patients GROUP BY source_system'
  },
  {
    id: 'ageDistribution',
    name: '年齢分布',
    description: '病院別・年齢層別の患者数',
    sql: `SELECT
  source_system,
  CASE
    WHEN age < 20 THEN '0-19'
    WHEN age < 40 THEN '20-39'
    WHEN age < 60 THEN '40-59'
    WHEN age < 80 THEN '60-79'
    ELSE '80+'
  END as age_group,
  COUNT(*) as count
FROM unified_patients
GROUP BY source_system, age_group
ORDER BY source_system, age_group`
  },
  {
    id: 'departmentAnalysis',
    name: '診療科別分析',
    description: '診療科ごとの診療件数、平均費用、平均血圧',
    sql: `SELECT
  source_system,
  department_name,
  COUNT(*) as visit_count,
  ROUND(AVG(total_charge_usd), 2) as avg_charge,
  ROUND(AVG(systolic_bp), 1) as avg_systolic_bp
FROM unified_encounters
WHERE department_name IS NOT NULL
GROUP BY source_system, department_name
ORDER BY visit_count DESC`
  },
  {
    id: 'diabetesDistribution',
    name: '糖尿病リスク分布',
    description: '病院別の糖尿病リスク分布',
    sql: `SELECT
  source_system,
  diabetes_risk,
  COUNT(*) as patient_count,
  ROUND(AVG(hba1c_percent), 2) as avg_hba1c
FROM unified_labs
WHERE hba1c_percent IS NOT NULL
GROUP BY source_system, diabetes_risk
ORDER BY source_system, diabetes_risk`
  },
  {
    id: 'monthlyTrends',
    name: '月別診療推移',
    description: '月ごとの診療件数推移',
    sql: `SELECT
  source_system,
  DATE_TRUNC('month', encounter_datetime) as month,
  COUNT(*) as encounter_count,
  ROUND(AVG(systolic_bp), 1) as avg_systolic_bp,
  ROUND(AVG(total_charge_usd), 2) as avg_charge
FROM unified_encounters
WHERE encounter_datetime IS NOT NULL
GROUP BY source_system, month
ORDER BY month`
  },
  {
    id: 'diabetesSummary',
    name: '糖尿病リスクサマリー',
    description: '全体の糖尿病リスク分布',
    sql: `SELECT diabetes_risk, COUNT(*) as count
FROM unified_labs
WHERE diabetes_risk IS NOT NULL
GROUP BY diabetes_risk`
  },
  {
    id: 'bpByDepartment',
    name: '診療科別血圧',
    description: '診療科ごとの平均収縮期血圧',
    sql: `SELECT department_name, ROUND(AVG(systolic_bp), 1) as avg_bp
FROM unified_encounters
WHERE department_name IS NOT NULL AND systolic_bp IS NOT NULL
GROUP BY department_name
ORDER BY avg_bp DESC`
  }
];

let currentAnalysisQueries: AnalysisQuery[] = [...defaultAnalysisQueries];

export function getAnalysisQueries(): AnalysisQuery[] {
  return currentAnalysisQueries;
}

export function getDefaultAnalysisQueries(): AnalysisQuery[] {
  return defaultAnalysisQueries;
}

export function updateAnalysisQuery(id: string, updates: Partial<AnalysisQuery>): void {
  const index = currentAnalysisQueries.findIndex(q => q.id === id);
  if (index >= 0) {
    currentAnalysisQueries[index] = { ...currentAnalysisQueries[index], ...updates };
  }
}

export function addAnalysisQuery(query: AnalysisQuery): void {
  currentAnalysisQueries.push(query);
}

export function deleteAnalysisQuery(id: string): void {
  currentAnalysisQueries = currentAnalysisQueries.filter(q => q.id !== id);
}

export async function getMetric(metricId: string): Promise<QueryResult> {
  const query = currentAnalysisQueries.find(q => q.id === metricId);
  if (!query) throw new Error(`Metric ${metricId} not found`);
  return executeQuery(query.sql);
}

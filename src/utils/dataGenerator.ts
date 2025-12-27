// Data generation utilities for Hospital A and Hospital B

// Seed-based random number generator for reproducibility
class SeededRandom {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  next(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }

  randInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  randFloat(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }

  choice<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

const rng = new SeededRandom(42);

// Hospital A Data Types (Japanese column names)
export interface PatientA {
  患者番号: string;
  氏名: string;
  生年月日: string;
  性別コード: string;
  登録日: string;
}

export interface VisitA {
  受診ID: string;
  患者番号: string;
  来院日時: string;
  診療科: string;
  主訴: string;
  収縮期血圧: number;
  拡張期血圧: number;
  診療費: number;
}

export interface LabA {
  検査番号: string;
  患者番号: string;
  検査日: string;
  WBC: number;
  RBC: number;
  HGB: number;
  HbA1c: number;
}

export interface DepartmentA {
  診療科コード: string;
  診療科名: string;
}

// Hospital B Data Types (English column names)
export interface PatientB {
  patient_id: string;
  full_name: string;
  date_of_birth: string;
  gender: string;
  registration_date: string;
}

export interface EncounterB {
  encounter_id: string;
  patient_id: string;
  encounter_datetime: string;
  department_code: string;
  chief_complaint: string;
  systolic_bp: number;
  diastolic_bp: number;
  temperature_celsius: number;
  heart_rate: number;
  total_charge_usd: number;
}

export interface LaboratoryB {
  lab_id: string;
  patient_id: string;
  lab_datetime: string;
  test_type: string;
  white_blood_cells: number;
  red_blood_cells: number;
  hemoglobin: number;
  glucose_mmol: number;
  hba1c_percent: number;
}

export interface DepartmentB {
  dept_code: string;
  dept_name: string;
}

function padZero(num: number, length: number): string {
  return String(num).padStart(length, '0');
}

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

function formatDateYYYYMMDD(date: Date): string {
  return `${date.getFullYear()}${padZero(date.getMonth() + 1, 2)}${padZero(date.getDate(), 2)}`;
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function createHospitalAData(): {
  patients: PatientA[];
  visits: VisitA[];
  labs: LabA[];
  departments: DepartmentA[];
} {
  const patients: PatientA[] = [];
  const visits: VisitA[] = [];
  const labs: LabA[] = [];

  // Generate 200 patients
  for (let i = 1; i <= 200; i++) {
    const birthYear = 1950 + (i % 50);
    const birthMonth = 1 + (i % 12);
    const birthDay = 1 + (i % 28);
    const birthDate = new Date(birthYear, birthMonth - 1, birthDay);
    const regDate = addDays(new Date(2020, 0, 1), rng.randInt(0, 1460));

    patients.push({
      患者番号: `A${padZero(i, 5)}`,
      氏名: `患者A_${i}`,
      生年月日: formatDateYYYYMMDD(birthDate),
      性別コード: rng.choice(['M', 'F']),
      登録日: formatDate(regDate),
    });
  }

  // Generate 1000 visits
  const chiefComplaints = ['頭痛', '発熱', '腹痛', '咳', 'めまい'];
  const deptCodes = ['01', '02', '03', '04', '05'];

  for (let i = 1; i <= 1000; i++) {
    const visitDate = addDays(new Date(2023, 0, 1), rng.randInt(0, 730));

    visits.push({
      受診ID: `V${padZero(i, 6)}`,
      患者番号: rng.choice(patients).患者番号,
      来院日時: `${formatDate(visitDate)} ${padZero(rng.randInt(8, 17), 2)}:${padZero(rng.randInt(0, 59), 2)}:00`,
      診療科: rng.choice(deptCodes),
      主訴: rng.choice(chiefComplaints),
      収縮期血圧: rng.randInt(90, 160),
      拡張期血圧: rng.randInt(60, 100),
      診療費: rng.randInt(3000, 50000),
    });
  }

  // Generate 800 lab results
  for (let i = 1; i <= 800; i++) {
    const labDate = addDays(new Date(2023, 0, 1), rng.randInt(0, 730));

    labs.push({
      検査番号: `L${padZero(i, 6)}`,
      患者番号: rng.choice(patients).患者番号,
      検査日: formatDateYYYYMMDD(labDate),
      WBC: Math.round(rng.randFloat(4000, 12000)),
      RBC: Math.round(rng.randFloat(400, 550)),
      HGB: Math.round(rng.randFloat(12, 18) * 10) / 10,
      HbA1c: Math.round(rng.randFloat(4.5, 10.0) * 10) / 10,
    });
  }

  const departments: DepartmentA[] = [
    { 診療科コード: '01', 診療科名: '内科' },
    { 診療科コード: '02', 診療科名: '外科' },
    { 診療科コード: '03', 診療科名: '小児科' },
    { 診療科コード: '04', 診療科名: '整形外科' },
    { 診療科コード: '05', 診療科名: '皮膚科' },
  ];

  return { patients, visits, labs, departments };
}

export function createHospitalBData(): {
  patients: PatientB[];
  encounters: EncounterB[];
  laboratory: LaboratoryB[];
  departments: DepartmentB[];
} {
  const patients: PatientB[] = [];
  const encounters: EncounterB[] = [];
  const laboratory: LaboratoryB[] = [];

  // Generate 250 patients
  for (let i = 1; i <= 250; i++) {
    const birthYear = 1950 + (i % 50);
    const birthMonth = 1 + (i % 12);
    const birthDay = 1 + (i % 28);
    const birthDate = new Date(birthYear, birthMonth - 1, birthDay);
    const regDate = addDays(new Date(2020, 0, 1), rng.randInt(0, 1460));

    patients.push({
      patient_id: `B-${padZero(i, 6)}`,
      full_name: `Patient_B_${i}`,
      date_of_birth: formatDate(birthDate),
      gender: rng.choice(['Male', 'Female']),
      registration_date: formatDate(regDate),
    });
  }

  // Generate 1200 encounters
  const chiefComplaints = ['Headache', 'Fever', 'Abdominal pain', 'Cough', 'Dizziness'];
  const deptCodes = ['INT', 'SUR', 'PED', 'ORT', 'DER'];

  for (let i = 1; i <= 1200; i++) {
    const encounterDate = addDays(new Date(2023, 0, 1), rng.randInt(0, 730));

    encounters.push({
      encounter_id: `ENC${padZero(i, 8)}`,
      patient_id: rng.choice(patients).patient_id,
      encounter_datetime: encounterDate.toISOString(),
      department_code: rng.choice(deptCodes),
      chief_complaint: rng.choice(chiefComplaints),
      systolic_bp: rng.randInt(90, 160),
      diastolic_bp: rng.randInt(60, 100),
      temperature_celsius: Math.round(rng.randFloat(36.0, 39.5) * 10) / 10,
      heart_rate: rng.randInt(60, 100),
      total_charge_usd: Math.round(rng.randFloat(50, 800) * 100) / 100,
    });
  }

  // Generate 900 lab results
  const testTypes = ['CBC', 'Chemistry', 'Glucose'];

  for (let i = 1; i <= 900; i++) {
    const labDate = addDays(new Date(2023, 0, 1), rng.randInt(0, 730));

    laboratory.push({
      lab_id: `LAB${padZero(i, 8)}`,
      patient_id: rng.choice(patients).patient_id,
      lab_datetime: labDate.toISOString(),
      test_type: rng.choice(testTypes),
      white_blood_cells: Math.round(rng.randFloat(4.0, 12.0) * 10) / 10,
      red_blood_cells: Math.round(rng.randFloat(4.0, 5.5) * 10) / 10,
      hemoglobin: Math.round(rng.randFloat(120, 180)),
      glucose_mmol: Math.round(rng.randFloat(4.0, 12.0) * 10) / 10,
      hba1c_percent: Math.round(rng.randFloat(4.5, 10.0) * 10) / 10,
    });
  }

  const departments: DepartmentB[] = [
    { dept_code: 'INT', dept_name: 'Internal Medicine' },
    { dept_code: 'SUR', dept_name: 'Surgery' },
    { dept_code: 'PED', dept_name: 'Pediatrics' },
    { dept_code: 'ORT', dept_name: 'Orthopedics' },
    { dept_code: 'DER', dept_name: 'Dermatology' },
  ];

  return { patients, encounters, laboratory, departments };
}

// Data structure comparison
export const dataComparison = [
  { item: '患者ID形式', hospitalA: 'A00001', hospitalB: 'B-000001' },
  { item: 'カラム名', hospitalA: '日本語', hospitalB: '英語' },
  { item: '日付形式', hospitalA: 'YYYYMMDD', hospitalB: 'datetime' },
  { item: '性別表記', hospitalA: 'M/F', hospitalB: 'Male/Female' },
  { item: '診療科コード', hospitalA: '01,02,03...', hospitalB: 'INT,SUR,PED...' },
  { item: '血圧単位', hospitalA: 'mmHg(個別)', hospitalB: 'mmHg(個別)' },
  { item: '検査値単位', hospitalA: '従来単位', hospitalB: '国際単位' },
  { item: '料金通貨', hospitalA: '円', hospitalB: 'USD' },
];

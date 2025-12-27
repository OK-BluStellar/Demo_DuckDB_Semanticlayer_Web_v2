# 医療データ統合デモ v2 マニュアル

## 概要

このアプリケーションは、DuckDB-WASMとセマンティックレイヤーを活用して、異なる医療システム（病院Aと病院B）のデータを統合し、一元的な分析を可能にするデモアプリケーションです。

**デモURL**: https://semanticlayer-demo-app-2vfryq2p.devinapps.com

## 技術スタック

- **DuckDB-WASM**: ブラウザ内で動作するSQLデータベースエンジン
- **React + TypeScript**: フロントエンドフレームワーク
- **Vite**: ビルドツール
- **Tailwind CSS**: スタイリング
- **Recharts**: チャートライブラリ

## 機能一覧

アプリケーションは3つの主要なタブで構成されています：

1. **DB構造** - データベース構造の表示と変更
2. **セマンティックレイヤー** - 統合ビューの表示と編集
3. **解析** - データ分析ダッシュボードとクエリ管理

---

## 1. DB構造タブ

![DB構造タブ](docs/images/db_structure_tab.png)

### 機能説明

このタブでは、病院Aと病院Bのデータベース構造の違いを確認し、テーブルのカラムを追加・削除することができます。

### データ構造の違い

| 項目 | 病院A | 病院B |
|------|-------|-------|
| 患者ID形式 | A00001 | B-000001 |
| カラム名 | 日本語 | 英語 |
| 日付形式 | YYYYMMDD | datetime |
| 性別表記 | M/F | Male/Female |
| 診療科コード | 01,02,03... | INT,SUR,PED... |
| 検査値単位 | 従来単位 | 国際単位 |
| 料金通貨 | 円 | USD |

### 病院Aのテーブル

- **hospital_a.patients** - 患者マスタ（患者番号、氏名、生年月日、性別コード、登録日）
- **hospital_a.visits** - 診療記録（受診ID、患者番号、来院日時、診療科、主訴、血圧、診療費）
- **hospital_a.labs** - 検査結果（検査番号、患者番号、検査日、WBC、RBC、HGB、HbA1c）
- **hospital_a.departments** - 診療科マスタ（診療科コード、診療科名）

### 病院Bのテーブル

- **hospital_b.patients** - 患者マスタ（patient_id, full_name, date_of_birth, gender, registration_date）
- **hospital_b.encounters** - 診療記録（encounter_id, patient_id, encounter_datetime, department_code, chief_complaint, systolic_bp, diastolic_bp, temperature_celsius, heart_rate, total_charge_usd）
- **hospital_b.laboratory** - 検査結果（lab_id, patient_id, lab_datetime, test_type, white_blood_cells, red_blood_cells, hemoglobin, glucose_mmol, hba1c_percent）
- **hospital_b.departments** - 診療科マスタ（dept_code, dept_name）

### 操作方法

#### カラムの削除
各テーブルのカラム一覧にある削除ボタン（ゴミ箱アイコン）をクリックすると、そのカラムを削除できます。

#### カラムの追加
1. 「カラムを追加」セクションでテーブルを選択
2. カラム名を入力
3. データ型を選択（VARCHAR, INTEGER, DOUBLE, DATE, TIMESTAMP, BOOLEAN）
4. 「追加」ボタンをクリック

---

## 2. セマンティックレイヤータブ

![セマンティックレイヤータブ](docs/images/semantic_layer_tab.png)

### 機能説明

このタブでは、病院Aと病院Bの異なるデータ構造を統合するセマンティックレイヤー（統合ビュー）を表示・編集できます。

### セマンティックレイヤーの利点

1. **データの違いを吸収**
   - 日本語/英語のカラム名の統一
   - 日付形式の標準化
   - 単位の変換（円→USD、検査値の国際単位化）

2. **統一されたビジネスロジック**
   - 糖尿病リスクの判定基準を統一
   - 高血圧の定義を標準化
   - 年齢計算ロジックの一元化

3. **簡単なクエリ**
   - 複雑なJOINやUNIONを隠蔽
   - ビジネス用語でのアクセス
   - 再利用可能なメトリクス

### 統合ビュー

#### unified_patients（統合患者ビュー）
両病院の患者データを統合し、以下のカラムを提供：
- source_system（データソース）
- patient_id（患者ID）
- patient_name（患者名）
- birth_date（生年月日）
- gender（性別）
- registration_date（登録日）
- age（年齢）

#### unified_encounters（統合診療ビュー）
両病院の診療データを統合し、以下のカラムを提供：
- source_system（データソース）
- encounter_id（診療ID）
- patient_id（患者ID）
- encounter_datetime（診療日時）
- department_name（診療科名）
- chief_complaint（主訴）
- systolic_bp（収縮期血圧）
- diastolic_bp（拡張期血圧）
- temperature（体温）
- heart_rate（心拍数）
- total_charge_usd（診療費USD）

#### unified_labs（統合検査ビュー）
両病院の検査データを統合し、以下のカラムを提供：
- source_system（データソース）
- lab_id（検査ID）
- patient_id（患者ID）
- lab_date（検査日）
- wbc_10e9_per_l（白血球数）
- rbc_10e12_per_l（赤血球数）
- hemoglobin_g_per_l（ヘモグロビン）
- hba1c_percent（HbA1c）
- diabetes_risk（糖尿病リスク）

### 操作方法

各ビューの「編集」ボタンをクリックすると、SQLを直接編集できます。編集後、「保存」ボタンで変更を適用します。

---

## 3. 解析タブ

![解析タブ](docs/images/analysis_tab.png)

### 機能説明

このタブでは、統合されたデータを使用した分析ダッシュボードを表示し、解析クエリの管理やカスタムSQLの実行ができます。

### 統合メトリクス

ダッシュボード上部に表示される主要指標：

- **統合患者数** - 両病院の患者総数
- **統合診療件数** - 両病院の診療件数総数
- **平均診療費** - 診療1件あたりの平均費用（USD）
- **高血圧率** - 高血圧（収縮期>=140または拡張期>=90）の割合

### チャート

1. **病院別患者数** - 各病院の患者数を棒グラフで表示
2. **年齢分布の比較** - 病院別・年齢層別の患者数を比較
3. **月別診療件数の推移** - 月ごとの診療件数を折れ線グラフで表示
4. **糖尿病リスク分布** - 全体の糖尿病リスク分布を円グラフで表示
5. **診療科別平均血圧** - 診療科ごとの平均収縮期血圧を棒グラフで表示
6. **病院別糖尿病リスク分布** - 各病院の糖尿病リスク分布を円グラフで表示

### 診療科別統計テーブル

診療科ごとの詳細統計を表形式で表示：
- 病院名
- 診療科名
- 診療件数
- 平均診療費（USD）
- 平均収縮期血圧

### 解析クエリ管理

#### 既存クエリの編集
各クエリの編集ボタン（鉛筆アイコン）をクリックして、クエリ名、説明、SQLを編集できます。

#### クエリの削除
各クエリの削除ボタン（ゴミ箱アイコン）をクリックして、クエリを削除できます。

#### 新規クエリの追加
「新規クエリ追加」ボタンをクリックして、新しい解析クエリを追加できます。

### カスタムSQLクエリ

任意のSQLクエリを入力して実行できます。統合ビュー（unified_patients, unified_encounters, unified_labs）に対してクエリを実行できます。

**使用例**:
```sql
SELECT * FROM unified_patients LIMIT 10
```

---

## ローカル環境での実行

### 前提条件

- Node.js 18以上
- npm

### インストールと起動

```bash
# リポジトリをクローン
git clone https://github.com/OK-BluStellar/Demo_DuckDB_Semanticlayer_Web_v2.git
cd Demo_DuckDB_Semanticlayer_Web_v2

# 依存関係をインストール
npm install

# 開発サーバーを起動
npm run dev
```

ブラウザで http://localhost:5173 にアクセスしてください。

### ビルド

```bash
npm run build
```

ビルド結果は `dist` フォルダに出力されます。

---

## 注意事項

- データはブラウザのメモリ内で管理されるため、ページをリロードするとデータはリセットされます
- セマンティックレイヤーの変更は現在のセッション内でのみ有効です
- 大量のデータを扱う場合、ブラウザのメモリ使用量に注意してください

---

## トラブルシューティング

### 「Table already exists」エラーが発生する場合
ブラウザのキャッシュをクリアするか、シークレットモードで開いてください。

### チャートが表示されない場合
ページをリロードしてDuckDBの初期化を待ってください。

### クエリ実行時にエラーが発生する場合
SQLの構文を確認してください。統合ビュー名（unified_patients, unified_encounters, unified_labs）が正しいか確認してください。

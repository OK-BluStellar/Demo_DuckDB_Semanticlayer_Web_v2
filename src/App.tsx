import { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Database, Activity, Users, DollarSign, Heart, AlertTriangle, CheckCircle, Settings, Layers, BarChart2, Plus, Trash2, Save, RefreshCw, Play, PieChart as PieChartIcon, ExternalLink } from 'lucide-react';
import {
  initializeDuckDB,
  loadData,
  createSemanticLayer,
  getMetric,
  executeQuery,
  getTableSchema,
  addColumn,
  dropColumn,
  getSemanticLayerViews,
  updateSemanticLayerView,
  getAnalysisQueries,
  updateAnalysisQuery,
  addAnalysisQuery,
  deleteAnalysisQuery,
  TableSchema,
  SemanticLayerView,
  AnalysisQuery,
  QueryResult,
} from './utils/duckdbService';
import { dataComparison } from './utils/dataGenerator';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];
const HOSPITAL_COLORS = { Hospital_A: '#1f77b4', Hospital_B: '#ff7f0e' };

type TabType = 'db-structure' | 'semantic-layer' | 'analysis' | 'superset';

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}

function MetricCard({ title, value, icon, color }: MetricCardProps) {
  return (
    <div className={`bg-white rounded-lg shadow-md p-6 border-l-4 ${color}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-500 text-sm font-medium">{title}</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">{value}</p>
        </div>
        <div className="text-gray-400">{icon}</div>
      </div>
    </div>
  );
}

function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<string>('初期化中...');
  const [activeTab, setActiveTab] = useState<TabType>('analysis');

  const [totalPatients, setTotalPatients] = useState<number>(0);
  const [totalEncounters, setTotalEncounters] = useState<number>(0);
  const [avgCharge, setAvgCharge] = useState<number>(0);
  const [hypertensionRate, setHypertensionRate] = useState<number>(0);

  const [patientsByHospital, setPatientsByHospital] = useState<Record<string, unknown>[]>([]);
  const [ageDistribution, setAgeDistribution] = useState<Record<string, unknown>[]>([]);
  const [departmentAnalysis, setDepartmentAnalysis] = useState<Record<string, unknown>[]>([]);
  const [diabetesDistribution, setDiabetesDistribution] = useState<Record<string, unknown>[]>([]);
  const [monthlyTrends, setMonthlyTrends] = useState<Record<string, unknown>[]>([]);
  const [diabetesSummary, setDiabetesSummary] = useState<Record<string, unknown>[]>([]);
  const [bpByDepartment, setBpByDepartment] = useState<Record<string, unknown>[]>([]);

  const [hospitalASchema, setHospitalASchema] = useState<TableSchema[]>([]);
  const [hospitalBSchema, setHospitalBSchema] = useState<TableSchema[]>([]);
  const [newColumnName, setNewColumnName] = useState<string>('');
  const [newColumnType, setNewColumnType] = useState<string>('VARCHAR');
  const [selectedTable, setSelectedTable] = useState<string>('');

  const [semanticViews, setSemanticViews] = useState<SemanticLayerView[]>([]);
  const [editingView, setEditingView] = useState<string | null>(null);
  const [editingSql, setEditingSql] = useState<string>('');
  const [viewError, setViewError] = useState<string | null>(null);

  const [analysisQueries, setAnalysisQueries] = useState<AnalysisQuery[]>([]);
  const [editingQuery, setEditingQuery] = useState<string | null>(null);
  const [editingQueryData, setEditingQueryData] = useState<AnalysisQuery | null>(null);
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [customSql, setCustomSql] = useState<string>('');
  const [supersetUrl, setSupersetUrl] = useState<string>('');

  useEffect(() => {
    async function initialize() {
      try {
        setStep('DuckDBを初期化中...');
        await initializeDuckDB();

        setStep('データを生成・ロード中...');
        await loadData();

        setStep('セマンティックレイヤーを構築中...');
        await createSemanticLayer();

        setStep('スキーマ情報を取得中...');
        await loadSchemas();

        setStep('メトリクスを取得中...');
        await loadMetrics();

        setSemanticViews(getSemanticLayerViews());
        setAnalysisQueries(getAnalysisQueries());

        setLoading(false);
      } catch (err) {
        console.error('Initialization error:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
        setLoading(false);
      }
    }

    initialize();
  }, []);

  async function loadSchemas() {
    const schemaA = await getTableSchema('hospital_a');
    const schemaB = await getTableSchema('hospital_b');
    setHospitalASchema(schemaA);
    setHospitalBSchema(schemaB);
  }

  async function loadMetrics() {
    try {
      const patientsResult = await getMetric('totalPatients');
      setTotalPatients(Number(patientsResult.rows[0]?.total_patients) || 0);

      const encountersResult = await getMetric('totalEncounters');
      setTotalEncounters(Number(encountersResult.rows[0]?.total_encounters) || 0);

      const chargeResult = await getMetric('avgChargePerVisit');
      setAvgCharge(Number(chargeResult.rows[0]?.avg_charge) || 0);

      const hypertensionResult = await getMetric('hypertensionRate');
      setHypertensionRate(Number(hypertensionResult.rows[0]?.hypertension_rate) || 0);

      const patientsByHospitalResult = await getMetric('patientsByHospital');
      setPatientsByHospital(patientsByHospitalResult.rows);

      const ageDistResult = await getMetric('ageDistribution');
      setAgeDistribution(transformAgeDistribution(ageDistResult.rows));

      const deptResult = await getMetric('departmentAnalysis');
      setDepartmentAnalysis(deptResult.rows);

      const diabetesResult = await getMetric('diabetesDistribution');
      setDiabetesDistribution(diabetesResult.rows);

      const trendsResult = await getMetric('monthlyTrends');
      setMonthlyTrends(transformMonthlyTrends(trendsResult.rows));

      const diabetesSummaryResult = await getMetric('diabetesSummary');
      setDiabetesSummary(diabetesSummaryResult.rows);

      const bpResult = await getMetric('bpByDepartment');
      setBpByDepartment(bpResult.rows);
    } catch (err) {
      console.error('Error loading metrics:', err);
    }
  }

  function transformAgeDistribution(data: Record<string, unknown>[]): Record<string, unknown>[] {
    const grouped: Record<string, Record<string, unknown>> = {};
    for (const row of data) {
      const ageGroup = String(row.age_group);
      if (!grouped[ageGroup]) {
        grouped[ageGroup] = { age_group: ageGroup };
      }
      grouped[ageGroup][String(row.source_system)] = Number(row.count);
    }
    return Object.values(grouped).sort((a, b) => {
      const order = ['0-19', '20-39', '40-59', '60-79', '80+'];
      return order.indexOf(String(a.age_group)) - order.indexOf(String(b.age_group));
    });
  }

  function transformMonthlyTrends(data: Record<string, unknown>[]): Record<string, unknown>[] {
    const grouped: Record<string, Record<string, unknown>> = {};
    for (const row of data) {
      const month = String(row.month).substring(0, 7);
      if (!grouped[month]) {
        grouped[month] = { month };
      }
      grouped[month][String(row.source_system)] = Number(row.encounter_count);
    }
    return Object.values(grouped).sort((a, b) => String(a.month).localeCompare(String(b.month)));
  }

  async function handleAddColumn() {
    if (!selectedTable || !newColumnName || !newColumnType) return;
    try {
      await addColumn(selectedTable, newColumnName, newColumnType);
      await loadSchemas();
      setNewColumnName('');
      setNewColumnType('VARCHAR');
    } catch (err) {
      alert(`エラー: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  }

  async function handleDropColumn(tableName: string, columnName: string) {
    if (!confirm(`カラム "${columnName}" を削除しますか？`)) return;
    try {
      await dropColumn(tableName, columnName);
      await loadSchemas();
    } catch (err) {
      alert(`エラー: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  }

  async function handleSaveView() {
    if (!editingView || !editingSql) return;
    setViewError(null);
    try {
      await updateSemanticLayerView(editingView, editingSql);
      setSemanticViews(getSemanticLayerViews());
      setEditingView(null);
      setEditingSql('');
      await loadMetrics();
    } catch (err) {
      setViewError(err instanceof Error ? err.message : 'Unknown error');
    }
  }

  function handleEditView(view: SemanticLayerView) {
    setEditingView(view.name);
    setEditingSql(view.sql);
    setViewError(null);
  }

  function handleEditQuery(query: AnalysisQuery) {
    setEditingQuery(query.id);
    setEditingQueryData({ ...query });
    setQueryError(null);
    setQueryResult(null);
  }

  function handleSaveQuery() {
    if (!editingQuery || !editingQueryData) return;
    updateAnalysisQuery(editingQuery, editingQueryData);
    setAnalysisQueries(getAnalysisQueries());
    setEditingQuery(null);
    setEditingQueryData(null);
  }

  function handleAddQuery() {
    const newId = `custom_${Date.now()}`;
    const newQuery: AnalysisQuery = {
      id: newId,
      name: '新規クエリ',
      description: '説明を入力してください',
      sql: 'SELECT * FROM unified_patients LIMIT 10'
    };
    addAnalysisQuery(newQuery);
    setAnalysisQueries(getAnalysisQueries());
    handleEditQuery(newQuery);
  }

  function handleDeleteQuery(id: string) {
    if (!confirm('このクエリを削除しますか？')) return;
    deleteAnalysisQuery(id);
    setAnalysisQueries(getAnalysisQueries());
  }

  async function handleRunQuery(sql: string) {
    setQueryError(null);
    try {
      const result = await executeQuery(sql);
      setQueryResult(result);
    } catch (err) {
      setQueryError(err instanceof Error ? err.message : 'Unknown error');
      setQueryResult(null);
    }
  }

  async function handleRunCustomQuery() {
    if (!customSql.trim()) return;
    await handleRunQuery(customSql);
  }

  async function handleRefreshMetrics() {
    try {
      await loadMetrics();
    } catch (err) {
      console.error('Error refreshing metrics:', err);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full">
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mb-4"></div>
            <h2 className="text-xl font-semibold text-gray-800 mb-2">読み込み中...</h2>
            <p className="text-gray-600">{step}</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full">
          <div className="flex flex-col items-center text-red-600">
            <AlertTriangle size={48} className="mb-4" />
            <h2 className="text-xl font-semibold mb-2">エラーが発生しました</h2>
            <p className="text-gray-600 text-center">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-gradient-to-r from-blue-600 to-blue-800 text-white py-6 px-8 shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3">
            <Database size={32} />
            <div>
              <h1 className="text-2xl font-bold">医療データ統合デモ v2</h1>
              <p className="text-blue-200">DuckDB + セマンティックレイヤーの活用（編集機能付き）</p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-8 py-4">
        <div className="flex gap-2 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('db-structure')}
            className={`flex items-center gap-2 px-4 py-2 font-medium rounded-t-lg ${
              activeTab === 'db-structure'
                ? 'bg-white text-blue-600 border-t border-l border-r border-gray-200'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Settings size={18} />
            DB構造
          </button>
          <button
            onClick={() => setActiveTab('semantic-layer')}
            className={`flex items-center gap-2 px-4 py-2 font-medium rounded-t-lg ${
              activeTab === 'semantic-layer'
                ? 'bg-white text-blue-600 border-t border-l border-r border-gray-200'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Layers size={18} />
            セマンティックレイヤー
          </button>
                  <button
                    onClick={() => setActiveTab('analysis')}
                    className={`flex items-center gap-2 px-4 py-2 font-medium rounded-t-lg ${
                      activeTab === 'analysis'
                        ? 'bg-white text-blue-600 border-t border-l border-r border-gray-200'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <BarChart2 size={18} />
                    解析
                  </button>
                  <button
                    onClick={() => setActiveTab('superset')}
                    className={`flex items-center gap-2 px-4 py-2 font-medium rounded-t-lg ${
                      activeTab === 'superset'
                        ? 'bg-white text-blue-600 border-t border-l border-r border-gray-200'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <PieChartIcon size={18} />
                    Superset可視化
                  </button>
                </div>
      </div>

      <main className="max-w-7xl mx-auto px-8 py-4">
        {activeTab === 'db-structure' && (
          <div className="space-y-6">
            <section>
              <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                <AlertTriangle className="text-yellow-500" size={24} />
                データ構造の違い
              </h2>
              <div className="bg-white rounded-lg shadow-md overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">項目</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">病院A</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">病院B</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {dataComparison.map((row, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{row.item}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-blue-600">{row.hospitalA}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-orange-600">{row.hospitalB}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section>
                <h2 className="text-xl font-bold text-gray-800 mb-4 text-blue-600">病院A スキーマ</h2>
                {hospitalASchema.map((table) => (
                  <div key={table.tableName} className="bg-white rounded-lg shadow-md p-4 mb-4">
                    <h3 className="font-semibold text-gray-800 mb-2">{table.tableName}</h3>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-1">カラム名</th>
                          <th className="text-left py-1">型</th>
                          <th className="text-left py-1">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {table.columns.map((col) => (
                          <tr key={col.name} className="border-b border-gray-100">
                            <td className="py-1">{col.name}</td>
                            <td className="py-1 text-gray-500">{col.type}</td>
                            <td className="py-1">
                              <button
                                onClick={() => handleDropColumn(table.tableName, col.name)}
                                className="text-red-500 hover:text-red-700"
                                title="カラムを削除"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </section>

              <section>
                <h2 className="text-xl font-bold text-gray-800 mb-4 text-orange-600">病院B スキーマ</h2>
                {hospitalBSchema.map((table) => (
                  <div key={table.tableName} className="bg-white rounded-lg shadow-md p-4 mb-4">
                    <h3 className="font-semibold text-gray-800 mb-2">{table.tableName}</h3>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-1">カラム名</th>
                          <th className="text-left py-1">型</th>
                          <th className="text-left py-1">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {table.columns.map((col) => (
                          <tr key={col.name} className="border-b border-gray-100">
                            <td className="py-1">{col.name}</td>
                            <td className="py-1 text-gray-500">{col.type}</td>
                            <td className="py-1">
                              <button
                                onClick={() => handleDropColumn(table.tableName, col.name)}
                                className="text-red-500 hover:text-red-700"
                                title="カラムを削除"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </section>
            </div>

            <section className="bg-white rounded-lg shadow-md p-6">
              <h3 className="font-semibold text-gray-800 mb-4">カラムを追加</h3>
              <div className="flex gap-4 items-end flex-wrap">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">テーブル</label>
                  <select
                    value={selectedTable}
                    onChange={(e) => setSelectedTable(e.target.value)}
                    className="border rounded px-3 py-2"
                  >
                    <option value="">選択してください</option>
                    {[...hospitalASchema, ...hospitalBSchema].map((t) => (
                      <option key={t.tableName} value={t.tableName}>{t.tableName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">カラム名</label>
                  <input
                    type="text"
                    value={newColumnName}
                    onChange={(e) => setNewColumnName(e.target.value)}
                    className="border rounded px-3 py-2"
                    placeholder="new_column"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">型</label>
                  <select
                    value={newColumnType}
                    onChange={(e) => setNewColumnType(e.target.value)}
                    className="border rounded px-3 py-2"
                  >
                    <option value="VARCHAR">VARCHAR</option>
                    <option value="INTEGER">INTEGER</option>
                    <option value="DOUBLE">DOUBLE</option>
                    <option value="DATE">DATE</option>
                    <option value="TIMESTAMP">TIMESTAMP</option>
                    <option value="BOOLEAN">BOOLEAN</option>
                  </select>
                </div>
                <button
                  onClick={handleAddColumn}
                  disabled={!selectedTable || !newColumnName}
                  className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400 flex items-center gap-2"
                >
                  <Plus size={18} />
                  追加
                </button>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'semantic-layer' && (
          <div className="space-y-6">
            <section className="mb-8">
              <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                <CheckCircle className="text-green-500" size={24} />
                セマンティックレイヤーによる統合
              </h2>
              <div className="bg-green-50 border-l-4 border-green-400 p-4 rounded mb-6">
                <ul className="text-green-800 space-y-1">
                  <li>統一ビュー（unified_patients, unified_encounters, unified_labs）を作成</li>
                  <li>日本語/英語のカラム名を統一</li>
                  <li>日付形式を標準化</li>
                  <li>単位を変換（円→USD、検査値の国際単位化）</li>
                  <li>糖尿病リスクの判定基準を統一</li>
                </ul>
              </div>
            </section>

            {semanticViews.map((view) => (
              <section key={view.name} className="bg-white rounded-lg shadow-md p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-semibold text-gray-800 text-lg">{view.name}</h3>
                  {editingView !== view.name && (
                    <button
                      onClick={() => handleEditView(view)}
                      className="text-blue-600 hover:text-blue-800 flex items-center gap-1"
                    >
                      <Settings size={16} />
                      編集
                    </button>
                  )}
                </div>
                {editingView === view.name ? (
                  <div>
                    <textarea
                      value={editingSql}
                      onChange={(e) => setEditingSql(e.target.value)}
                      className="w-full h-64 font-mono text-sm border rounded p-3 bg-gray-50"
                    />
                    {viewError && (
                      <div className="text-red-600 text-sm mt-2 p-2 bg-red-50 rounded">
                        {viewError}
                      </div>
                    )}
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={handleSaveView}
                        className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                      >
                        <Save size={16} />
                        保存
                      </button>
                      <button
                        onClick={() => {
                          setEditingView(null);
                          setEditingSql('');
                          setViewError(null);
                        }}
                        className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
                      >
                        キャンセル
                      </button>
                    </div>
                  </div>
                ) : (
                  <pre className="bg-gray-50 p-4 rounded text-sm overflow-x-auto font-mono">
                    {view.sql}
                  </pre>
                )}
              </section>
            ))}
          </div>
        )}

        {activeTab === 'analysis' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-800">解析ダッシュボード</h2>
              <button
                onClick={handleRefreshMetrics}
                className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"
              >
                <RefreshCw size={16} />
                メトリクス更新
              </button>
            </div>

            <section className="mb-8">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">統合メトリクス</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <MetricCard
                  title="統合患者数"
                  value={totalPatients.toLocaleString() + '人'}
                  icon={<Users size={32} />}
                  color="border-blue-500"
                />
                <MetricCard
                  title="統合診療件数"
                  value={totalEncounters.toLocaleString() + '件'}
                  icon={<Activity size={32} />}
                  color="border-green-500"
                />
                <MetricCard
                  title="平均診療費"
                  value={'$' + avgCharge.toFixed(2)}
                  icon={<DollarSign size={32} />}
                  color="border-yellow-500"
                />
                <MetricCard
                  title="高血圧率"
                  value={hypertensionRate.toFixed(1) + '%'}
                  icon={<Heart size={32} />}
                  color="border-red-500"
                />
              </div>
            </section>

            <section className="mb-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">病院別患者数</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={patientsByHospital}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="source_system" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="patient_count" name="患者数">
                      {patientsByHospital.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={HOSPITAL_COLORS[entry.source_system as keyof typeof HOSPITAL_COLORS] || COLORS[index]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">統合データ：年齢分布の比較</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={ageDistribution}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="age_group" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Hospital_A" name="病院A" fill="#1f77b4" />
                    <Bar dataKey="Hospital_B" name="病院B" fill="#ff7f0e" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="mb-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">月別診療件数の推移</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={monthlyTrends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="Hospital_A" name="病院A" stroke="#1f77b4" strokeWidth={2} />
                    <Line type="monotone" dataKey="Hospital_B" name="病院B" stroke="#ff7f0e" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">糖尿病リスク分布（全体）</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={diabetesSummary}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      fill="#8884d8"
                      paddingAngle={5}
                      dataKey="count"
                      nameKey="diabetes_risk"
                      label={({ diabetes_risk, percent }) => `${diabetes_risk}: ${(percent * 100).toFixed(0)}%`}
                    >
                      {diabetesSummary.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="mb-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">診療科別平均血圧</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={bpByDepartment} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="department_name" type="category" width={100} />
                    <Tooltip />
                    <Bar dataKey="avg_bp" name="平均収縮期血圧" fill="#2ca02c" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">病院別糖尿病リスク分布</h3>
                <div className="grid grid-cols-2 gap-4">
                  {['Hospital_A', 'Hospital_B'].map((hospital) => {
                    const hospitalData = diabetesDistribution.filter(
                      (d) => d.source_system === hospital
                    );
                    return (
                      <div key={hospital}>
                        <p className="text-center text-sm font-medium text-gray-600 mb-2">
                          {hospital === 'Hospital_A' ? '病院A' : '病院B'}
                        </p>
                        <ResponsiveContainer width="100%" height={150}>
                          <PieChart>
                            <Pie
                              data={hospitalData}
                              cx="50%"
                              cy="50%"
                              innerRadius={30}
                              outerRadius={50}
                              fill="#8884d8"
                              dataKey="patient_count"
                              nameKey="diabetes_risk"
                            >
                              {hospitalData.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">診療科別統計</h3>
              <div className="bg-white rounded-lg shadow-md overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">病院</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">診療科</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">診療件数</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">平均診療費(USD)</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">平均収縮期血圧</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {departmentAnalysis.slice(0, 10).map((row, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span
                            className={`px-2 py-1 rounded text-white text-xs ${
                              row.source_system === 'Hospital_A' ? 'bg-blue-500' : 'bg-orange-500'
                            }`}
                          >
                            {row.source_system === 'Hospital_A' ? '病院A' : '病院B'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{String(row.department_name)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{Number(row.visit_count).toLocaleString()}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${Number(row.avg_charge).toFixed(2)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{Number(row.avg_systolic_bp).toFixed(1)} mmHg</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-800">解析クエリ管理</h3>
                <button
                  onClick={handleAddQuery}
                  className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                >
                  <Plus size={16} />
                  新規クエリ追加
                </button>
              </div>
              <div className="space-y-4">
                {analysisQueries.map((query) => (
                  <div key={query.id} className="bg-white rounded-lg shadow-md p-4">
                    {editingQuery === query.id && editingQueryData ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm text-gray-600 mb-1">クエリ名</label>
                            <input
                              type="text"
                              value={editingQueryData.name}
                              onChange={(e) => setEditingQueryData({ ...editingQueryData, name: e.target.value })}
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-600 mb-1">説明</label>
                            <input
                              type="text"
                              value={editingQueryData.description}
                              onChange={(e) => setEditingQueryData({ ...editingQueryData, description: e.target.value })}
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm text-gray-600 mb-1">SQL</label>
                          <textarea
                            value={editingQueryData.sql}
                            onChange={(e) => setEditingQueryData({ ...editingQueryData, sql: e.target.value })}
                            className="w-full h-32 font-mono text-sm border rounded p-3 bg-gray-50"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={handleSaveQuery}
                            className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
                          >
                            <Save size={16} />
                            保存
                          </button>
                          <button
                            onClick={() => handleRunQuery(editingQueryData.sql)}
                            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 flex items-center gap-2"
                          >
                            <Play size={16} />
                            実行
                          </button>
                          <button
                            onClick={() => {
                              setEditingQuery(null);
                              setEditingQueryData(null);
                              setQueryResult(null);
                              setQueryError(null);
                            }}
                            className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
                          >
                            キャンセル
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-semibold text-gray-800">{query.name}</h4>
                          <p className="text-sm text-gray-500">{query.description}</p>
                          <pre className="mt-2 text-xs bg-gray-50 p-2 rounded overflow-x-auto">{query.sql}</pre>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEditQuery(query)}
                            className="text-blue-600 hover:text-blue-800"
                            title="編集"
                          >
                            <Settings size={18} />
                          </button>
                          <button
                            onClick={() => handleDeleteQuery(query.id)}
                            className="text-red-600 hover:text-red-800"
                            title="削除"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="mb-8">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">カスタムSQLクエリ</h3>
              <div className="bg-white rounded-lg shadow-md p-6">
                <textarea
                  value={customSql}
                  onChange={(e) => setCustomSql(e.target.value)}
                  placeholder="SELECT * FROM unified_patients LIMIT 10"
                  className="w-full h-32 font-mono text-sm border rounded p-3 bg-gray-50 mb-4"
                />
                <button
                  onClick={handleRunCustomQuery}
                  disabled={!customSql.trim()}
                  className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400 flex items-center gap-2"
                >
                  <Play size={16} />
                  クエリ実行
                </button>
              </div>
            </section>

            {queryError && (
              <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded mb-4">
                <p className="text-red-800">{queryError}</p>
              </div>
            )}

            {queryResult && (
              <section className="mb-8">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">クエリ結果</h3>
                <div className="bg-white rounded-lg shadow-md overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          {queryResult.columns.map((col) => (
                            <th key={col} className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {queryResult.rows.slice(0, 100).map((row, idx) => (
                          <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            {queryResult.columns.map((col) => (
                              <td key={col} className="px-4 py-2 text-sm text-gray-900">
                                {String(row[col] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {queryResult.rows.length > 100 && (
                    <div className="p-2 text-center text-sm text-gray-500 bg-gray-50">
                      {queryResult.rows.length}件中100件を表示
                    </div>
                  )}
                </div>
              </section>
            )}

            <section className="mb-8">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">セマンティックレイヤーの利点</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h4 className="font-semibold text-blue-600 mb-2">1. データの違いを吸収</h4>
                  <ul className="text-gray-600 text-sm space-y-1">
                    <li>・日本語/英語のカラム名の統一</li>
                    <li>・日付形式の標準化</li>
                    <li>・単位の変換（円→USD、検査値の国際単位化）</li>
                  </ul>
                </div>
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h4 className="font-semibold text-green-600 mb-2">2. 統一されたビジネスロジック</h4>
                  <ul className="text-gray-600 text-sm space-y-1">
                    <li>・糖尿病リスクの判定基準を統一</li>
                    <li>・高血圧の定義を標準化</li>
                    <li>・年齢計算ロジックの一元化</li>
                  </ul>
                </div>
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h4 className="font-semibold text-purple-600 mb-2">3. 簡単なクエリ</h4>
                  <ul className="text-gray-600 text-sm space-y-1">
                    <li>・複雑なJOINやUNIONを隠蔽</li>
                    <li>・ビジネス用語でのアクセス</li>
                    <li>・再利用可能なメトリクス</li>
                  </ul>
                </div>
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h4 className="font-semibold text-orange-600 mb-2">4. スケーラビリティ</h4>
                  <ul className="text-gray-600 text-sm space-y-1">
                    <li>・新しい病院の追加が容易</li>
                    <li>・メトリクス定義の一元管理</li>
                    <li>・データソースの変更に柔軟に対応</li>
                  </ul>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'superset' && (
          <div className="space-y-6">
            <section className="mb-8">
              <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                <PieChartIcon className="text-purple-500" size={24} />
                Apache Superset 可視化
              </h2>
              <div className="bg-purple-50 border-l-4 border-purple-400 p-4 rounded mb-6">
                <p className="text-purple-800">
                  Apache Supersetは、データ探索と可視化のためのオープンソースBIツールです。
                  DuckDBのデータをSupersetダッシュボードで可視化できます。
                </p>
              </div>
            </section>

            <section className="bg-white rounded-lg shadow-md p-6 mb-6">
              <h3 className="font-semibold text-gray-800 mb-4">Supersetダッシュボード埋め込み</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Superset埋め込みURL</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={supersetUrl}
                      onChange={(e) => setSupersetUrl(e.target.value)}
                      placeholder="https://your-superset-instance.com/superset/dashboard/1/?standalone=true"
                      className="flex-1 border rounded px-3 py-2"
                    />
                    {supersetUrl && (
                      <a
                        href={supersetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 flex items-center gap-2"
                      >
                        <ExternalLink size={16} />
                        新しいタブで開く
                      </a>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Supersetダッシュボードの埋め込みURLを入力してください（?standalone=trueパラメータ推奨）
                  </p>
                </div>

                {supersetUrl ? (
                  <div className="border rounded-lg overflow-hidden">
                    <iframe
                      src={supersetUrl}
                      title="Apache Superset Dashboard"
                      className="w-full h-[600px] border-0"
                      sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                    />
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center">
                    <PieChartIcon className="mx-auto text-gray-400 mb-4" size={48} />
                    <p className="text-gray-500 mb-2">Superset埋め込みURLを入力すると、ここにダッシュボードが表示されます</p>
                    <p className="text-sm text-gray-400">ローカル環境: http://localhost:8088</p>
                  </div>
                )}
              </div>
            </section>

            <section className="bg-white rounded-lg shadow-md p-6 mb-6">
              <h3 className="font-semibold text-gray-800 mb-4">Supersetローカル環境セットアップ</h3>
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded">
                  <h4 className="font-medium text-gray-700 mb-2">1. Docker Composeでの起動</h4>
                  <pre className="bg-gray-800 text-green-400 p-3 rounded text-sm overflow-x-auto">
{`# Apache Supersetをクローン
git clone https://github.com/apache/superset.git
cd superset

# Docker Composeで起動
docker compose -f docker-compose-non-dev.yml up -d

# ブラウザでアクセス: http://localhost:8088
# デフォルト認証: admin / admin`}
                  </pre>
                </div>

                <div className="bg-gray-50 p-4 rounded">
                  <h4 className="font-medium text-gray-700 mb-2">2. DuckDBデータベース接続設定</h4>
                  <pre className="bg-gray-800 text-green-400 p-3 rounded text-sm overflow-x-auto">
{`# SupersetでDuckDBを使用するには、duckdb-engineをインストール
pip install duckdb-engine

# SQLAlchemy URI形式:
duckdb:///path/to/your/database.duckdb

# または、メモリ内データベース:
duckdb:///:memory:`}
                  </pre>
                </div>

                <div className="bg-gray-50 p-4 rounded">
                  <h4 className="font-medium text-gray-700 mb-2">3. ダッシュボード埋め込み設定</h4>
                  <pre className="bg-gray-800 text-green-400 p-3 rounded text-sm overflow-x-auto">
{`# superset_config.pyに以下を追加
PUBLIC_ROLE_LIKE = "Gamma"
ENABLE_CORS = True
CORS_OPTIONS = {
    'supports_credentials': True,
    'allow_headers': ['*'],
    'resources': ['*'],
    'origins': ['http://localhost:5173', 'https://your-app.com']
}

# ダッシュボードURLに?standalone=trueを追加して埋め込み`}
                  </pre>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Supersetの主な機能</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h4 className="font-semibold text-purple-600 mb-2">豊富なチャートタイプ</h4>
                  <ul className="text-gray-600 text-sm space-y-1">
                    <li>・棒グラフ、折れ線グラフ、円グラフ</li>
                    <li>・ヒートマップ、ツリーマップ</li>
                    <li>・地理空間可視化</li>
                    <li>・ピボットテーブル</li>
                  </ul>
                </div>
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h4 className="font-semibold text-blue-600 mb-2">SQLラボ</h4>
                  <ul className="text-gray-600 text-sm space-y-1">
                    <li>・インタラクティブなSQLエディタ</li>
                    <li>・クエリ結果の即時可視化</li>
                    <li>・クエリ履歴と保存</li>
                    <li>・データセット作成</li>
                  </ul>
                </div>
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h4 className="font-semibold text-green-600 mb-2">ダッシュボード</h4>
                  <ul className="text-gray-600 text-sm space-y-1">
                    <li>・ドラッグ&ドロップレイアウト</li>
                    <li>・フィルター連携</li>
                    <li>・自動更新</li>
                    <li>・埋め込み・共有</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="bg-white rounded-lg shadow-md p-6">
              <h3 className="font-semibold text-gray-800 mb-4">DuckDBとSupersetの連携メリット</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-blue-50 p-4 rounded">
                  <h4 className="font-medium text-blue-700 mb-2">高速なクエリ実行</h4>
                  <p className="text-sm text-gray-600">
                    DuckDBの列指向ストレージとベクトル化実行エンジンにより、
                    大規模データセットでも高速な分析クエリが可能です。
                  </p>
                </div>
                <div className="bg-green-50 p-4 rounded">
                  <h4 className="font-medium text-green-700 mb-2">セマンティックレイヤー活用</h4>
                  <p className="text-sm text-gray-600">
                    本デモで構築したセマンティックレイヤー（統合ビュー）を
                    Supersetから直接参照し、一貫性のある分析が可能です。
                  </p>
                </div>
                <div className="bg-purple-50 p-4 rounded">
                  <h4 className="font-medium text-purple-700 mb-2">ゼロコピーデータアクセス</h4>
                  <p className="text-sm text-gray-600">
                    DuckDBはParquet、CSV、JSONなど多様なフォーマットを
                    直接クエリでき、データ移動なしで分析できます。
                  </p>
                </div>
                <div className="bg-orange-50 p-4 rounded">
                  <h4 className="font-medium text-orange-700 mb-2">スケーラブルな可視化</h4>
                  <p className="text-sm text-gray-600">
                    Supersetの豊富なチャートライブラリと
                    DuckDBの高速処理を組み合わせ、大規模データの可視化が可能です。
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        <footer className="text-center text-gray-500 text-sm py-8">
          <p>DuckDB-WASM + React + TypeScript で構築</p>
          <p className="mt-1">セマンティックレイヤーにより、異なる医療システムのデータを統合し、一元的な分析が可能になりました</p>
        </footer>
      </main>
    </div>
  );
}

export default App;

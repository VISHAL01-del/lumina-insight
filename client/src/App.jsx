import React, { useMemo, useState } from 'react';
import Uploader from './components/Uploader';
import ChartWrapper from './components/ChartWrapper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const STREAMLIT_URL =
  import.meta.env.VITE_STREAMLIT_URL ||
  (API_BASE_URL ? `${API_BASE_URL}/dashboard` : 'http://localhost:8503');

const LIBRARY_CATALOG = [
  {
    id: 'pandas',
    name: 'Pandas',
    accent: 'from-sky-500 to-cyan-400',
    description: 'Table-first summaries, previews, and descriptive statistics.',
    functions: [
      { id: 'describe', label: 'describe()' },
      { id: 'head', label: 'head()' },
      { id: 'missing', label: 'isnull().sum()' },
    ],
  },
  {
    id: 'numpy',
    name: 'NumPy',
    accent: 'from-emerald-500 to-lime-400',
    description: 'Numeric signals, averages, spread, and ranked comparisons.',
    functions: [
      { id: 'mean', label: 'mean()' },
      { id: 'std', label: 'std()' },
      { id: 'rank', label: 'rank numeric columns' },
    ],
  },
  {
    id: 'matplotlib',
    name: 'Matplotlib',
    accent: 'from-amber-500 to-orange-400',
    description: 'Classic report-style charts and presentation-friendly layouts.',
    functions: [
      { id: 'bar', label: 'bar()' },
      { id: 'axes', label: 'axes styling' },
      { id: 'annotate', label: 'annotate()' },
    ],
  },
  {
    id: 'seaborn',
    name: 'Seaborn',
    accent: 'from-fuchsia-500 to-pink-400',
    description: 'Pattern discovery, missing-value views, and distribution styling.',
    functions: [
      { id: 'heatmap', label: 'heatmap()' },
      { id: 'palette', label: 'palette()' },
      { id: 'distribution', label: 'distribution view' },
    ],
  },
  {
    id: 'plotly',
    name: 'Plotly',
    accent: 'from-indigo-500 to-violet-400',
    description: 'Dashboard-style ranking blocks and interactive-feeling exploration.',
    functions: [
      { id: 'compare', label: 'compare columns' },
      { id: 'cards', label: 'insight cards' },
      { id: 'explore', label: 'explorer layout' },
    ],
  },
];

const WINDOW_CONFIG = [
  { id: 'upload', label: 'Window 1', title: 'Upload' },
  { id: 'libraries', label: 'Window 2', title: 'Libraries' },
  { id: 'functions', label: 'Window 3', title: 'Functions' },
  { id: 'results', label: 'Window 4', title: 'Results' },
];

const windowClass =
  'rounded-[30px] border border-white/10 bg-slate-950/65 p-6 text-left shadow-2xl shadow-slate-950/25 backdrop-blur-xl';

function App() {
  const [analysisResult, setAnalysisResult] = useState(null);
  const [uploadMeta, setUploadMeta] = useState(null);
  const [selectedLibraries, setSelectedLibraries] = useState(['pandas', 'numpy']);
  const [selectedFunctions, setSelectedFunctions] = useState([
    'describe',
    'mean',
    'std',
    'bar',
  ]);

  const selectedLibraryObjects = useMemo(
    () => LIBRARY_CATALOG.filter((library) => selectedLibraries.includes(library.id)),
    [selectedLibraries]
  );

  const availableFunctions = useMemo(() => {
    const map = new Map();
    selectedLibraryObjects.forEach((library) => {
      library.functions.forEach((fn) => {
        map.set(fn.id, { ...fn, libraryId: library.id, libraryName: library.name });
      });
    });
    return Array.from(map.values());
  }, [selectedLibraryObjects]);

  const summaryStats = useMemo(() => {
    if (!analysisResult) {
      return [];
    }

    const missingValues = analysisResult.missing_values || {};
    const totalMissing = Object.values(missingValues).reduce(
      (sum, value) => sum + Number(value || 0),
      0
    );

    return [
      { label: 'Rows', value: analysisResult.rows ?? 0 },
      { label: 'Columns', value: analysisResult.columns?.length ?? 0 },
      { label: 'Preview Rows', value: analysisResult.preview?.length ?? 0 },
      { label: 'Missing Cells', value: totalMissing },
    ];
  }, [analysisResult]);

  const completedWindows = {
    upload: Boolean(analysisResult),
    libraries: Boolean(analysisResult && selectedLibraries.length),
    functions: Boolean(analysisResult && selectedFunctions.length),
    results: Boolean(analysisResult && selectedLibraries.length && selectedFunctions.length),
  };

  const activeDashboardUrl = uploadMeta?.dashboardUrl || STREAMLIT_URL;

  const handleUploadSuccess = ({ analysis, fileName, dashboard }) => {
    setAnalysisResult(analysis);
    setUploadMeta({
      fileName,
      dashboardUrl: dashboard?.dashboardUrl || STREAMLIT_URL,
      dashboardSessionId: dashboard?.sessionId || null,
      uploadedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  };

  const toggleLibrary = (libraryId) => {
    setSelectedLibraries((current) => {
      const next = current.includes(libraryId)
        ? current.filter((id) => id !== libraryId)
        : [...current, libraryId];

      if (!next.length) {
        return current;
      }

      return next;
    });
  };

  const toggleFunction = (functionId) => {
    setSelectedFunctions((current) =>
      current.includes(functionId)
        ? current.filter((id) => id !== functionId)
        : [...current, functionId]
    );
  };

  const resetFlow = () => {
    setAnalysisResult(null);
    setUploadMeta(null);
    setSelectedLibraries(['pandas', 'numpy']);
    setSelectedFunctions(['describe', 'mean', 'std', 'bar']);
  };

  return (
    <div className="min-h-screen bg-[#07111f] px-4 py-6 text-white md:px-8 md:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="rounded-[34px] border border-white/10 bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.16),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.18),_transparent_24%),linear-gradient(180deg,_rgba(15,23,42,0.94),_rgba(2,6,23,0.96))] p-6 md:p-8">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-3xl text-left">
              <span className="inline-flex rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.28em] text-cyan-200">
                Four Connected Windows
              </span>
              <h1 className="mt-4 text-4xl font-black tracking-tight text-white md:text-6xl">
                Multi-library analysis, but cleaner.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 md:text-base">
                This workspace is now arranged as four connected windows: upload, choose multiple
                Python libraries, choose multiple functions, then review a clean combined output.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={activeDashboardUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-5 py-3 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-400/15"
                >
                  Launch Python Dashboard
                </a>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-5 py-3 text-sm text-slate-300">
                  Streamlit at {activeDashboardUrl}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {WINDOW_CONFIG.map((window) => (
                <div
                  key={window.id}
                  className={`rounded-2xl border px-4 py-3 text-left ${
                    completedWindows[window.id]
                      ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-100'
                      : 'border-white/10 bg-white/[0.03] text-slate-300'
                  }`}
                >
                  <p className="text-[10px] uppercase tracking-[0.2em]">{window.label}</p>
                  <p className="mt-1 text-sm font-semibold">{window.title}</p>
                </div>
              ))}
            </div>
          </div>
        </header>

        <div className="mt-8 hidden items-center justify-center gap-4 lg:flex">
          {WINDOW_CONFIG.map((window, index) => (
            <React.Fragment key={window.id}>
              <div
                className={`h-2 w-28 rounded-full ${
                  completedWindows[window.id] ? 'bg-cyan-300' : 'bg-white/10'
                }`}
              />
              {index < WINDOW_CONFIG.length - 1 ? (
                <div className="h-[1px] w-10 bg-white/10" />
              ) : null}
            </React.Fragment>
          ))}
        </div>

        <section className="mt-8 grid gap-6 xl:grid-cols-2">
          <div className={windowClass}>
            <p className="text-xs uppercase tracking-[0.24em] text-cyan-300">Window 1</p>
            <Uploader onUploadSuccess={handleUploadSuccess} />
          </div>

          <div className={windowClass}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-emerald-300">Window 2</p>
                <h2 className="mt-2 text-3xl font-black text-white">Choose multiple libraries</h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">
                  Pick more than one library so the output blends multiple analysis styles at the
                  same time.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
                {selectedLibraries.length} selected
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {LIBRARY_CATALOG.map((library) => {
                const active = selectedLibraries.includes(library.id);
                return (
                  <button
                    key={library.id}
                    type="button"
                    onClick={() => toggleLibrary(library.id)}
                    disabled={!analysisResult}
                    className={`rounded-[24px] border p-5 text-left transition ${
                      !analysisResult
                        ? 'cursor-not-allowed border-white/10 bg-white/[0.02] text-slate-500'
                        : active
                          ? 'border-cyan-300/30 bg-white/[0.05] text-white'
                          : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className={`inline-flex rounded-full bg-gradient-to-r ${library.accent} px-3 py-1 text-xs font-bold uppercase tracking-[0.24em] text-slate-950`}>
                      {library.name}
                    </div>
                    <p className="mt-4 text-sm leading-7">{library.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={windowClass}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-fuchsia-300">Window 3</p>
                <h2 className="mt-2 text-3xl font-black text-white">Choose multiple functions</h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">
                  Mix functions from the libraries you selected. The final output will combine those
                  views into one connected workspace.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
                {selectedFunctions.length} active
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              {availableFunctions.map((fn) => {
                const active = selectedFunctions.includes(fn.id);
                return (
                  <button
                    key={fn.id}
                    type="button"
                    onClick={() => toggleFunction(fn.id)}
                    disabled={!analysisResult}
                    className={`rounded-full border px-4 py-3 text-sm font-semibold transition ${
                      !analysisResult
                        ? 'cursor-not-allowed border-white/10 bg-white/[0.02] text-slate-500'
                        : active
                          ? 'border-cyan-300/30 bg-cyan-400/10 text-cyan-100'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {fn.label}
                    <span className="ml-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                      {fn.libraryName}
                    </span>
                  </button>
                );
              })}
              {!availableFunctions.length && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-400">
                  Upload a dataset and choose at least one library to unlock functions.
                </div>
              )}
            </div>
          </div>

          <div className={windowClass}>
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-amber-300">Window 4</p>
                <h2 className="mt-2 text-3xl font-black text-white">Connected results workspace</h2>
                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">
                  This final window combines all selected libraries and functions into one cleaner,
                  linked page instead of a single messy chart.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a
                  href={activeDashboardUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/[0.08]"
                >
                  Open Streamlit with this dataset
                </a>
                <button
                  type="button"
                  onClick={resetFlow}
                  className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-400/15"
                >
                  Reset flow
                </button>
              </div>
            </div>

            {analysisResult ? (
              <div className="mt-6 space-y-6">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {summaryStats.map((item) => (
                    <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{item.label}</p>
                      <p className="mt-2 text-2xl font-black text-white">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
                  Dataset: {uploadMeta?.fileName || 'Uploaded file'}
                  {uploadMeta?.uploadedAt ? ` · prepared at ${uploadMeta.uploadedAt}` : ''}
                </div>

                <ChartWrapper
                  data={analysisResult}
                  libraries={selectedLibraries}
                  functions={selectedFunctions}
                  catalog={LIBRARY_CATALOG}
                />
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm leading-7 text-slate-400">
                Results will appear here after upload. Then your library and function choices will
                shape the final output window.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;

import React from 'react';

const sectionBase =
  'rounded-[28px] border border-white/10 bg-white/[0.03] p-5 text-left shadow-xl shadow-slate-950/20';

const accents = {
  pandas: '#38bdf8',
  numpy: '#84cc16',
  matplotlib: '#f59e0b',
  seaborn: '#ec4899',
  plotly: '#8b5cf6',
};

const formatNumber = (value) => {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '0';
  }

  if (Number.isInteger(value)) {
    return String(value);
  }

  return value.toFixed(2);
};

const getNumericEntries = (data) =>
  Object.entries(data?.summary || {})
    .filter(([, stats]) => stats && typeof stats.mean === 'number')
    .map(([column, stats]) => ({
      column,
      mean: Number(stats.mean),
      std: Number(stats.std || 0),
      min: Number(stats.min || 0),
      max: Number(stats.max || 0),
      count: Number(stats.count || 0),
    }))
    .sort((a, b) => b.mean - a.mean);

const getMissingEntries = (data) =>
  Object.entries(data?.missing_values || {})
    .map(([column, missing]) => ({
      column,
      missing: Number(missing || 0),
    }))
    .sort((a, b) => b.missing - a.missing);

const SectionTitle = ({ libraryName, title, functions }) => (
  <div className="mb-5">
    <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{libraryName}</p>
    <h3 className="mt-2 text-2xl font-black text-white">{title}</h3>
    <div className="mt-3 flex flex-wrap gap-2">
      {functions.map((fn) => (
        <span
          key={fn.id}
          className="rounded-full border border-white/10 bg-slate-950/50 px-3 py-1 text-xs text-slate-300"
        >
          {fn.label}
        </span>
      ))}
    </div>
  </div>
);

const Bars = ({ entries, color }) => {
  const max = Math.max(...entries.map((entry) => entry.mean), 1);

  return (
    <div className="space-y-4">
      {entries.map((entry) => (
        <div key={entry.column}>
          <div className="mb-2 flex items-center justify-between gap-4">
            <span className="truncate text-sm font-semibold text-slate-200">{entry.column}</span>
            <span className="text-sm text-slate-400">{formatNumber(entry.mean)}</span>
          </div>
          <div className="h-3 rounded-full bg-white/[0.06]">
            <div
              className="h-3 rounded-full"
              style={{
                width: `${Math.max((entry.mean / max) * 100, 6)}%`,
                background: `linear-gradient(90deg, ${color}, rgba(255,255,255,0.86))`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

const StatCards = ({ entries }) => (
  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
    {entries.map((entry) => (
      <div key={entry.column} className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
        <p className="truncate text-xs uppercase tracking-[0.2em] text-slate-400">{entry.column}</p>
        <p className="mt-2 text-2xl font-black text-white">{formatNumber(entry.mean)}</p>
        <p className="mt-1 text-xs text-slate-400">Std {formatNumber(entry.std)}</p>
      </div>
    ))}
  </div>
);

const MissingGrid = ({ entries, color }) => {
  const max = Math.max(...entries.map((entry) => entry.missing), 1);

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {entries.map((entry) => (
        <div
          key={entry.column}
          className="rounded-2xl border border-white/10 p-4"
          style={{
            background: `linear-gradient(135deg, ${color}22, rgba(15,23,42,0.6))`,
            boxShadow: `inset 0 0 0 1px ${color}20`,
          }}
        >
          <p className="truncate text-sm font-semibold text-white">{entry.column}</p>
          <div className="mt-3 h-2 rounded-full bg-white/10">
            <div
              className="h-2 rounded-full"
              style={{ width: `${Math.max((entry.missing / max) * 100, 6)}%`, backgroundColor: color }}
            />
          </div>
          <p className="mt-3 text-2xl font-black text-white">{entry.missing}</p>
          <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Missing values</p>
        </div>
      ))}
    </div>
  );
};

const RankingList = ({ entries, color }) => (
  <div className="space-y-3">
    {entries.map((entry, index) => (
      <div
        key={entry.column}
        className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-4"
      >
        <div className="flex items-center gap-4">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-black text-slate-950"
            style={{ backgroundColor: color }}
          >
            {index + 1}
          </div>
          <div>
            <p className="font-semibold text-white">{entry.column}</p>
            <p className="text-xs uppercase tracking-[0.16em] text-slate-400">
              mean {formatNumber(entry.mean)} · std {formatNumber(entry.std)}
            </p>
          </div>
        </div>
        <p className="text-sm text-slate-300">count {formatNumber(entry.count)}</p>
      </div>
    ))}
  </div>
);

const SimpleLine = ({ entries, color }) => {
  const width = 760;
  const height = 260;
  const padding = 40;
  const max = Math.max(...entries.map((entry) => entry.mean), 1);
  const min = Math.min(...entries.map((entry) => entry.mean), 0);
  const range = Math.max(max - min, 1);

  const points = entries.map((entry, index) => {
    const x =
      padding + (index * (width - padding * 2)) / Math.max(entries.length - 1, 1);
    const y = height - padding - ((entry.mean - min) / range) * (height - padding * 2);
    return { ...entry, x, y };
  });

  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/50 p-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto min-w-[700px] w-full">
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="4"
          points={points.map((point) => `${point.x},${point.y}`).join(' ')}
        />
        {points.map((point) => (
          <g key={point.column}>
            <circle cx={point.x} cy={point.y} r="6" fill={color} />
            <text x={point.x} y={point.y - 10} textAnchor="middle" fontSize="11" fill="#cbd5e1">
              {formatNumber(point.mean)}
            </text>
            <text x={point.x} y={height - 12} textAnchor="middle" fontSize="11" fill="#94a3b8">
              {point.column.length > 9 ? `${point.column.slice(0, 9)}...` : point.column}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

const PreviewTable = ({ columns, rows }) => (
  <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/50">
    <table className="min-w-full border-collapse text-left text-sm">
      <thead className="bg-white/[0.04] text-slate-300">
        <tr>
          {columns.map((column) => (
            <th key={column} className="px-4 py-3 font-semibold">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="border-t border-white/10">
            {columns.map((column) => (
              <td key={`${index}-${column}`} className="px-4 py-3 text-slate-200">
                {String(row[column] ?? '')}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const renderLibraryWindow = ({ library, functions, data, numericEntries, missingEntries }) => {
  const color = accents[library.id] || '#38bdf8';
  const preview = data?.preview || [];
  const columns = data?.columns || [];
  const activeIds = functions.map((fn) => fn.id);

  if (library.id === 'pandas') {
    return (
      <div className={sectionBase}>
        <SectionTitle libraryName="Pandas" title="Summary + preview window" functions={functions} />
        {activeIds.includes('describe') ? <StatCards entries={numericEntries.slice(0, 4)} /> : null}
        {activeIds.includes('head') ? (
          <div className="mt-5">
            <PreviewTable columns={columns.slice(0, 6)} rows={preview.slice(0, 5)} />
          </div>
        ) : null}
        {activeIds.includes('missing') ? (
          <div className="mt-5">
            <MissingGrid entries={missingEntries.slice(0, 6)} color={color} />
          </div>
        ) : null}
      </div>
    );
  }

  if (library.id === 'numpy') {
    return (
      <div className={sectionBase}>
        <SectionTitle libraryName="NumPy" title="Numeric signals window" functions={functions} />
        {activeIds.includes('mean') ? <Bars entries={numericEntries.slice(0, 8)} color={color} /> : null}
        {activeIds.includes('std') ? (
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {numericEntries.slice(0, 6).map((entry) => (
              <div key={entry.column} className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="truncate text-sm font-semibold text-white">{entry.column}</p>
                <p className="mt-2 text-2xl font-black text-white">{formatNumber(entry.std)}</p>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">standard deviation</p>
              </div>
            ))}
          </div>
        ) : null}
        {activeIds.includes('rank') ? (
          <div className="mt-5">
            <RankingList entries={numericEntries.slice(0, 6)} color={color} />
          </div>
        ) : null}
      </div>
    );
  }

  if (library.id === 'matplotlib') {
    return (
      <div className={sectionBase}>
        <SectionTitle libraryName="Matplotlib" title="Report chart window" functions={functions} />
        {(activeIds.includes('bar') || activeIds.includes('axes')) ? (
          <Bars entries={numericEntries.slice(0, 7)} color={color} />
        ) : null}
        {activeIds.includes('annotate') ? (
          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {numericEntries.slice(0, 6).map((entry) => (
              <div key={entry.column} className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="font-semibold text-white">{entry.column}</p>
                <div className="mt-3 flex items-center justify-between text-sm text-slate-300">
                  <span>Min {formatNumber(entry.min)}</span>
                  <span>Max {formatNumber(entry.max)}</span>
                </div>
                <div className="mt-3 h-3 rounded-full bg-white/10">
                  <div
                    className="h-3 rounded-full"
                    style={{
                      width: `${Math.max((entry.mean / Math.max(entry.max, 1)) * 100, 8)}%`,
                      backgroundColor: color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  if (library.id === 'seaborn') {
    return (
      <div className={sectionBase}>
        <SectionTitle libraryName="Seaborn" title="Pattern window" functions={functions} />
        {activeIds.includes('heatmap') ? <MissingGrid entries={missingEntries.slice(0, 10)} color={color} /> : null}
        {(activeIds.includes('palette') || activeIds.includes('distribution')) ? (
          <div className="mt-5">
            <SimpleLine entries={numericEntries.slice(0, 8)} color={color} />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={sectionBase}>
      <SectionTitle libraryName="Plotly" title="Explorer window" functions={functions} />
      {(activeIds.includes('compare') || activeIds.includes('explore')) ? (
        <RankingList entries={numericEntries.slice(0, 8)} color={color} />
      ) : null}
      {activeIds.includes('cards') ? (
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {numericEntries.slice(0, 3).map((entry) => (
            <div key={entry.column} className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{entry.column}</p>
              <p className="mt-2 text-3xl font-black text-white">{formatNumber(entry.mean)}</p>
              <p className="mt-1 text-sm text-slate-400">count {formatNumber(entry.count)}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};

const ChartWrapper = ({ data, libraries, functions, catalog }) => {
  const numericEntries = getNumericEntries(data);
  const missingEntries = getMissingEntries(data);

  if (!data) {
    return null;
  }

  if (!libraries.length) {
    return (
      <div className={sectionBase}>
        <p className="text-sm text-slate-300">Choose at least one library to generate output windows.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {libraries.map((libraryId) => {
        const library = catalog.find((item) => item.id === libraryId);
        if (!library) {
          return null;
        }

        const activeFunctions = library.functions.filter((fn) => functions.includes(fn.id));

        return renderLibraryWindow({
          library,
          functions: activeFunctions.length ? activeFunctions : library.functions.slice(0, 1),
          data,
          numericEntries,
          missingEntries,
        });
      })}
    </div>
  );
};

export default ChartWrapper;

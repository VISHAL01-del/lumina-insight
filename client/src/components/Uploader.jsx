import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { CheckCircle, Loader2, Upload } from 'lucide-react';
import { motion } from 'framer-motion';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const AUTO_OPEN_DASHBOARD_KEY = 'lumino:auto-open-dashboard';

const Uploader = ({ onUploadSuccess }) => {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [autoOpenDashboard, setAutoOpenDashboard] = useState(() => {
    if (typeof window === 'undefined') {
      return false;
    }

    return window.localStorage.getItem(AUTO_OPEN_DASHBOARD_KEY) === 'true';
  });

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.setItem(AUTO_OPEN_DASHBOARD_KEY, String(autoOpenDashboard));
  }, [autoOpenDashboard]);

  const handleDrag = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'dragenter' || event.type === 'dragover') {
      setDragActive(true);
    } else if (event.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    if (event.dataTransfer.files && event.dataTransfer.files[0]) {
      setFile(event.dataTransfer.files[0]);
      setError('');
    }
  };

  const handleChange = (event) => {
    if (event.target.files && event.target.files[0]) {
      setFile(event.target.files[0]);
      setError('');
    }
  };

  const processData = async () => {
    if (!file) {
      setError('Choose a file first so we can start the analysis flow.');
      return;
    }

    setLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/analysis/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (onUploadSuccess) {
        onUploadSuccess({
          analysis: response.data.data,
          fileName: file.name,
          dashboard: response.data.dashboard || null,
        });
      }

      if (autoOpenDashboard && response.data.dashboard?.dashboardUrl) {
        window.open(response.data.dashboard.dashboardUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      const errorMsg = err.response?.data?.msg || err.message;
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col">
      <div className="text-left">
        <p className="text-xs uppercase tracking-[0.24em] text-cyan-300">Window 1 of 4</p>
        <h2 className="mt-2 text-3xl font-black text-white">Upload your dataset</h2>
        <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">
          Start with one clean input file. After upload, you will choose the Python library
          style you want for the final analysis workspace.
        </p>
      </div>

      <motion.div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        whileHover={{ scale: 1.01 }}
        className={`relative mt-8 flex min-h-[320px] w-full flex-col items-center justify-center rounded-[28px] border-2 border-dashed px-6 py-10 text-center transition-all duration-300 ${
          dragActive
            ? 'border-cyan-400 bg-cyan-400/10'
            : 'border-white/10 bg-white/[0.03] hover:border-white/20'
        }`}
      >
        <input
          type="file"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          onChange={handleChange}
          accept=".csv,.xlsx,.txt"
        />

        {file ? (
          <div className="pointer-events-none flex flex-col items-center">
            <div className="rounded-full bg-emerald-400/10 p-4">
              <CheckCircle className="h-10 w-10 text-emerald-300" />
            </div>
            <p className="mt-5 text-xl font-bold text-white">{file.name}</p>
            <p className="mt-2 text-sm text-slate-300">Dataset ready for the library selection step</p>
          </div>
        ) : (
          <div className="pointer-events-none flex flex-col items-center">
            <div className="rounded-full bg-white/[0.06] p-4">
              <Upload className="h-10 w-10 text-cyan-300" />
            </div>
            <p className="mt-5 text-2xl font-black text-white">Drop CSV, XLSX, or TXT here</p>
            <p className="mt-3 max-w-md text-sm leading-7 text-slate-300">
              Keep the first step focused: just choose the data, then we will move to a cleaner
              library-based analysis page.
            </p>
          </div>
        )}
      </motion.div>

      <div className="mt-6 flex flex-col gap-4 rounded-[24px] border border-white/10 bg-white/[0.03] p-5 text-left md:flex-row md:items-center md:justify-between">
        <div className="space-y-4">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Supported inputs</p>
          <p className="mt-2 text-sm text-slate-200">CSV, Excel, and text datasets with tabular columns.</p>
          <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-200">
            <input
              type="checkbox"
              checked={autoOpenDashboard}
              onChange={(event) => setAutoOpenDashboard(event.target.checked)}
              className="h-4 w-4 rounded border-white/20 bg-slate-900 text-cyan-400 focus:ring-cyan-400"
            />
            <span>Open dashboard automatically after upload</span>
          </label>
        </div>
        <button
          type="button"
          onClick={processData}
          disabled={!file || loading}
          className={`rounded-full px-6 py-3 text-sm font-bold transition ${
            !file || loading
              ? 'cursor-not-allowed bg-slate-800 text-slate-500'
              : 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 hover:shadow-lg hover:shadow-cyan-500/25'
          }`}
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Uploading and preparing
            </span>
          ) : (
            'Continue to library selection'
          )}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-left text-sm text-rose-200">
          {error}
        </div>
      )}
    </div>
  );
};

export default Uploader;

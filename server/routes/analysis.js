const express = require("express");
const router = express.Router();
const multer = require("multer");
const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");

const upload = multer({ dest: "uploads/" });
const ROOT_DIR = path.resolve(__dirname, "..", "..");
const ENGINE_DIR = path.join(ROOT_DIR, "engine");
const DASHBOARD_SESSION_DIR = path.join(ENGINE_DIR, "dashboard_sessions");
const PYTHON_API_PORT = process.env.PYTHON_API_PORT || "8000";
const PYTHON_API_URL =
  process.env.PYTHON_API_URL || `http://127.0.0.1:${PYTHON_API_PORT}`;
const STREAMLIT_PORT = process.env.STREAMLIT_PORT || "8503";
const STREAMLIT_INTERNAL_URL =
  process.env.STREAMLIT_INTERNAL_URL || `http://127.0.0.1:${STREAMLIT_PORT}`;
const STREAMLIT_BASE_PATH = (process.env.STREAMLIT_BASE_PATH || "dashboard").replace(
  /^\/+|\/+$/g,
  ""
);
const DASHBOARD_SESSION_TTL_MS =
  Number(process.env.DASHBOARD_SESSION_TTL_HOURS || 24) * 60 * 60 * 1000;
const AUTO_START_LOCAL_SERVICES = process.env.AUTO_START_LOCAL_SERVICES !== "false";

let pythonProcess = null;
let streamlitProcess = null;

function ensureDashboardDir() {
  fs.mkdirSync(DASHBOARD_SESSION_DIR, { recursive: true });
}

function cleanupExpiredDashboardSessions() {
  ensureDashboardDir();
  const now = Date.now();
  const sessionDirs = fs.readdirSync(DASHBOARD_SESSION_DIR, { withFileTypes: true });

  sessionDirs.forEach((entry) => {
    if (!entry.isDirectory()) {
      return;
    }

    const sessionPath = path.join(DASHBOARD_SESSION_DIR, entry.name);

    try {
      const metadataPath = path.join(sessionPath, "metadata.json");
      const referencePath = fs.existsSync(metadataPath) ? metadataPath : sessionPath;
      const ageMs = now - fs.statSync(referencePath).mtimeMs;

      if (ageMs > DASHBOARD_SESSION_TTL_MS) {
        fs.rmSync(sessionPath, { recursive: true, force: true });
      }
    } catch (error) {
      console.warn(`Failed to cleanup dashboard session ${entry.name}:`, error.message);
    }
  });
}

async function ensureStreamlitRunning() {
  try {
    await axios.get(STREAMLIT_INTERNAL_URL, { timeout: 1200 });
    return;
  } catch (_error) {
    if (!AUTO_START_LOCAL_SERVICES) {
      throw new Error("Streamlit dashboard is unavailable.");
    }

    if (!streamlitProcess || streamlitProcess.killed) {
      streamlitProcess = spawn(
        "./venv/bin/streamlit",
        [
          "run",
          "streamlit_dashboard.py",
          "--server.headless",
          "true",
          "--server.address",
          "0.0.0.0",
          "--server.port",
          String(STREAMLIT_PORT),
          "--server.baseUrlPath",
          STREAMLIT_BASE_PATH,
        ],
        {
          cwd: ENGINE_DIR,
          detached: true,
          stdio: "ignore",
        }
      );
      streamlitProcess.unref();
    }

    for (let attempt = 0; attempt < 12; attempt += 1) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await axios.get(STREAMLIT_INTERNAL_URL, { timeout: 1200 });
        return;
      } catch (_retryError) {
        // wait until the startup probe succeeds
      }
    }

    throw new Error("Streamlit dashboard did not start in time.");
  }
}

async function ensurePythonRunning() {
  try {
    await axios.get(`${PYTHON_API_URL}/docs`, { timeout: 1200 });
    return;
  } catch (_error) {
    if (!AUTO_START_LOCAL_SERVICES) {
      throw new Error("Python analysis engine is unavailable.");
    }

    if (!pythonProcess || pythonProcess.killed) {
      pythonProcess = spawn(
        "./venv/bin/python",
        [
          "-m",
          "uvicorn",
          "main:app",
          "--host",
          "0.0.0.0",
          "--port",
          String(PYTHON_API_PORT),
        ],
        {
          cwd: ENGINE_DIR,
          detached: true,
          stdio: "ignore",
        }
      );
      pythonProcess.unref();
    }

    for (let attempt = 0; attempt < 12; attempt += 1) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await axios.get(`${PYTHON_API_URL}/docs`, { timeout: 1200 });
        return;
      } catch (_retryError) {
        // wait until the startup probe succeeds
      }
    }

    throw new Error("Python analysis engine did not start in time.");
  }
}

function buildDashboardBaseUrl(req) {
  if (process.env.PUBLIC_DASHBOARD_URL) {
    return process.env.PUBLIC_DASHBOARD_URL.replace(/\/+$/, "");
  }

  const requestBaseUrl = `${req.protocol}://${req.get("host")}`;
  return `${requestBaseUrl}/${STREAMLIT_BASE_PATH}`;
}

function writeDashboardSession(req, file, analysisData) {
  ensureDashboardDir();
  cleanupExpiredDashboardSessions();
  const sessionId = crypto.randomBytes(12).toString("hex");
  const sessionDir = path.join(DASHBOARD_SESSION_DIR, sessionId);
  const extension = path.extname(file.originalname) || ".csv";
  const datasetFileName = `dataset${extension}`;
  const datasetPath = path.join(sessionDir, datasetFileName);

  fs.mkdirSync(sessionDir, { recursive: true });
  fs.copyFileSync(file.path, datasetPath);
  fs.writeFileSync(
    path.join(sessionDir, "metadata.json"),
    JSON.stringify(
      {
        sessionId,
        originalName: file.originalname,
        datasetPath,
        uploadedAt: new Date().toISOString(),
        analysis: analysisData,
      },
      null,
      2
    )
  );

  return {
    sessionId,
    dashboardUrl: `${buildDashboardBaseUrl(req)}/?session=${sessionId}`,
  };
}

router.post("/dashboard/start", async (req, res) => {
  try {
    await ensureStreamlitRunning();
    return res.json({ status: "ok", dashboardUrl: buildDashboardBaseUrl(req) });
  } catch (error) {
    return res.status(500).json({
      msg: error.message || "Failed to start the Streamlit dashboard.",
    });
  }
});

router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ msg: "No file provided" });
    }

    const pythonForm = new FormData();
    pythonForm.append("file", fs.createReadStream(req.file.path), req.file.originalname);

    await ensurePythonRunning();
    const pythonResponse = await axios.post(`${PYTHON_API_URL}/analyze`, pythonForm, {
      headers: {
        ...pythonForm.getHeaders(),
      },
    });

    if (fs.existsSync(req.file.path)) {
      await ensureStreamlitRunning();
      const dashboardSession = writeDashboardSession(req, req.file, pythonResponse.data.data);
      fs.unlinkSync(req.file.path);

      return res.json({
        ...pythonResponse.data,
        dashboard: dashboardSession,
      });
    }

    return res.json(pythonResponse.data);
  } catch (error) {
    const statusCode = error.response?.status || 500;
    const engineMessage =
      error.response?.data?.detail ||
      error.response?.data?.message ||
      error.message ||
      "Intelligence engine communication failed";

    console.error("Python Engine Error:", engineMessage);

    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    return res.status(statusCode).json({
      msg: engineMessage,
      error: error.response?.data || error.message,
    });
  }
});

router.ensurePythonRunning = ensurePythonRunning;
router.ensureStreamlitRunning = ensureStreamlitRunning;

module.exports = router;

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const { createProxyMiddleware } = require("http-proxy-middleware");

const authRoutes = require("./routes/auth");
const analysisRoutes = require("./routes/analysis");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;
const STREAMLIT_INTERNAL_URL =
  process.env.STREAMLIT_INTERNAL_URL ||
  `http://127.0.0.1:${process.env.STREAMLIT_PORT || "8503"}`;
const CORS_ALLOWED_ORIGINS = (process.env.CORS_ALLOWED_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.set("trust proxy", 1);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || !CORS_ALLOWED_ORIGINS.length || CORS_ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"));
    },
  })
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/analysis", analysisRoutes);
app.use(
  "/dashboard",
  async (req, _res, next) => {
    try {
      await analysisRoutes.ensureStreamlitRunning();
      next();
    } catch (error) {
      next(error);
    }
  },
  createProxyMiddleware({
    target: STREAMLIT_INTERNAL_URL,
    changeOrigin: true,
    ws: true,
  })
);

if (MONGO_URI) {
  mongoose
    .connect(MONGO_URI)
    .then(() => {
      console.log("MongoDB connected");
    })
    .catch((error) => {
      console.error("MongoDB connection failed:", error.message);
    });
} else {
  console.warn("MONGO_URI is not set. Database connection skipped.");
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

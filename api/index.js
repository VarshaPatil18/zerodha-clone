// Entry point on Vercel. Every /api request arrives here (see vercel.json).
const { createApp } = require("../backend/src/app");
const { connect } = require("../backend/src/db");

const app = createApp();

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (error) {
    console.error("Database connection failed:", error.message);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ error: "The service is starting up. Please try again." }));
  }
  return app(req, res);
};

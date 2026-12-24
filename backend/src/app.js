const express = require("express");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const mongoose = require("mongoose");
const { ZodError } = require("zod");
const authRoutes = require("./routes/auth");
const tradeRoutes = require("./routes/trade");
const { TradeError } = require("./trading");

function createApp({ maxAttempts = 20 } = {}) {
  const app = express();
  app.set("trust proxy", 1); // the host's proxy tells us the visitor's address
  app.use(helmet());
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.use("/api/auth", authRoutes({ maxAttempts }));
  app.use("/api", tradeRoutes);
  app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

  // Express finds error handlers by their four arguments.
  app.use((error, req, res, _next) => {
    if (error instanceof ZodError) {
      const { message } = error.issues[0];
      // The library's own messages start with "Invalid" and are written for programmers.
      return res.status(400).json({ error: message.startsWith("Invalid") ? "Invalid request" : message });
    }
    if (error instanceof TradeError) return res.status(400).json({ error: error.message });
    if (error instanceof mongoose.Error.DocumentNotFoundError) return res.status(401).json({ error: "Please log in" });
    if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: "Invalid request" });
    console.error(error);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  });
  return app;
}

module.exports = { createApp };

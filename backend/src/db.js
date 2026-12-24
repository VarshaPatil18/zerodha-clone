const mongoose = require("mongoose");
const models = require("./models");

let connecting;

/** Connects once. Later calls reuse the same connection. */
function connect(url = process.env.MONGO_URL) {
  if (!url) throw new Error("MONGO_URL is not set");
  connecting ??= mongoose
    .connect(url, { serverSelectionTimeoutMS: 8000, maxPoolSize: 10 })
    .then(() => Promise.all(Object.values(models).map((m) => m.init()))) // creates missing indexes
    .catch((error) => {
      connecting = undefined; // allow the next request to try again
      throw error;
    });
  return connecting;
}

module.exports = { connect };

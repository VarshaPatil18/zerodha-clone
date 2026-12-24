const mongoose = require("mongoose");
const models = require("./models");

let connecting;

// The host can pause this program between visits, which can leave dead connections behind.
// Without these limits a request on a dead connection would wait forever.
const options = {
  serverSelectionTimeoutMS: 8000,
  socketTimeoutMS: 5000, // give up on a silent connection
  maxIdleTimeMS: 30_000, // don't reuse one that has been idle for long
  maxPoolSize: 10,
};

/** Connects once. Later calls reuse the same connection. */
function connect(url = process.env.MONGO_URL) {
  if (!url) throw new Error("MONGO_URL is not set");
  connecting ??= mongoose
    .connect(url, options)
    .then(() => Promise.all(Object.values(models).map((m) => m.init()))) // creates missing indexes
    .catch((error) => {
      connecting = undefined; // allow the next request to try again
      throw error;
    });
  return connecting;
}

module.exports = { connect };

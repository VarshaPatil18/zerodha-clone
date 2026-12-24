// Local development. Uses a temporary database, so it never touches real data.
const crypto = require("node:crypto");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const { createApp } = require("./src/app");
const { connect } = require("./src/db");

async function start() {
  process.env.JWT_SECRET ??= crypto.randomBytes(48).toString("hex");
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connect(mongo.getUri("mockstreet"));
  createApp().listen(3002, () => console.log("API ready on http://localhost:3002 (temporary database)"));
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});

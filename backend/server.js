require("dotenv").config({ quiet: true });
const { createApp } = require("./src/app");
const { jwtSecret } = require("./src/config");
const { connect } = require("./src/db");

async function start() {
  jwtSecret(); // stop now if the secret is missing
  await connect();
  const port = process.env.PORT || 3002;
  createApp().listen(port, () => console.log(`API ready on http://localhost:${port}`));
}

start().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

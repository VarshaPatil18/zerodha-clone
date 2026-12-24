const SESSION_DAYS = 7;
const STARTING_CASH = 100_000_00; // ₹1,00,000 in paise

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be set and at least 32 characters long");
  }
  return secret;
}

module.exports = { SESSION_DAYS, STARTING_CASH, jwtSecret };

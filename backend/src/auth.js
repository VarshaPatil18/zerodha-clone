const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { SESSION_DAYS, jwtSecret } = require("./config");

const COOKIE = "session";
const cookieOptions = () => ({
  httpOnly: true, // page scripts can't read it
  sameSite: "lax", // other sites can't send it with their own POST requests
  secure: process.env.NODE_ENV === "production",
  path: "/",
});

const hashPassword = (password) => bcrypt.hash(password, 11);

// Compared against when the email is unknown, so both failures take the same time
// and the response doesn't reveal which emails have accounts.
const dummyHash = bcrypt.hashSync("no such account", 11);
const passwordMatches = (password, hash) => bcrypt.compare(password, hash ?? dummyHash);

function startSession(res, userId) {
  const token = jwt.sign({}, jwtSecret(), { subject: String(userId), expiresIn: `${SESSION_DAYS}d` });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
}

const endSession = (res) => res.clearCookie(COOKIE, cookieOptions());

function requireLogin(req, res, next) {
  try {
    req.userId = jwt.verify(req.cookies[COOKIE], jwtSecret(), { algorithms: ["HS256"] }).sub;
  } catch {
    return res.status(401).json({ error: "Please log in" });
  }
  next();
}

module.exports = { hashPassword, passwordMatches, startSession, endSession, requireLogin };

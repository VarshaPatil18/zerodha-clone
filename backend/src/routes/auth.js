const express = require("express");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");
const { z } = require("zod");
const { User, Account } = require("../models");
const { hashPassword, passwordMatches, startSession, endSession, requireLogin } = require("../auth");

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email").max(200));
const signupBody = z.object({
  name: z.string().trim().min(1, "Enter your name").max(60, "Name is too long"),
  email,
  password: z
    .string()
    .min(8, "Password needs at least 8 characters")
    .refine((p) => Buffer.byteLength(p) <= 72, "Password is too long"), // bcrypt ignores the rest
});
const loginBody = z.object({ email, password: z.string().min(1, "Enter your password").max(200) });

const publicUser = (user) => ({ name: user.name, email: user.email });

module.exports = function authRoutes({ maxAttempts }) {
  const router = express.Router();
  const limiter = (options) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: maxAttempts,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many attempts. Try again in 15 minutes." },
      ...options,
    });

  router.post("/signup", limiter(), async (req, res) => {
    const body = signupBody.parse(req.body);
    const passwordHash = await hashPassword(body.password);
    let user;
    try {
      user = await mongoose.connection.transaction(async (session) => {
        const [created] = await User.create([{ name: body.name, email: body.email, passwordHash }], { session });
        await Account.create([{ user: created._id }], { session });
        return created;
      });
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ error: "This email already has an account" });
      throw error;
    }
    startSession(res, user._id);
    res.status(201).json(publicUser(user));
  });

  // Many people can share one address, such as a college network, so only failed logins count.
  router.post("/login", limiter({ skipSuccessfulRequests: true }), async (req, res) => {
    const body = loginBody.parse(req.body);
    const user = await User.findOne({ email: body.email });
    if (!(await passwordMatches(body.password, user?.passwordHash)) || !user) {
      return res.status(401).json({ error: "Wrong email or password" });
    }
    startSession(res, user._id);
    res.json(publicUser(user));
  });

  router.post("/logout", (req, res) => {
    endSession(res);
    res.status(204).end();
  });

  router.get("/me", requireLogin, async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ error: "Please log in" });
    res.json(publicUser(user));
  });

  return router;
};

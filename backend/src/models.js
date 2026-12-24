const { Schema, model } = require("mongoose");
const { STARTING_CASH } = require("./config");

const paise = { type: Number, required: true, validate: Number.isSafeInteger };

const User = model(
  "User",
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      passwordHash: { type: String, required: true },
    },
    { timestamps: true },
  ),
);

const Account = model(
  "Account",
  new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    cash: { ...paise, min: 0, default: STARTING_CASH },
    lockedCash: { ...paise, min: 0, default: 0 },
    realised: { ...paise, default: 0 },
    holdings: [
      {
        _id: false,
        symbol: { type: String, required: true },
        qty: { type: Number, required: true, min: 0 },
        lockedQty: { type: Number, required: true, min: 0 },
        invested: { ...paise, min: 0 },
      },
    ],
  }),
);

const orderSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    symbol: { type: String, required: true },
    side: { type: String, enum: ["BUY", "SELL"], required: true },
    type: { type: String, enum: ["MARKET", "LIMIT"], required: true },
    qty: { type: Number, required: true, min: 1 },
    limitPrice: { type: Number, default: null },
    fillPrice: { type: Number, default: null },
    status: { type: String, enum: ["OPEN", "FILLED", "CANCELLED"], required: true },
    checkedAt: Date, // a waiting order was last looked at then (never, if empty)
  },
  { timestamps: true },
);
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ user: 1, status: 1 });
const Order = model("Order", orderSchema);

module.exports = { User, Account, Order };

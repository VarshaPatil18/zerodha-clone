# MockStreet

Practise trading Indian stocks with ₹1,00,000 of pretend money.

**[Try it live](https://mockstreet.vercel.app)**

![The MockStreet dashboard](docs/dashboard.jpg)

New investors usually make their first mistakes with real money. MockStreet lets them place orders, watch their profit and loss change, and start again for free.

> **Prices are simulated.** They are calculated by a formula, not taken from a stock exchange. This is a student project, not investment advice, and it is not connected to any broker or company.

## What it does

- Sign up and log in, with a separate portfolio for each person
- Buy and sell at the market price
- Place limit orders that wait for your price, and cancel them
- See holdings, average cost, and profit on shares you hold and shares you have sold
- See the last hour of prices for each stock
- Reset the account and start again
- Works on phones and with a keyboard

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173. The first run downloads a temporary MongoDB. Its data is erased whenever the server stops or backend code changes.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the backend and frontend tests |
| `npm run lint` | Checks the code for mistakes |
| `npm run build` | Builds the website |

## How it is built

React and Vite in `frontend/`, Express and MongoDB in `backend/`.

```
frontend/src/pages       one file for each screen
frontend/src/lib         API calls, login state, money formatting
backend/src/trading.js   the trading rules, with no database or web code
backend/src/orders.js    saves trades in database transactions
backend/src/market.js    simulated prices
api/index.js             entry point on Vercel
```

### Decisions worth knowing

- **Money is stored in whole paise.** Decimal rupees cause small rounding errors that add up.
- **The server sets the price.** The browser sends only the stock and quantity, so nobody can choose their own market price.
- **Orders use database transactions.** The account and the order are saved together. A test sends ten orders at once and checks that the same money is never spent twice.
- **Limit orders set money or shares aside.** You can't promise the same shares to two orders.
- **Prices depend only on the stock and the time.** Nothing needs to run in the background, and every server shows the same price. Old prices can be calculated again, so a limit order still runs if its price was reached while you were away.

### Known limits

- While you are away, waiting limit orders are checked against one price a minute, so a price that lasts only a few seconds can be missed.
- One account can have 50 orders waiting at a time.
- The market never closes, and there are no brokerage fees or taxes.
- The login attempt limit is counted separately on each server.

### Security

Passwords are hashed with bcrypt. The login is a signed cookie that page scripts can't read. Every request is validated, and login attempts are limited.

## Deploy

The repository is set up for Vercel with a MongoDB Atlas database. Set `MONGO_URL` and `JWT_SECRET` in the project's environment variables. [`backend/.env.example`](backend/.env.example) explains both. The API runs in Mumbai (`bom1` in `vercel.json`) to be close to the database, so change that if yours is somewhere else.

## History

The first version was a front-end clone of a trading site with hardcoded numbers. This version is a rebuild with its own name and design, accounts, and working orders.

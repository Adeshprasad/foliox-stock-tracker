# FolioX 📈

**A stock market tracking platform to explore market trends, analyze stocks, and stay updated with automated alerts and AI-powered market news.**

FolioX is a full-stack stock market application built with Next.js and TypeScript. It brings together market insights, stock discovery, interactive charts, personalized watchlists, and automated price alerts in one place.

The application also uses Inngest for background workflows, Google Gemini for AI-generated market summaries, and Nodemailer for email notifications.

**[🌐 Live Demo](https://foliox-stock-tracker.vercel.app)** · **[📂 GitHub Repository](https://github.com/Adeshprasad/foliox-stock-tracker)**

---
## 📸 Screenshots

### Market Dashboard
<img width="1892" height="1027" alt="FolioX Dashboard" src="https://github.com/user-attachments/assets/36ef3f61-62ec-46b0-8483-4d189941bcd5" />

### Stock Analysis
<img width="1895" height="1022" alt="Stock Analysis" src="https://github.com/user-attachments/assets/1baac425-1590-44d3-9141-25b56a263c2e" />

### Personalized Watchlist
<img width="1896" height="1027" alt="Personalized Watchlist" src="https://github.com/user-attachments/assets/561c6baf-94be-44bb-ba44-e34e7ab1ef83" />


---

## ✨ Features

### 📊 Market Dashboard
- Market overview with financial market visualizations.
- Stock heatmaps to explore market movements.
- Latest market news and top stories.
- Interactive stock screener.

### 🔍 Stock Discovery & Analysis
- Search stocks by company name or ticker symbol.
- Explore individual stock information and market performance.
- Interactive candlestick and baseline charts.
- Technical analysis indicators through TradingView.
- Company profiles and financial information.

### ⭐ Personalized Watchlists
- Add and remove stocks from a personal watchlist.
- Track stock prices and daily percentage changes.
- View market capitalization and P/E ratios.
- Access news related to stocks in your watchlist.

### 🔔 Automated Price Alerts
- Set custom upper and lower price targets.
- Monitor stock prices through scheduled background jobs.
- Receive email notifications when alert conditions are met.
- Edit and delete existing alerts.
- Automatically deactivate alerts after they are triggered.

### 🤖 AI-Powered Email Automation
- AI-generated welcome emails.
- Daily market news summaries generated using Google Gemini.
- Market news summaries personalized around watchlist stocks.
- Automated email notifications for triggered price alerts.

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS 4, shadcn/ui |
| Authentication | Better Auth |
| Database | MongoDB, Mongoose |
| Market Data | Finnhub API |
| Financial Charts & Widgets | TradingView |
| AI Integration | Google Gemini |
| Background Jobs | Inngest |
| Email Notifications | Nodemailer, Gmail SMTP |
| Deployment | Vercel |

---

## 🏗️ Architecture

FolioX uses Next.js server-side functionality to handle application logic, authentication, database operations, and external API integrations.

Inngest manages scheduled and event-driven background workflows, while Gemini and Nodemailer support AI-generated content and email notifications.

```text
                   ┌──────────────────────┐
                   │      FolioX UI       │
                   │   Next.js + React    │
                   └──────────┬───────────┘
                              │
                   ┌──────────▼───────────┐
                   │    Server Actions    │
                   │   Application Logic  │
                   └──────┬────────┬──────┘
                          │        │
                ┌─────────▼───┐  ┌─▼────────────┐
                │  MongoDB    │  │ External APIs│
                │             │  │              │
                │ User Data   │  │ Finnhub      │
                │ Watchlists  │  │ TradingView  │
                │ Price Alerts│  └──────────────┘
                └─────────────┘

                   ┌──────────────────────┐
                   │       Inngest        │
                   │  Background Jobs     │
                   └──────────┬───────────┘
                              │
                   ┌──────────▼───────────┐
                   │   Gemini + SMTP      │
                   │   AI Summaries       │
                   │   Email Notifications│
                   └──────────────────────┘
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have the following:

- Node.js
- npm
- MongoDB database
- Finnhub API key
- Google Gemini API key
- Gmail account with an App Password for email functionality

### 1. Clone the repository

```bash
git clone https://github.com/Adeshprasad/foliox-stock-tracker.git

cd foliox-stock-tracker
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the root directory and add the following:

```env
# Database
MONGODB_URI=

# Authentication
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000

# Stock Market Data
FINNHUB_API_KEY=

# AI Integration
GEMINI_API_KEY=

# Email Configuration
NODEMAILER_EMAIL=
NODEMAILER_PASSWORD=
```

| Environment Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `BETTER_AUTH_SECRET` | Secret used for authentication |
| `BETTER_AUTH_URL` | Application base URL |
| `FINNHUB_API_KEY` | Access to Finnhub market data |
| `GEMINI_API_KEY` | Google Gemini API access |
| `NODEMAILER_EMAIL` | Gmail sender address |
| `NODEMAILER_PASSWORD` | Gmail App Password |

**Note:** Never commit your `.env.local` file or expose API keys in your repository.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Start Inngest locally

In a separate terminal, run:

```bash
npx inngest-cli@latest dev
```

The Inngest development server connects to the application's endpoint:

```text
http://localhost:3000/api/inngest
```

This enables local execution and testing of background workflows.

---

## ⚙️ Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run test:db` | Test database connectivity |

---

## ⏱️ Background Automation

FolioX uses Inngest to manage event-driven and scheduled workflows.

| Workflow | Trigger |
|---|---|
| Welcome Email | New user registration |
| Daily News Summary | Every day at 12:00 PM IST |
| Price Alert Monitoring | Every 10 minutes on weekdays during the configured US market schedule |

These workflows automate market updates, AI-generated content, and email notifications without requiring users to keep the application open.

---

## 🔐 Security & Data Management

- Better Auth handles authentication and session management.
- User-specific watchlists and price alerts are stored in MongoDB.
- Sensitive API credentials are configured through environment variables.
- Server-side application logic handles database operations and external integrations.
- Triggered price alerts are automatically deactivated to prevent repeated notifications.

---

## 📌 Future Improvements

- [ ] Portfolio tracking with profit/loss calculations.
- [ ] Advanced technical indicators and charting tools.
- [ ] Historical performance analytics.
- [ ] More customizable notification preferences.
- [ ] Expanded market coverage and asset classes.

---

## 👨‍💻 Author

**Adesh Prasad**

B.Tech Computer Science and Engineering

- GitHub: [@Adeshprasad](https://github.com/Adeshprasad)
- LinkedIn: [Adesh Prasad](https://www.linkedin.com/in/adesh-prasad-70aa1b307/)

---


**Disclaimer:** FolioX is a stock market tracking and informational application. It is not intended to provide financial or investment advice.

# Deployment Guide — FinDash

This document covers how to deploy the FinDash finance dashboard for your submission.  
I have set up several options (Render, Railway, Docker) for maximum professional impact.

---

## 🚀 Option 1: Render (Easiest & Recommended)

[Render.com](https://render.com) is free for personal projects and handles Node.js automatically.

### Steps:
1.  **Push your code** to a GitHub (or GitLab) repository.
2.  **Sign in to Render** using your GitHub account.
3.  Click **New +** → **Web Service**.
4.  Select your repository.
5.  Set the following configuration:
    *   **Name:** `findash-dashboard` (or your choice)
    *   **Language:** `Node`
    *   **Build Command:** `npm install`
    *   **Start Command:** `npm start`
    *   **Region:** Select one closest to your evaluator (e.g., `Oregon (US West)` or `Frankfurt (EU Central)`).
6.  Click **Advanced** and add these **Environment Variables**:
    *   `JWT_SECRET`: (Click *Generate* or use a long random string)
    *   `JWT_EXPIRES_IN`: `7d`
    *   `NODE_ENV`: `production`
    *   `PORT`: `3000`
7.  Click **Create Web Service**.

> **Note on Persistence:** Since this project uses SQLite, data saved in the dashboard will reset whenever the Render instance restarts (standard for the free tier). For an assignment submission, this is usually acceptable as the server automatically seeds the database with the three demo accounts on the first run of every session.

---

## 🚂 Option 2: Railway

[Railway.app](https://railway.app) is another excellent choice with a very smooth developer experience.

### Steps:
1.  Connect your GitHub repository to Railway.
2.  Railway will automatically detect the `package.json` and deploy it.
3.  Go to the **Variables** tab for your project and add:
    *   `JWT_SECRET`
    *   `NODE_ENV` = `production`
    *   `PORT` = `3000`

---

## 🐳 Option 3: Docker (Professional Standard)

If your evaluator wants to run the application locally or on their own infrastructure using Docker, I've already included a production-ready `Dockerfile` and `docker-compose.yml`.

### Local Run with Docker Compose:
```bash
# In the project root, run:
docker-compose up --build
```
The application will be accessible at **http://localhost:3000**.

### Production Docker Image:
The `Dockerfile` uses a multi-stage build to keep the image slim (~150MB) and runs as a **non-root user** for enhanced security.

---

## 🛡️ Pre-Submission Checklist

1.  **Verify the Health Check:** After your server is up, visit `<your-url>/health` to confirm the database is connected.
2.  **Test Demo Accounts:** Ensure you can log in with `admin@finance.com` / `admin123`.
3.  **Check URLs:** If you share the link, ensure your API calls in the frontend use relative paths (e.g., `/api/...`) instead of `http://localhost:3000`. 
    *   *Note: I've already confirmed the project uses relative paths.*

---

**Good luck with your submission!** 🎯

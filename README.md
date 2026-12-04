# QueueFlow – Smart Queue Management System

![QueueFlow Banner](docs/images/queueflow-banner.png)

![Python](https://img.shields.io/badge/Python-3.13-blue?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react&logoColor=black)
![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?logo=sqlite&logoColor=white)
![WebSockets](https://img.shields.io/badge/WebSockets-Realtime-2E7D32)
![GitHub](https://img.shields.io/badge/GitHub-Public_Repository-181717?logo=github&logoColor=white)


A full-stack digital queue management system that helps businesses manage customer queues, reduce physical waiting and provide real-time service updates.

QueueFlow provides two interfaces:
- **Admin Dashboard:** Manage services, monitor queues, handle customer tokens and analyse service performance.
- **Customer Portal:** Register for services, generate digital tokens and track queue status online.

## Project Overview

QueueFlow digitises the traditional queue management process.

Customers can generate a token for their selected service and monitor their queue position. Administrators can call the next customer, complete services, cancel waiting tokens and monitor operational activity.

## Key Features

### Admin Dashboard
- Overview of customer and queue statistics.
- Service-wise queue monitoring.
- Customer record management.
- Service registration and management.
- Analytics dashboard with queue distribution and service performance.
- Automatic dashboard data refresh.

### Queue Management
- Generate and manage customer tokens.
- Call the next waiting customer.
- Complete a serving token.
- Cancel a waiting token.
- Enforce one currently serving customer per service.
- Track queue position and estimated waiting time.

### Customer Portal
- Select an available service.
- Generate a digital queue token.
- Retrieve an existing token.
- View customer and service details.
- Monitor queue status and estimated waiting time.
- Optionally remember a token number on the same device.
- Receive queue updates through WebSockets, with API polling as a fallback.

### Analytics
- Total customer tokens.
- Completion rate.
- Active queue statistics.
- Seven-day customer activity.
- Queue status distribution.
- Service performance comparison.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Development and build tool | Vite |
| Frontend styling | CSS |
| Backend | Python, FastAPI |
| Database | SQLite |
| API communication | REST APIs |
| Real-time communication | WebSockets |
| Testing | Pytest, HTTPX |
| Version control | Git and GitHub |


## System Architecture

QueueFlow uses a full-stack architecture with a React frontend, FastAPI backend and SQLite database. REST APIs handle application requests, while WebSockets deliver real-time queue updates.

```mermaid
flowchart TB

    subgraph USERS["APPLICATION USERS"]
        direction LR
        ADMIN["Administrator"]
        CUSTOMER["Customer"]
    end

    subgraph FRONTEND["REACT FRONTEND - VITE"]
        direction LR
        DASH["Admin Dashboard"]
        PORTAL["Customer Portal"]
    end

    subgraph BACKEND["PYTHON FASTAPI BACKEND"]
        direction TB

        subgraph CORE["CORE APPLICATION SERVICES"]
            direction LR
            API["REST API Routes"]
            QUEUE["Queue and Token Logic"]
            DBL["Database Layer"]
        end

        subgraph REALTIME["REAL-TIME COMMUNICATION"]
            direction LR
            WS["WebSocket Endpoint"]
            CM["Connection Manager"]
        end

        API --> QUEUE
        QUEUE --> DBL
        QUEUE -->|"Queue Events"| CM
        WS <--> CM
    end

    subgraph DATABASE["SQLITE DATABASE"]
        direction LR
        TOKENS[("Tokens Table")]
        SERVICES[("Services Table")]
    end

    ADMIN --> DASH
    CUSTOMER --> PORTAL

    DASH <-->|"HTTP / JSON"| API
    PORTAL <-->|"HTTP / JSON"| API

    DBL --> TOKENS
    DBL --> SERVICES

    PORTAL <-->|"WebSocket Updates"| WS
```

See [detailed system architecture](docs/architecture.md) for component responsibilities and communication flows.


## Project Structure

```text
QueueFlow/
|
|-- backend/
|   |-- app/
|       |-- __init__.py
|       |-- main.py
|       |-- database.py
|       |-- connection_manager.py
|       |-- queueflow.db
|
|-- frontend/
|   |-- src/
|       |-- App.jsx
|       |-- App.css
|       |-- Overview.jsx
|       |-- Overview.css
|       |-- QueueManagement.jsx
|       |-- QueueManagement.css
|       |-- Customers.jsx
|       |-- Customers.css
|       |-- Services.jsx
|       |-- Services.css
|       |-- Analytics.jsx
|       |-- Analytics.css
|       |-- CustomerPortal.jsx
|       |-- CustomerPortal.css
|       |-- api.js
|       |-- useWebSocket.js
|       |-- index.css
|       |-- main.jsx
|
|-- tests/
|   |-- conftest.py
|   |-- test_api.py
|
|-- .venv/
|
|-- README.md
```

## Local Installation and Setup

### Prerequisites

- Python 3.13 or compatible version.
- Node.js and npm.
- Git.
- Visual Studio Code (recommended).

### 1. Clone the repository

```bash
git clone https://github.com/RutviGokak/QueueFlow.git
cd QueueFlow
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with your actual repository URL.

### 2. Create a Python virtual environment

```powershell
python -m venv .venv
```

Activate it in PowerShell:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

### 3. Install backend dependencies

```powershell
python -m pip install fastapi "uvicorn[standard]" pytest httpx
```

### 4. Start the backend

From the project root:

```powershell
python -m uvicorn backend.app.main:app --reload
```

Backend address:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

### 5. Install frontend dependencies

Open another terminal:

```powershell
cd frontend
npm install
```

### 6. Start the frontend

```powershell
npm run dev
```

Frontend address:

```text
http://localhost:5173
```

## Application Routes

| Interface | URL |
|---|---|
| Admin Dashboard | `http://localhost:5173/` |
| Customer Portal | `http://localhost:5173/customer` |
| Backend Health | `http://127.0.0.1:8000/health` |
| API Documentation | `http://127.0.0.1:8000/docs` |

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check backend health |
| GET | `/services` | Retrieve services |
| POST | `/services` | Register a service |
| DELETE | `/services/{service_name}` | Delete an eligible service |
| POST | `/tokens` | Generate a customer token |
| GET | `/tokens` | Retrieve all tokens |
| GET | `/tokens/{token_number}` | Retrieve a token |
| GET | `/track/{token_number}` | Track a customer token |
| GET | `/services/{service_name}/queue` | Retrieve a service queue |
| POST | `/queue/serve-next/{service_name}` | Call the next customer |
| PATCH | `/tokens/{token_number}/complete` | Complete a token |
| PATCH | `/tokens/{token_number}/cancel` | Cancel a waiting token |
| WS | `/ws/queue/{service_name}` | Subscribe to queue updates |

## Running Automated Tests

From the project root, activate the virtual environment and execute:

```powershell
python -m pytest -q
```

The backend test suite previously recorded 19 passing tests. Run the command again to verify the current codebase.

## Database

QueueFlow currently uses SQLite for local data persistence.

The database stores:
- Customer tokens.
- Service information.
- Token status and registration timestamps.

The backend includes database indexes, transaction handling and queue status validation.

## Current Development Status

Implemented:
- FastAPI backend and SQLite integration.
- React admin dashboard.
- Customer-facing token registration and tracking.
- Service and customer management interfaces.
- Queue operations and analytics.
- WebSocket-based customer queue updates.
- Automated backend tests.

Remaining development:
- Final end-to-end regression testing.
- Production security and authentication.
- AWS deployment and cloud database configuration.
- Production monitoring and operational documentation.

## Future Enhancements

- AWS cloud deployment.
- Role-based administrator authentication.
- Redis-backed distributed WebSocket messaging.
- SMS and email notifications.
- Customer-friendly QR code token access.
- Advanced queue analytics.
- Multi-branch service management.

## Project Goal

QueueFlow aims to demonstrate practical full-stack software engineering through API development, database management, queue algorithms, real-time communication, automated testing and cloud deployment.

---

**QueueFlow – Smarter queues. Better experiences.**


---

## Application Screenshots

### 1. Admin Overview
![QueueFlow Overview](docs/screenshots/overview.png)

### 2. Queue Management
![Queue Management](docs/screenshots/queue-management.png)

### 3. Analytics Dashboard
![Analytics Dashboard](docs/screenshots/analytics.png)

### 4. Customer Portal
![Customer Portal](docs/screenshots/customer-portal.png)


# QueueFlow – System Architecture

## 1. Architecture Overview

QueueFlow follows a full-stack architecture consisting of a React frontend, FastAPI backend and SQLite database.

The application provides two interfaces:

- Admin Dashboard for managing queues, customers, services and analytics.
- Customer Portal for token registration and queue tracking.

REST APIs handle standard application requests, while WebSockets deliver real-time queue updates.

## 2. System Architecture Diagram

```mermaid

flowchart TB

    %% APPLICATION USERS
    subgraph USERS["APPLICATION USERS"]
        direction LR
        ADMIN["Administrator"]
        CUSTOMER["Customer"]
    end

    %% FRONTEND
    subgraph FRONTEND["REACT FRONTEND - VITE"]
        direction LR
        DASH["Admin Dashboard"]
        PORTAL["Customer Portal"]
    end

    %% BACKEND
    subgraph BACKEND["PYTHON FASTAPI BACKEND"]
        direction TB

        subgraph CORE["CORE APPLICATION SERVICES"]
            direction LR
            API["REST API Routes"]
            QUEUE["Queue & Token Logic"]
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

    %% DATABASE
    subgraph DATABASE["SQLITE DATABASE"]
        direction LR
        TOKENS[("Tokens Table")]
        SERVICES[("Services Table")]
    end

    %% USER CONNECTIONS
    ADMIN --> DASH
    CUSTOMER --> PORTAL

    %% REST API COMMUNICATION
    DASH <-->|"HTTP / JSON"| API
    PORTAL <-->|"HTTP / JSON"| API

    %% DATABASE CONNECTIONS
    DBL --> TOKENS
    DBL --> SERVICES

    %% LIVE CUSTOMER UPDATES
    PORTAL <-->|"WebSocket Updates"| WS

    %% DESIGN STYLING
    classDef user fill:#E8EDE3,stroke:#2E7D32,color:#0B2545,stroke-width:1.5px;
    classDef frontend fill:#F8F6EE,stroke:#0B2545,color:#0B2545,stroke-width:1.5px;
    classDef backend fill:#EAF0F6,stroke:#285D87,color:#0B2545,stroke-width:1.5px;
    classDef database fill:#E8EDE3,stroke:#2E7D32,color:#0B2545,stroke-width:1.5px;

    class ADMIN,CUSTOMER user;
    class DASH,PORTAL frontend;
    class API,QUEUE,DBL,WS,CM backend;
    class TOKENS,SERVICES database;

    style USERS fill:#F8F6EE,stroke:#2E7D32,stroke-width:2px
    style FRONTEND fill:#F8F6EE,stroke:#0B2545,stroke-width:2px
    style BACKEND fill:#F8F6EE,stroke:#285D87,stroke-width:2px
    style DATABASE fill:#F8F6EE,stroke:#2E7D32,stroke-width:2px
    style CORE fill:#FFFFFF,stroke:#AAB7C4
    style REALTIME fill:#FFFFFF,stroke:#AAB7C4

```


## 3. Component Responsibilities

### Frontend

**Admin Dashboard**
- Overview and operational statistics.
- Queue Management.
- Customer Records.
- Service Management.
- Analytics.

**Customer Portal**
- Service selection.
- Digital token generation.
- Existing-token lookup.
- Saved-token recovery.
- Queue status tracking.

### Backend

**FastAPI**
- Provides REST API endpoints.
- Validates token operations.
- Handles service management.
- Coordinates queue status transitions.

**WebSocket Connection Manager**
- Maintains service-specific WebSocket connections.
- Broadcasts queue updates to connected customers.
- Removes disconnected clients.

**Database Layer**
- Stores tokens and services in SQLite.
- Handles database transactions.
- Calculates queue positions and estimated waiting times.

## 4. Communication Flow

### Customer Registration

1. Customer opens the Customer Portal.
2. Customer selects a service and enters their name.
3. React sends a POST request to `/tokens`.
4. FastAPI creates a token using the database layer.
5. The token details are returned to the customer.

### Queue Management

1. Administrator selects a service.
2. Admin dashboard retrieves queue information.
3. Administrator calls, completes or cancels a token.
4. FastAPI validates and updates the token status.
5. The backend broadcasts the queue update through WebSockets.

### Customer Tracking

1. Customer retrieves an existing token.
2. The portal connects to the service-specific WebSocket.
3. Backend sends queue snapshots after relevant updates.
4. The customer portal updates token status and queue information.
5. API polling provides a fallback when the WebSocket is disconnected.

## 5. Local Development Configuration

| Component | Local Address |
|---|---|
| React Frontend | http://localhost:5173 |
| FastAPI Backend | http://127.0.0.1:8000 |
| API Documentation | http://127.0.0.1:8000/docs |
| SQLite Database | backend/app/queueflow.db |

## 6. Current Architecture Limitations

- SQLite is currently used for local persistence.
- WebSocket connections are managed in application memory.
- The current implementation is intended for local development and testing.
- Distributed messaging, production authentication and AWS deployment remain future work.

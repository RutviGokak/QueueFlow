
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import (
    FastAPI,
    HTTPException,
    WebSocket,
    WebSocketDisconnect
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

from . import database
from .connection_manager import manager


# ==================================================
# APPLICATION LIFESPAN
# ==================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    database.init_db()
    yield


# ==================================================
# APPLICATION CONFIGURATION
# ==================================================

app = FastAPI(
    title="QueueFlow API",
    description="Smart Queue Management System",
    version="1.0.0",
    lifespan=lifespan
)


# ==================================================
# CORS CONFIGURATION
# ==================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# ==================================================
# REAL-TIME QUEUE BROADCAST
# ==================================================

async def broadcast_queue_update(
    service_name: str,
    event: str,
    token_number: str = None
):
    """
    Send the latest queue information to all
    customers connected to a service.
    """

    tokens = database.get_tokens_by_service(
        service_name
    )

    message = {
        "event": event,
        "service_name": service_name,
        "token_number": token_number,
        "tokens": tokens
    }

    await manager.broadcast(
        service_name,
        message
    )


# ==================================================
# REQUEST MODELS
# ==================================================

class TokenRequest(BaseModel):

    customer_name: str = Field(
        min_length=2,
        max_length=50
    )

    service_name: str = Field(
        min_length=2,
        max_length=50
    )

    @field_validator(
        "customer_name",
        "service_name",
        mode="before"
    )
    @classmethod
    def validate_text(cls, value):

        if not isinstance(value, str):
            return value

        return value.strip()


class ServiceRequest(BaseModel):

    service_name: str = Field(
        min_length=2,
        max_length=50
    )

    @field_validator(
        "service_name",
        mode="before"
    )
    @classmethod
    def validate_service_name(cls, value):

        if isinstance(value, str):
            return value.strip()

        return value


# ==================================================
# RESPONSE MODELS
# ==================================================

class TokenResponse(BaseModel):

    token_number: str
    customer_name: str
    service_name: str
    status: str
    created_at: str

    queue_position: Optional[int] = None
    estimated_wait_minutes: Optional[int] = None

class ServiceResponse(BaseModel):

    service_name: str
    total_tokens: int
    waiting: int
    serving: int
    completed: int
    cancelled: int
    completion_rate: float

class TokenActionResponse(BaseModel):

    message: str
    token: TokenResponse


# ==================================================
# HOME AND HEALTH ENDPOINTS
# ==================================================

@app.get("/")
def home():

    return {
        "message": "Welcome to QueueFlow!"
    }


@app.get("/health")
def health_check():

    return {
        "status": "healthy"
    }


# ==================================================
# TOKEN MANAGEMENT
# ==================================================


@app.post(
    "/tokens",
    response_model=TokenResponse,
    status_code=201
)
async def generate_token(request: TokenRequest):

    token = database.create_token(
        request.customer_name,
        request.service_name
    )

    # Notify customers connected to this service
    await broadcast_queue_update(
        service_name=token["service_name"],
        event="customer_joined",
        token_number=token["token_number"]
    )

    return token


# ==================================================
# GET ALL TOKENS
# ==================================================

@app.get(
    "/tokens",
    response_model=list[TokenResponse]
)
def get_all_tokens():

    return database.get_all_tokens()


# ==================================================
# GET SINGLE TOKEN
# ==================================================

@app.get(
    "/tokens/{token_number}",
    response_model=TokenResponse
)
def get_token(token_number: str):

    token = database.get_token(token_number)

    if token is None:
        raise HTTPException(
            status_code=404,
            detail="Token not found"
        )

    return token

# ==================================================
# CUSTOMER TOKEN TRACKING
# ==================================================

@app.get(
    "/track/{token_number}",
    response_model=TokenResponse
)
def track_token(token_number: str):

    token = database.get_token(token_number)

    if token is None:
        raise HTTPException(
            status_code=404,
            detail="Token not found"
        )

    return token

# ==================================================
# QUEUE MANAGEMENT
# ==================================================


@app.post(
    "/queue/serve-next/{service_name}",
    response_model=TokenActionResponse
)
async def serve_next_customer(service_name: str):

    service_name = service_name.strip()

    if not service_name:
        raise HTTPException(
            status_code=400,
            detail="Service name cannot be empty"
        )

    result, token_number = database.serve_next_token(
        service_name
    )

    if result == "busy":
        raise HTTPException(
            status_code=409,
            detail=f"Token {token_number} is already being served"
        )

    if result == "empty":
        raise HTTPException(
            status_code=404,
            detail="No customers waiting for this service"
        )

    token = database.get_token(token_number)

    await broadcast_queue_update(
        service_name=token["service_name"],
        event="customer_called",
        token_number=token_number
    )

    return {
        "message": "Customer called successfully",
        "token": token
    }


# ==================================================
# COMPLETE TOKEN
# ==================================================


@app.patch(
    "/tokens/{token_number}/complete",
    response_model=TokenActionResponse
)
async def complete_token(token_number: str):

    existing_token = database.get_token(token_number)

    result = database.transition_token_status(
        token_number,
        "Serving",
        "Completed"
    )

    if result == "not_found":
        raise HTTPException(
            status_code=404,
            detail="Token not found"
        )

    if result == "invalid_status":
        raise HTTPException(
            status_code=400,
            detail="Only serving tokens can be completed"
        )

    token = database.get_token(token_number)

    await broadcast_queue_update(
        service_name=existing_token["service_name"],
        event="service_completed",
        token_number=token_number
    )

    return {
        "message": "Service completed",
        "token": token
    }


# ==================================================
# CANCEL TOKEN
# ==================================================


@app.patch(
    "/tokens/{token_number}/cancel",
    response_model=TokenActionResponse
)
async def cancel_token(token_number: str):

    existing_token = database.get_token(token_number)

    result = database.transition_token_status(
        token_number,
        "Waiting",
        "Cancelled"
    )

    if result == "not_found":
        raise HTTPException(
            status_code=404,
            detail="Token not found"
        )

    if result == "invalid_status":
        raise HTTPException(
            status_code=400,
            detail="Only waiting tokens can be cancelled"
        )

    token = database.get_token(token_number)

    await broadcast_queue_update(
        service_name=existing_token["service_name"],
        event="customer_cancelled",
        token_number=token_number
    )

    return {
        "message": "Token cancelled successfully",
        "token": token
    }



# ==================================================
# SERVICE REGISTRATION
# ==================================================

@app.post(
    "/services",
    status_code=201
)
def register_service(request: ServiceRequest):

    service = database.create_service(
        request.service_name
    )

    if service is None:

        raise HTTPException(
            status_code=409,
            detail="Service already exists"
        )

    return {
        "message": "Service registered successfully",
        "service": service
    }


# ==================================================
# DELETE SERVICE
# ==================================================

@app.delete("/services/{service_name}")
def remove_service(service_name: str):

    service_name = service_name.strip()

    if not service_name:
        raise HTTPException(
            status_code=400,
            detail="Service name cannot be empty"
        )

    result = database.delete_service(service_name)

    if result == "not_found":
        raise HTTPException(
            status_code=404,
            detail="Service not found"
        )

    if result == "has_tokens":
        raise HTTPException(
            status_code=409,
            detail="Cannot delete a service with existing token history"
        )

    return {
        "message": "Service deleted successfully"
    }


# ==================================================
# SERVICE DASHBOARD
# ==================================================


@app.get(
    "/services",
    response_model=list[ServiceResponse]
)
def get_services():

    registered_services = database.get_all_services()
    tokens = database.get_all_tokens()

    services = {}

    # Initialize all registered services
    for service in registered_services:

        name = service["service_name"]

        services[name] = {
            "service_name": name,
            "total_tokens": 0,
            "waiting": 0,
            "serving": 0,
            "completed": 0,
            "cancelled": 0,
            "completion_rate": 0.0
        }

    # Calculate service statistics
    for token in tokens:

        name = token["service_name"]

        if name not in services:

            services[name] = {
                "service_name": name,
                "total_tokens": 0,
                "waiting": 0,
                "serving": 0,
                "completed": 0,
                "cancelled": 0,
                "completion_rate": 0.0
            }

        services[name]["total_tokens"] += 1

        status = token["status"].lower()

        if status in services[name]:
            services[name][status] += 1

    # Calculate completion percentage
    for service in services.values():

        total = service["total_tokens"]

        if total > 0:
            service["completion_rate"] = round(
                (service["completed"] / total) * 100,
                2
            )

    return list(services.values())

# ==================================================
# SERVICE-SPECIFIC QUEUE
# ==================================================

@app.get(
    "/services/{service_name}/queue",
    response_model=list[TokenResponse]
)
def get_service_queue(service_name: str):

    service_name = service_name.strip()

    if not service_name:
        raise HTTPException(
            status_code=400,
            detail="Service name cannot be empty"
        )

    # Check whether the service is registered
    registered_services = database.get_all_services()

    service_exists = any(
        service["service_name"].lower() == service_name.lower()
        for service in registered_services
    )

    if not service_exists:
        raise HTTPException(
            status_code=404,
            detail="Service not found"
        )

    # Return the queue, even when it is empty
    return database.get_tokens_by_service(service_name)



# ==================================================
# WEBSOCKET - REAL-TIME QUEUE UPDATES
# ==================================================

@app.websocket("/ws/queue/{service_name}")
async def queue_websocket(
    websocket: WebSocket,
    service_name: str
):

    service_name = service_name.strip()

    if not service_name:
        await websocket.close(code=1008)
        return

    # Verify that the service exists
    registered_services = database.get_all_services()

    service_exists = any(
        service["service_name"].lower() == service_name.lower()
        for service in registered_services
    )

    if not service_exists:
        await websocket.close(code=1008)
        return

    # Connect customer
    await manager.connect(
        websocket,
        service_name
    )

    try:

        # Send the current queue immediately
        await websocket.send_json({
            "event": "queue_snapshot",
            "service_name": service_name,
            "tokens": database.get_tokens_by_service(
                service_name
            )
        })

        # Keep the connection alive
        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:

        manager.disconnect(
            websocket,
            service_name
        )

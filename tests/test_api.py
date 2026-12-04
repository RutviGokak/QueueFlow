from concurrent.futures import ThreadPoolExecutor
from fastapi.testclient import TestClient

from backend.app.main import app


client = TestClient(app)


# ==================================================
# 1. HOME ENDPOINT TEST
# ==================================================

def test_home():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["message"] == "Welcome to QueueFlow!"


# ==================================================
# 2. HEALTH CHECK TEST
# ==================================================

def test_health():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


# ==================================================
# 3. INVALID CUSTOMER NAME TEST
# ==================================================

def test_invalid_customer_name():
    response = client.post(
        "/tokens",
        json={
            "customer_name": "A",
            "service_name": "Dental Consultation"
        }
    )

    assert response.status_code == 422


# ==================================================
# 4. EMPTY SERVICE NAME TEST
# ==================================================

def test_empty_service_name():
    response = client.post(
        "/tokens",
        json={
            "customer_name": "Ananya",
            "service_name": ""
        }
    )

    assert response.status_code == 422


# ==================================================
# 5. TOKEN LIFECYCLE TEST
# ==================================================

def test_token_lifecycle():

    service = "Testing Service"

    # Create two customers
    first = client.post(
        "/tokens",
        json={
            "customer_name": "Ananya",
            "service_name": service
        }
    )

    second = client.post(
        "/tokens",
        json={
            "customer_name": "Rahul",
            "service_name": service
        }
    )

    assert first.status_code == 201
    assert second.status_code == 201

    first_token = first.json()["token_number"]
    second_token = second.json()["token_number"]

    # Serve the first customer
    served = client.post(
        f"/queue/serve-next/{service}"
    )

    assert served.status_code == 200
    assert served.json()["token"]["token_number"] == first_token

    # Complete the first customer's token
    completed = client.patch(
        f"/tokens/{first_token}/complete"
    )

    assert completed.status_code == 200

    # Cancel the second customer's token
    cancelled = client.patch(
        f"/tokens/{second_token}/cancel"
    )

    assert cancelled.status_code == 200

    # Verify final statuses
    first_result = client.get(
        f"/tokens/{first_token}"
    )

    second_result = client.get(
        f"/tokens/{second_token}"
    )

    assert first_result.json()["status"] == "Completed"
    assert second_result.json()["status"] == "Cancelled"


# ==================================================
# 6. INDEPENDENT SERVICE QUEUES TEST
# ==================================================

def test_independent_service_queues():

    # Create General Consultation customer
    general_created = client.post(
        "/tokens",
        json={
            "customer_name": "Aarav",
            "service_name": "General Consultation"
        }
    )

    # Create Dental Consultation customer
    dental_created = client.post(
        "/tokens",
        json={
            "customer_name": "Meera",
            "service_name": "Dental Consultation"
        }
    )

    assert general_created.status_code == 201
    assert dental_created.status_code == 201

    # Serve General Consultation
    general = client.post(
        "/queue/serve-next/General Consultation"
    )

    # Serve Dental Consultation independently
    dental = client.post(
        "/queue/serve-next/Dental Consultation"
    )

    assert general.status_code == 200
    assert dental.status_code == 200

    assert general.json()["token"]["customer_name"] == "Aarav"
    assert dental.json()["token"]["customer_name"] == "Meera"

    assert general.json()["token"]["status"] == "Serving"
    assert dental.json()["token"]["status"] == "Serving"


# ==================================================
# 7. EMPTY AND BUSY QUEUE TEST
# ==================================================

def test_queue_busy_and_empty():

    service = "Radiology"

    # Empty queue should return 404
    empty = client.post(
        f"/queue/serve-next/{service}"
    )

    assert empty.status_code == 404

    # Create two customers
    first_created = client.post(
        "/tokens",
        json={
            "customer_name": "Kiran",
            "service_name": service
        }
    )

    second_created = client.post(
        "/tokens",
        json={
            "customer_name": "Sneha",
            "service_name": service
        }
    )

    assert first_created.status_code == 201
    assert second_created.status_code == 201

    # Serve the first customer
    first = client.post(
        f"/queue/serve-next/{service}"
    )

    assert first.status_code == 200

    # Another serving request should return 409
    busy = client.post(
        f"/queue/serve-next/{service}"
    )

    assert busy.status_code == 409

    # Complete the first customer
    token_number = first.json()["token"]["token_number"]

    completed = client.patch(
        f"/tokens/{token_number}/complete"
    )

    assert completed.status_code == 200

    # Serve the second customer
    second = client.post(
        f"/queue/serve-next/{service}"
    )

    assert second.status_code == 200
    assert second.json()["token"]["customer_name"] == "Sneha"


# ==================================================
# 8. SERVICE DASHBOARD TEST
# ==================================================

def test_service_dashboard():

    service = "Cardiology"

    # Create two customers
    first = client.post(
        "/tokens",
        json={
            "customer_name": "Riya",
            "service_name": service
        }
    )

    second = client.post(
        "/tokens",
        json={
            "customer_name": "Arjun",
            "service_name": service
        }
    )

    assert first.status_code == 201
    assert second.status_code == 201

    # Serve the first customer
    served = client.post(
        f"/queue/serve-next/{service}"
    )

    assert served.status_code == 200

    # Check service statistics
    services = client.get("/services")

    assert services.status_code == 200

    cardiology = next(
        item for item in services.json()
        if item["service_name"] == service
    )

    assert cardiology["waiting"] == 1
    assert cardiology["serving"] == 1

    # Check individual service queue
    queue = client.get(
        f"/services/{service}/queue"
    )

    assert queue.status_code == 200
    assert len(queue.json()) == 2


# ==================================================
# 9. QUEUE POSITION AND WAITING TIME TEST
# ==================================================

def test_queue_positions_and_wait_time():

    service = "Neurology"

    # Create three customers
    for name in ["Aditi", "Varun", "Neha"]:

        response = client.post(
            "/tokens",
            json={
                "customer_name": name,
                "service_name": service
            }
        )

        assert response.status_code == 201

    # Serve the first customer
    served = client.post(
        f"/queue/serve-next/{service}"
    )

    assert served.status_code == 200
    assert served.json()["token"]["customer_name"] == "Aditi"

    # Retrieve service queue
    response = client.get(
        f"/services/{service}/queue"
    )

    assert response.status_code == 200

    tokens = response.json()

    varun = next(
        t for t in tokens
        if t["customer_name"] == "Varun"
    )

    neha = next(
        t for t in tokens
        if t["customer_name"] == "Neha"
    )

    # Verify queue positions
    assert varun["queue_position"] == 1
    assert neha["queue_position"] == 2

    # Verify estimated waiting time
    assert varun["estimated_wait_minutes"] == 10
    assert neha["estimated_wait_minutes"] == 15


# ==================================================
# 10. UNKNOWN TOKEN TEST
# ==================================================

def test_unknown_token():

    # Retrieve nonexistent token
    response = client.get("/tokens/Q99999")

    assert response.status_code == 404

    # Complete nonexistent token
    completed = client.patch(
        "/tokens/Q99999/complete"
    )

    assert completed.status_code == 404

    # Cancel nonexistent token
    cancelled = client.patch(
        "/tokens/Q99999/cancel"
    )

    assert cancelled.status_code == 404


# ==================================================
# 11. COMPLETE TOKEN TWICE TEST
# ==================================================

def test_cannot_complete_token_twice():

    service = "Dermatology"

    # Create customer
    created = client.post(
        "/tokens",
        json={
            "customer_name": "Isha",
            "service_name": service
        }
    )

    assert created.status_code == 201

    token_number = created.json()["token_number"]

    # Serve customer
    served = client.post(
        f"/queue/serve-next/{service}"
    )

    assert served.status_code == 200

    # First completion
    first_completion = client.patch(
        f"/tokens/{token_number}/complete"
    )

    assert first_completion.status_code == 200

    # Second completion should fail
    second_completion = client.patch(
        f"/tokens/{token_number}/complete"
    )

    assert second_completion.status_code == 400


# ==================================================
# 12. CANCEL TOKEN TWICE TEST
# ==================================================

def test_cannot_cancel_token_twice():

    # Create customer
    created = client.post(
        "/tokens",
        json={
            "customer_name": "Rohan",
            "service_name": "Dermatology"
        }
    )

    assert created.status_code == 201

    token_number = created.json()["token_number"]

    # First cancellation
    first_cancel = client.patch(
        f"/tokens/{token_number}/cancel"
    )

    assert first_cancel.status_code == 200

    # Second cancellation should fail
    second_cancel = client.patch(
        f"/tokens/{token_number}/cancel"
    )

    assert second_cancel.status_code == 400


def test_concurrent_serve_requests():

    service = "Emergency"

    # Create two waiting customers
    first = client.post(
        "/tokens",
        json={
            "customer_name": "Customer One",
            "service_name": service
        }
    )

    second = client.post(
        "/tokens",
        json={
            "customer_name": "Customer Two",
            "service_name": service
        }
    )

    assert first.status_code == 201
    assert second.status_code == 201

    # Send two serving requests concurrently
    def serve_customer():
        return client.post(
            f"/queue/serve-next/{service}"
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [
            executor.submit(serve_customer),
            executor.submit(serve_customer)
        ]

        responses = [
            future.result()
            for future in futures
        ]

    # Exactly one request should succeed
    status_codes = sorted(
        response.status_code
        for response in responses
    )

    assert status_codes == [200, 409]

    # Only one customer should be Serving
    queue = client.get(
        f"/services/{service}/queue"
    )

    serving_customers = [
        token for token in queue.json()
        if token["status"] == "Serving"
    ]

    assert len(serving_customers) == 1


# ==================================================
# SERVICE MANAGEMENT TESTS
# ==================================================

def test_register_service():

    response = client.post(
        "/services",
        json={
            "service_name": "General Consultation"
        }
    )

    assert response.status_code == 201

    data = response.json()

    assert data["message"] == "Service registered successfully"
    assert data["service"]["service_name"] == "General Consultation"


def test_duplicate_service_registration():

    client.post(
        "/services",
        json={
            "service_name": "Dental Consultation"
        }
    )

    response = client.post(
        "/services",
        json={
            "service_name": "dental consultation"
        }
    )

    assert response.status_code == 409


def test_registered_services_dashboard():

    client.post(
        "/services",
        json={
            "service_name": "General Consultation"
        }
    )

    response = client.get("/services")

    assert response.status_code == 200

    services = response.json()

    assert len(services) == 1

    assert services[0]["service_name"] == "General Consultation"
    assert services[0]["waiting"] == 0
    assert services[0]["serving"] == 0


def test_delete_service():

    client.post(
        "/services",
        json={
            "service_name": "Temporary Service"
        }
    )

    response = client.delete(
        "/services/Temporary Service"
    )

    assert response.status_code == 200

    services = client.get("/services").json()

    assert len(services) == 0


# ==================================================
# SERVICE STATISTICS TESTS
# ==================================================

def test_service_statistics():

    service = "General Consultation"

    # Register service
    registration = client.post(
        "/services",
        json={"service_name": service}
    )

    assert registration.status_code == 201

    # Create four customer tokens
    customers = [
        "Ananya",
        "Rahul",
        "Priya",
        "Karan"
    ]

    for customer in customers:
        response = client.post(
            "/tokens",
            json={
                "customer_name": customer,
                "service_name": service
            }
        )

        assert response.status_code == 201

    # Serve the first customer
    serve_response = client.post(
        f"/queue/serve-next/{service}"
    )

    assert serve_response.status_code == 200

    serving_token = serve_response.json()["token"]["token_number"]

    # Complete the first customer's service
    complete_response = client.patch(
        f"/tokens/{serving_token}/complete"
    )

    assert complete_response.status_code == 200

    # Cancel the last customer
    tokens = client.get("/tokens").json()
    last_token = tokens[-1]["token_number"]

    cancel_response = client.patch(
        f"/tokens/{last_token}/cancel"
    )

    assert cancel_response.status_code == 200

    # Retrieve dashboard statistics
    dashboard = client.get("/services")

    assert dashboard.status_code == 200

    service_data = dashboard.json()[0]

    assert service_data["service_name"] == service
    assert service_data["total_tokens"] == 4
    assert service_data["waiting"] == 2
    assert service_data["serving"] == 0
    assert service_data["completed"] == 1
    assert service_data["cancelled"] == 1
    assert service_data["completion_rate"] == 25.0


# ==================================================
# WEBSOCKET TESTS
# ==================================================

def test_realtime_queue_updates():

    service = "General Consultation"

    # Create two customers before connecting
    first = client.post(
        "/tokens",
        json={
            "customer_name": "Ananya",
            "service_name": service
        }
    )

    second = client.post(
        "/tokens",
        json={
            "customer_name": "Rahul",
            "service_name": service
        }
    )

    assert first.status_code == 201
    assert second.status_code == 201

    first_token = first.json()["token_number"]
    second_token = second.json()["token_number"]

    # Connect to the service WebSocket
    with client.websocket_connect(
        f"/ws/queue/{service}"
    ) as websocket:

        # 1. Verify initial queue snapshot
        snapshot = websocket.receive_json()

        assert snapshot["event"] == "queue_snapshot"
        assert snapshot["service_name"] == service
        assert len(snapshot["tokens"]) == 2

        # 2. Generate another token
        third = client.post(
            "/tokens",
            json={
                "customer_name": "Priya",
                "service_name": service
            }
        )

        assert third.status_code == 201

        joined_event = websocket.receive_json()

        assert joined_event["event"] == "customer_joined"
        assert joined_event["token_number"] == third.json()["token_number"]

        # 3. Call the next customer
        serve = client.post(
            f"/queue/serve-next/{service}"
        )

        assert serve.status_code == 200

        called_event = websocket.receive_json()

        assert called_event["event"] == "customer_called"
        assert called_event["token_number"] == first_token

        # 4. Complete the serving customer
        complete = client.patch(
            f"/tokens/{first_token}/complete"
        )

        assert complete.status_code == 200

        completed_event = websocket.receive_json()

        assert completed_event["event"] == "service_completed"
        assert completed_event["token_number"] == first_token

        # 5. Cancel the second customer
        cancel = client.patch(
            f"/tokens/{second_token}/cancel"
        )

        assert cancel.status_code == 200

        cancelled_event = websocket.receive_json()

        assert cancelled_event["event"] == "customer_cancelled"
        assert cancelled_event["token_number"] == second_token

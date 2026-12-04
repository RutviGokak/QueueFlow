
import os
import sqlite3

from contextlib import contextmanager
from pathlib import Path


# ==================================================
# DATABASE CONFIGURATION
# ==================================================

DB_PATH = Path(
    os.getenv(
        "QUEUEFLOW_DB_PATH",
        Path(__file__).resolve().parent / "queueflow.db"
    )
)

DB_PATH.parent.mkdir(parents=True, exist_ok=True)


# ==================================================
# DATABASE CONNECTION
# ==================================================

@contextmanager
def get_connection():

    connection = sqlite3.connect(
        DB_PATH,
        timeout=10
    )

    connection.row_factory = sqlite3.Row

    try:
        yield connection
        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


# ==================================================
# DATABASE INITIALIZATION
# ==================================================

def init_db():

    with get_connection() as conn:

        # Customer tokens table
        conn.execute("""
            CREATE TABLE IF NOT EXISTS tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                token_number TEXT UNIQUE,
                customer_name TEXT NOT NULL,
                service_name TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Waiting',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Registered services table
        conn.execute("""
            CREATE TABLE IF NOT EXISTS services (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                service_name TEXT NOT NULL UNIQUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        # Index for service-specific queue operations
        conn.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_tokens_service_status_id
            ON tokens (service_name, status, id)
        """)

        # Index for status and service filtering
        conn.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_tokens_status_service
            ON tokens (status, service_name)
        """)

        # Migrate existing services from old token records
        conn.execute("""
            INSERT OR IGNORE INTO services (service_name)
            SELECT DISTINCT TRIM(service_name)
            FROM tokens
            WHERE TRIM(service_name) != ''
        """)

# ==================================================
# SERVICE MANAGEMENT
# ==================================================

def create_service(service_name):

    service_name = service_name.strip()

    with get_connection() as conn:

        conn.execute("BEGIN IMMEDIATE")

        existing = conn.execute("""
            SELECT id
            FROM services
            WHERE LOWER(service_name) = LOWER(?)
        """, (service_name,)).fetchone()

        if existing:
            return None

        cursor = conn.execute("""
            INSERT INTO services (service_name)
            VALUES (?)
        """, (service_name,))

        service_id = cursor.lastrowid

        row = conn.execute("""
            SELECT *
            FROM services
            WHERE id = ?
        """, (service_id,)).fetchone()

    return dict(row)


def get_all_services():

    with get_connection() as conn:

        rows = conn.execute("""
            SELECT *
            FROM services
            ORDER BY service_name
        """).fetchall()

    return [
        dict(row)
        for row in rows
    ]


def delete_service(service_name):

    with get_connection() as conn:

        conn.execute("BEGIN IMMEDIATE")

        service = conn.execute("""
            SELECT service_name
            FROM services
            WHERE LOWER(service_name) = LOWER(?)
        """, (service_name,)).fetchone()

        if service is None:
            return "not_found"

        # Preserve services that have token history
        token = conn.execute("""
            SELECT id
            FROM tokens
            WHERE LOWER(service_name) = LOWER(?)
            LIMIT 1
        """, (service_name,)).fetchone()

        if token:
            return "has_tokens"

        conn.execute("""
            DELETE FROM services
            WHERE LOWER(service_name) = LOWER(?)
        """, (service_name,))

        return "success"

# ==================================================
# QUEUE INFORMATION CALCULATION
# ==================================================

SERVICE_TIME_MINUTES = 5


def add_queue_details(tokens):
    """
    Calculate queue position and estimated waiting time
    separately for each service.
    """

    service_counts = {}

    # Count currently serving customers per service
    for token in tokens:

        service = token["service_name"]

        if service not in service_counts:

            service_counts[service] = {
                "serving": 0,
                "waiting": 0
            }

        if token["status"] == "Serving":
            service_counts[service]["serving"] += 1

    # Calculate waiting positions
    for token in tokens:

        service = token["service_name"]

        if token["status"] == "Waiting":

            service_counts[service]["waiting"] += 1

            position = service_counts[service]["waiting"]
            serving = service_counts[service]["serving"]

            token["queue_position"] = position

            token["estimated_wait_minutes"] = (
                serving + position
            ) * SERVICE_TIME_MINUTES

        else:

            token["queue_position"] = None
            token["estimated_wait_minutes"] = None

    return tokens


# ==================================================
# CREATE TOKEN
# ==================================================

def create_token(customer_name, service_name):

    customer_name = customer_name.strip()
    service_name = service_name.strip()

    with get_connection() as conn:

        # Automatically register the service
        conn.execute("""
            INSERT OR IGNORE INTO services (service_name)
            VALUES (?)
        """, (service_name,))

        # Create customer token
        cursor = conn.execute("""
            INSERT INTO tokens (
                customer_name,
                service_name
            )
            VALUES (?, ?)
        """, (
            customer_name,
            service_name
        ))

        token_id = cursor.lastrowid

        token_number = f"Q{token_id:03d}"

        # Assign token number
        conn.execute("""
            UPDATE tokens
            SET token_number = ?
            WHERE id = ?
        """, (
            token_number,
            token_id
        ))

    return get_token(token_number)


# ==================================================
# GET ALL TOKENS
# ==================================================

def get_all_tokens():

    with get_connection() as conn:

        rows = conn.execute("""
            SELECT *
            FROM tokens
            ORDER BY id
        """).fetchall()

    tokens = [
        dict(row)
        for row in rows
    ]

    return add_queue_details(tokens)


# ==================================================
# GET TOKENS BY SERVICE
# ==================================================

def get_tokens_by_service(service_name):

    with get_connection() as conn:

        rows = conn.execute("""
            SELECT *
            FROM tokens
            WHERE LOWER(service_name) = LOWER(?)
            ORDER BY id
        """, (service_name,)).fetchall()

    tokens = [
        dict(row)
        for row in rows
    ]

    return add_queue_details(tokens)


# ==================================================
# GET SINGLE TOKEN
# ==================================================

def get_token(token_number):

    with get_connection() as conn:

        row = conn.execute("""
            SELECT *
            FROM tokens
            WHERE token_number = ?
        """, (token_number,)).fetchone()

        if row is None:
            return None

        token = dict(row)

        # Retrieve only this token's service queue
        rows = conn.execute("""
            SELECT *
            FROM tokens
            WHERE LOWER(service_name) = LOWER(?)
            ORDER BY id
        """, (token["service_name"],)).fetchall()

    service_tokens = [
        dict(item)
        for item in rows
    ]

    service_tokens = add_queue_details(service_tokens)

    for item in service_tokens:

        if item["token_number"] == token_number:
            return item

    return None


# ==================================================
# TRANSITION TOKEN STATUS
# ==================================================

def transition_token_status(
    token_number,
    expected_status,
    new_status
):
    """
    Atomically check and update a token's status.
    """

    with get_connection() as conn:

        conn.execute("BEGIN IMMEDIATE")

        row = conn.execute("""
            SELECT status
            FROM tokens
            WHERE token_number = ?
        """, (token_number,)).fetchone()

        if row is None:
            return "not_found"

        if row["status"] != expected_status:
            return "invalid_status"

        conn.execute("""
            UPDATE tokens
            SET status = ?
            WHERE token_number = ?
              AND status = ?
        """, (
            new_status,
            token_number,
            expected_status
        ))

        return "success"


# ==================================================
# SERVE NEXT CUSTOMER
# ==================================================

def serve_next_token(service_name):
    """
    Atomically serve the next waiting customer.

    Only one customer can have Serving status
    per service at a time.
    """

    with get_connection() as conn:

        conn.execute("BEGIN IMMEDIATE")

        # Check whether a customer is already serving
        current = conn.execute("""
            SELECT token_number
            FROM tokens
            WHERE status = 'Serving'
              AND LOWER(service_name) = LOWER(?)
            LIMIT 1
        """, (service_name,)).fetchone()

        if current:
            return "busy", current["token_number"]

        # Find the earliest waiting customer
        row = conn.execute("""
            SELECT token_number
            FROM tokens
            WHERE status = 'Waiting'
              AND LOWER(service_name) = LOWER(?)
            ORDER BY id
            LIMIT 1
        """, (service_name,)).fetchone()

        if not row:
            return "empty", None

        token_number = row["token_number"]

        # Update customer status
        cursor = conn.execute("""
            UPDATE tokens
            SET status = 'Serving'
            WHERE token_number = ?
              AND status = 'Waiting'
        """, (token_number,))

        if cursor.rowcount != 1:

            raise RuntimeError(
                "Unable to serve the selected customer"
            )

        return "success", token_number


# ==================================================
# DELETE ALL TOKENS
# ==================================================

def delete_all_tokens():

    with get_connection() as conn:

        conn.execute("""
            DELETE FROM tokens
        """)

        conn.execute("""
            DELETE FROM sqlite_sequence
            WHERE name = 'tokens'
        """)

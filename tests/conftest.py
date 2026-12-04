
import os
from pathlib import Path

import pytest


TEST_DB_PATH = (
    Path(__file__).resolve().parent / "test_queueflow.db"
)

TEST_DB_PATH.parent.mkdir(
    parents=True,
    exist_ok=True
)

os.environ["QUEUEFLOW_DB_PATH"] = str(TEST_DB_PATH)


@pytest.fixture(autouse=True)
def reset_test_database():

    from backend.app import database

    database.init_db()

    with database.get_connection() as conn:

        conn.execute("DELETE FROM tokens")
        conn.execute("DELETE FROM services")

        conn.execute("""
            DELETE FROM sqlite_sequence
            WHERE name IN ('tokens', 'services')
        """)

    yield

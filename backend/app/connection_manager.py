
from fastapi import WebSocket


class ConnectionManager:
    """
    Manages WebSocket connections separately
    for each service queue.
    """

    def __init__(self):

        self.active_connections = {}

    # ==============================================
    # CONNECT CUSTOMER
    # ==============================================

    async def connect(
        self,
        websocket: WebSocket,
        service_name: str
    ):

        await websocket.accept()

        service_key = service_name.lower()

        if service_key not in self.active_connections:

            self.active_connections[service_key] = set()

        self.active_connections[service_key].add(websocket)

    # ==============================================
    # DISCONNECT CUSTOMER
    # ==============================================

    def disconnect(
        self,
        websocket: WebSocket,
        service_name: str
    ):

        service_key = service_name.lower()

        connections = self.active_connections.get(
            service_key
        )

        if connections:

            connections.discard(websocket)

            if not connections:

                del self.active_connections[service_key]

    # ==============================================
    # BROADCAST MESSAGE
    # ==============================================

    async def broadcast(
        self,
        service_name: str,
        message: dict
    ):

        service_key = service_name.lower()

        connections = self.active_connections.get(
            service_key,
            set()
        )

        disconnected = []

        for connection in list(connections):

            try:

                await connection.send_json(message)

            except Exception:

                disconnected.append(connection)

        # Remove disconnected customers
        for connection in disconnected:

            self.disconnect(
                connection,
                service_name
            )


# ==============================================
# GLOBAL CONNECTION MANAGER
# ==============================================

manager = ConnectionManager()

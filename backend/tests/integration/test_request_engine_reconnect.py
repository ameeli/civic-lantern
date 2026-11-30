"""The request engine must survive the database closing its pooled connections.

An autosuspending Postgres (Neon) terminates every open connection when it
suspends while idle. The API keeps running with those dead connections in its
pool, so the first request after a suspend used to check one out and fail
with a 500 ("connection is closed"), which blanked the frontend's homepage
until a refresh.
"""

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import async_sessionmaker

from civic_lantern.api.deps import get_db
from civic_lantern.core.config import get_settings
from civic_lantern.db.session import create_request_engine
from civic_lantern.main import app

TEST_API_KEY = "test-api-key"
CANDIDATES_URL = str(app.url_path_for("list_candidates"))


@pytest_asyncio.fixture
async def request_engine(test_database_url):
    engine = create_request_engine(test_database_url)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def api_client(async_db, request_engine):
    """The real app, its DB sessions drawn from a request engine on the test DB.

    Depends on async_db so the tables the endpoint reads exist.
    """
    sessions = async_sessionmaker(bind=request_engine, expire_on_commit=False)

    async def _get_db():
        async with sessions() as session:
            yield session

    settings = get_settings().model_copy(update={"API_KEYS": TEST_API_KEY})
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_db] = _get_db
    # raise_app_exceptions=False: an unhandled error must surface as the 500
    # a real client gets, not as an exception raised into the test.
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"Authorization": f"Bearer {TEST_API_KEY}"},
    ) as client:
        yield client
    app.dependency_overrides.clear()


@pytest.mark.integration
@pytest.mark.asyncio
async def test_request_after_server_closed_pooled_connections_succeeds(
    api_client, async_db, request_engine
):
    server_pids: list[int] = []

    @event.listens_for(request_engine.sync_engine, "connect")
    def _record_pid(dbapi_connection, _connection_record):
        server_pids.append(dbapi_connection.driver_connection.get_server_pid())

    first = await api_client.get(CANDIDATES_URL)
    assert first.status_code == 200
    assert server_pids, "the first request should have opened a pooled connection"

    # What an autosuspending DB does to the pool: close its connections
    # server-side while the API keeps them pooled. Only this engine's
    # connections are terminated, so other sessions on the DB are untouched.
    result = await async_db.execute(
        text(
            "SELECT pg_terminate_backend(pid)"
            " FROM unnest(CAST(:pids AS int[])) AS pid"
        ),
        {"pids": server_pids},
    )
    assert all(result.scalars().all())

    second = await api_client.get(CANDIDATES_URL)
    assert second.status_code == 200

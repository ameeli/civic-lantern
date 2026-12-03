"""The migration chain must roll back as cleanly as it rolls forward.

`downgrade base` has to leave nothing behind and a fresh `upgrade head` has
to rebuild the same schema, so the database can be rolled back and the chain
re-applied without hand repair.
"""

from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import Connection, Engine, create_engine, make_url, text

from alembic import command

BACKEND_DIR = Path(__file__).resolve().parents[2]

# Every schema object a migration creates, as comparable rows. Catalog
# queries rather than the SQLAlchemy inspector, because the inspector skips
# triggers and enum types that downgrades are prone to forget.
SCHEMA_QUERIES = {
    "relations": """
        SELECT c.relname, c.relkind, pg_get_viewdef(c.oid)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'S')
          AND c.relname <> 'alembic_version'
    """,
    "columns": """
        SELECT table_name, column_name, data_type, udt_name, is_nullable,
               column_default, character_maximum_length, numeric_precision,
               numeric_scale
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name <> 'alembic_version'
    """,
    "constraints": """
        SELECT c.conrelid::regclass::text, c.conname, pg_get_constraintdef(c.oid)
        FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
        WHERE n.nspname = 'public' AND c.conrelid <> 0
          AND c.conrelid::regclass::text <> 'alembic_version'
    """,
    "indexes": """
        SELECT tablename, indexname, indexdef FROM pg_indexes
        WHERE schemaname = 'public' AND tablename <> 'alembic_version'
    """,
    "triggers": """
        SELECT t.tgrelid::regclass::text, t.tgname, pg_get_triggerdef(t.oid)
        FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND NOT t.tgisinternal
    """,
    "enum_types": """
        SELECT t.typname, e.enumsortorder, e.enumlabel
        FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'public'
    """,
    "functions": """
        SELECT p.proname, pg_get_functiondef(p.oid)
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
    """,
}


def schema_snapshot(connection: Connection) -> dict[str, list[tuple]]:
    """Return every public schema object, sorted so snapshots compare equal."""
    return {
        kind: sorted((tuple(row) for row in connection.execute(text(query))), key=repr)
        for kind, query in SCHEMA_QUERIES.items()
    }


@pytest.fixture
def migration_engine(
    test_database_url: str, monkeypatch: pytest.MonkeyPatch
) -> Iterator[Engine]:
    """A sync engine on the table-free test database, emptied again afterwards."""
    # env.py lets this override the URL we hand it; never migrate anything else.
    monkeypatch.delenv("ALEMBIC_DATABASE_URL", raising=False)
    url = make_url(test_database_url).set(drivername="postgresql+psycopg2")
    engine = create_engine(url)
    # Other tests' drop_all() leaves set_updated_at() behind, which the
    # migrations replace; tables would mean rolling back someone's data.
    with engine.connect() as connection:
        tables = connection.execute(
            text("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")
        ).scalars()
        leftover = sorted(tables)
    if leftover:
        engine.dispose()
        pytest.fail(f"test database still has tables: {leftover}")
    yield engine
    command.downgrade(alembic_config(engine), "base")
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS alembic_version"))
    engine.dispose()


def alembic_config(engine: Engine) -> Config:
    """Alembic config for the backend's migrations, pointed at the engine's DB.

    Built without alembic.ini so env.py skips fileConfig(), which would
    disable the loggers other tests capture.
    """
    config = Config()
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    config.set_main_option(
        "sqlalchemy.url", engine.url.render_as_string(hide_password=False)
    )
    return config


@pytest.mark.integration
def test_full_chain_rolls_back_and_forward(migration_engine: Engine) -> None:
    config = alembic_config(migration_engine)

    command.upgrade(config, "head")
    with migration_engine.connect() as connection:
        at_head = schema_snapshot(connection)

    command.downgrade(config, "base")
    with migration_engine.connect() as connection:
        assert schema_snapshot(connection) == schema_snapshot_of_nothing()

    command.upgrade(config, "head")
    with migration_engine.connect() as connection:
        assert schema_snapshot(connection) == at_head


def schema_snapshot_of_nothing() -> dict[str, list[tuple]]:
    """The snapshot of a database with no schema objects."""
    return {kind: [] for kind in SCHEMA_QUERIES}

from logging.config import fileConfig

from alembic import context

from app import models  # noqa: F401  (registers the tables in Base.metadata)
from app.database import Base, engine

fileConfig(context.config.config_file_name, disable_existing_loggers=False)

with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata, compare_server_default=True)
    with context.begin_transaction():
        context.run_migrations()

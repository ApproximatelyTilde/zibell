import asyncio         as AsyncIO
import sys             as System
import sqlalchemy      as SQLAlchemy
import Server.Config   as Config
import Server.Database as Database
import Server.Models   as Models

async def ResetDatabase() -> None:
    if Config.GLOBAL_SETTINGS.ENVIRONMENT != "development":
        System.stdout.write("FAILED.")
        System.exit(1)

    _                             = Models
    RegisteredTables : list[str]  = sorted(Database.Base.metadata.tables.keys())

    async with Database.ASYNC_ENGINE.begin() as DatabaseConnection:
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TABLE IF EXISTS \"Aliases\" CASCADE;"))
        await DatabaseConnection.run_sync(Database.Base.metadata.drop_all)
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS \"UserRole\" CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS \"GameSystemType\" CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS \"EntityType\" CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS \"StoryMembershipStatus\" CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS \"MailCategory\" CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS userrole CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS gamesystemtype CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS entitytype CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS storymembershipstatus CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("DROP TYPE IF EXISTS mailcategory CASCADE;"))
        await DatabaseConnection.execute(SQLAlchemy.text("CREATE EXTENSION IF NOT EXISTS pg_trgm;"))
        await DatabaseConnection.run_sync(Database.Base.metadata.create_all)

    System.stdout.write(f"SUCCESS. Tables ({len(RegisteredTables)}): {", ".join(RegisteredTables)}\n")
    await Database.ASYNC_ENGINE.dispose()

def Main() -> None:
    AsyncIO.run(ResetDatabase())

if __name__ == "__main__":
    Main()

import datetime                       as DateTime
import uuid                           as UUID
import sqlalchemy                     as SQLAlchemy
import sqlalchemy.dialects.postgresql as PostgreSQL
import sqlalchemy.orm                 as ORM
import Server.Database                as Database

class ServerSettings(Database.Base):
    __tablename__                                       = "ServerSettings"
    ID                  : ORM.Mapped[UUID.UUID]         = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), primary_key = True, default = UUID.uuid7, server_default = SQLAlchemy.text("uuidv7()"))
    GuildID             : ORM.Mapped[str]               = ORM.mapped_column(SQLAlchemy.String(64), unique = True, index = True, nullable = False)
    MacroMasterRoleID   : ORM.Mapped[str | None]        = ORM.mapped_column(SQLAlchemy.String(64), nullable = True)
    MacroMasterRoleName : ORM.Mapped[str]               = ORM.mapped_column(SQLAlchemy.String(100), default = "Macro Master", nullable = False)
    CreatedAt           : ORM.Mapped[DateTime.datetime] = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    UpdatedAt           : ORM.Mapped[DateTime.datetime] = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), onupdate = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)

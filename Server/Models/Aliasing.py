import datetime                       as DateTime
import uuid                           as UUID
import sqlalchemy                     as SQLAlchemy
import sqlalchemy.dialects.postgresql as PostgreSQL
import sqlalchemy.orm                 as ORM
import Server.Database                as Database

class Snippet(Database.Base):
    __tablename__                                   = "Snippets"
    __table_args__                                  = (SQLAlchemy.Index("UQSnippetUserScopeName", "OwnerID", "Name", unique = True, postgresql_where = SQLAlchemy.text("\"Scope\" = 'User'")), SQLAlchemy.Index("UQSnippetServerScopeName", "ServerID", "Name", unique = True, postgresql_where = SQLAlchemy.text("\"Scope\" = 'Server'")))
    ID              : ORM.Mapped[UUID.UUID]         = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), primary_key = True, default = UUID.uuid7, server_default = SQLAlchemy.text("uuidv7()"))
    Name            : ORM.Mapped[str]               = ORM.mapped_column(SQLAlchemy.String(100), index = True, nullable = False)
    Content         : ORM.Mapped[str]               = ORM.mapped_column(SQLAlchemy.Text, nullable = False)
    Scope           : ORM.Mapped[str]               = ORM.mapped_column(SQLAlchemy.String(16), index = True, nullable = False)
    OwnerID         : ORM.Mapped[str | None]        = ORM.mapped_column(SQLAlchemy.String(64), index = True, nullable = True)
    ServerID        : ORM.Mapped[str | None]        = ORM.mapped_column(SQLAlchemy.String(64), index = True, nullable = True)
    CollaboratorIDs : ORM.Mapped[list[str]]         = ORM.mapped_column(PostgreSQL.JSONB, default = list, nullable = False)
    CreatedAt       : ORM.Mapped[DateTime.datetime] = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    UpdatedAt       : ORM.Mapped[DateTime.datetime] = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), onupdate = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)

import datetime                       as DateTime
import typing                         as Typing
import sqlalchemy                     as SQLAlchemy
import sqlalchemy.dialects.postgresql as PostgreSQL
import sqlalchemy.orm                 as ORM
import uuid                           as UUID
import Server.Database                as Database

class CompendiumSublist(Database.Base):
    __tablename__                                       = "CompendiumSublists"
    ID        : ORM.Mapped[UUID.UUID]                   = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), primary_key = True, default = UUID.uuid7, server_default = SQLAlchemy.text("uuidv7()"))
    OwnerID   : ORM.Mapped[UUID.UUID]                   = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), SQLAlchemy.ForeignKey("Users.ID", ondelete = "CASCADE"), nullable = False, index = True)
    Name      : ORM.Mapped[str]                         = ORM.mapped_column(SQLAlchemy.String(120), nullable = False)
    IsActive  : ORM.Mapped[bool]                        = ORM.mapped_column(SQLAlchemy.Boolean, default = False, nullable = False)
    ItemsJSON : ORM.Mapped[list[dict[str, Typing.Any]]] = ORM.mapped_column(PostgreSQL.JSONB, default = list, nullable = False)
    CreatedAt : ORM.Mapped[DateTime.datetime]           = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    UpdatedAt : ORM.Mapped[DateTime.datetime]           = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), onupdate = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)

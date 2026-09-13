import datetime                       as DateTime
import sqlalchemy                     as SQLAlchemy
import sqlalchemy.dialects.postgresql as PostgreSQL
import sqlalchemy.orm                 as ORM
import uuid                           as UUID
import Server.Database                as Database

class StorageFile(Database.Base):
    __tablename__                                 = "StorageFiles"
    ID            : ORM.Mapped[UUID.UUID]         = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), primary_key = True, default = UUID.uuid7, server_default = SQLAlchemy.text("uuidv7()"))
    OwnerID       : ORM.Mapped[UUID.UUID]         = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), SQLAlchemy.ForeignKey("Users.ID", ondelete = "CASCADE"), nullable = False, index = True)
    FileName      : ORM.Mapped[str]               = ORM.mapped_column(SQLAlchemy.String(255), nullable = False)
    ContentType   : ORM.Mapped[str]               = ORM.mapped_column(SQLAlchemy.String(100), nullable = False)
    FileSizeBytes : ORM.Mapped[int]               = ORM.mapped_column(SQLAlchemy.BigInteger, nullable = False)
    ObjectKey     : ORM.Mapped[str]               = ORM.mapped_column(SQLAlchemy.String(500), nullable = False, unique = True)
    IsPublic      : ORM.Mapped[bool]              = ORM.mapped_column(SQLAlchemy.Boolean, default = False, nullable = False)
    CreatedAt     : ORM.Mapped[DateTime.datetime] = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    Owner                                         = ORM.relationship("User", back_populates = "StorageFiles")

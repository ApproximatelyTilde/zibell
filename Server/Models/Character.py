import datetime                       as DateTime
import enum                           as Enumeration
import sqlalchemy                     as SQLAlchemy
import sqlalchemy.dialects.postgresql as PostgreSQL
import sqlalchemy.orm                 as ORM
import typing                         as Typing
import uuid                           as UUID

class GameSystemType(str, Enumeration.Enum):
    DND5E = "DND5E"
    MGT2E = "MGT2E"

class EntityType(str, Enumeration.Enum):
    Character = "Character"
    Companion = "Companion"
    Vehicle   = "Vehicle"

EntityTypeEnum: Typing.TypeAlias = EntityType

import Server.Database as Database

class Character(Database.Base):
    __tablename__                                                = "Characters"
    ID                : ORM.Mapped[UUID.UUID]                    = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), primary_key = True, default = UUID.uuid7, server_default = SQLAlchemy.text("uuidv7()"))
    OwnerID           : ORM.Mapped[UUID.UUID]                    = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), SQLAlchemy.ForeignKey("Users.ID", ondelete = "CASCADE"), nullable = False, index = True)
    Name              : ORM.Mapped[str]                          = ORM.mapped_column(SQLAlchemy.String(150), nullable = False, index = True)
    GameSystem        : ORM.Mapped[GameSystemType]               = ORM.mapped_column(SQLAlchemy.Enum(GameSystemType, name = "GameSystemType"), nullable = False, index = True)
    EntityType        : ORM.Mapped[EntityTypeEnum]               = ORM.mapped_column(SQLAlchemy.Enum(EntityTypeEnum, name = "EntityType"), default = EntityTypeEnum.Character, nullable = False, index = True)
    ParentCharacterID : ORM.Mapped[UUID.UUID | None]             = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), SQLAlchemy.ForeignKey("Characters.ID", ondelete = "SET NULL"), nullable = True, index = True)
    IsPublic          : ORM.Mapped[bool]                         = ORM.mapped_column(SQLAlchemy.Boolean, default = True, nullable = False, index = True)
    IsArchived        : ORM.Mapped[bool]                         = ORM.mapped_column(SQLAlchemy.Boolean, default = False, nullable = False, index = True)
    IsPinned          : ORM.Mapped[bool]                         = ORM.mapped_column(SQLAlchemy.Boolean, default = False, nullable = False, index = True)
    IsAccepted        : ORM.Mapped[bool]                         = ORM.mapped_column(SQLAlchemy.Boolean, default = False, nullable = False, index = True)
    IsProtected       : ORM.Mapped[bool]                         = ORM.mapped_column(SQLAlchemy.Boolean, default = False, nullable = False, index = True)
    IsOverridden      : ORM.Mapped[bool]                         = ORM.mapped_column(SQLAlchemy.Boolean, default = False, nullable = False, index = True)
    ImportSource      : ORM.Mapped[str | None]                   = ORM.mapped_column(SQLAlchemy.String(100), nullable = True)
    SummaryData       : ORM.Mapped[dict[str, Typing.Any]]        = ORM.mapped_column(PostgreSQL.JSONB, default = dict, nullable = False)
    DetailData        : ORM.Mapped[dict[str, Typing.Any]]        = ORM.mapped_column(PostgreSQL.JSONB, default = dict, nullable = False)
    RawImportData     : ORM.Mapped[dict[str, Typing.Any] | None] = ORM.mapped_column(PostgreSQL.JSONB, nullable = True)
    CreatedAt         : ORM.Mapped[DateTime.datetime]            = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    UpdatedAt         : ORM.Mapped[DateTime.datetime]            = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), onupdate = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    Owner                                                        = ORM.relationship("User", back_populates = "Characters")
    ParentCharacter                                              = ORM.relationship("Character", remote_side = [ID], back_populates = "LinkedEntities", passive_deletes = True)
    LinkedEntities                                               = ORM.relationship("Character", back_populates = "ParentCharacter", passive_deletes = True)
    StoryMemberships                                             = ORM.relationship("StoryMember", back_populates = "Character")
    EconomyTransactions                                          = ORM.relationship("EconomyTransaction", back_populates = "Character", cascade = "all, delete-orphan")

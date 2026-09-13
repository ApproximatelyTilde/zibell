import datetime                       as DateTime
import typing                         as Typing
import uuid                           as UUID
import sqlalchemy                     as SQLAlchemy
import sqlalchemy.dialects.postgresql as PostgreSQL
import sqlalchemy.orm                 as ORM
import Server.Database                as Database

class CombatEncounter(Database.Base):
    __tablename__                                                  = "CombatEncounters"
    __table_args__                                                 = (SQLAlchemy.UniqueConstraint("ChannelID", "GameSystem", name = "UQCombatEncounterChannelSystem"),)
    ID                   : ORM.Mapped[UUID.UUID]                   = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), primary_key = True, default = UUID.uuid7, server_default = SQLAlchemy.text("uuidv7()"))
    ChannelID            : ORM.Mapped[str]                         = ORM.mapped_column(SQLAlchemy.String(64), index = True, nullable = False)
    GuildID              : ORM.Mapped[str | None]                  = ORM.mapped_column(SQLAlchemy.String(64), index = True, nullable = True)
    GameSystem           : ORM.Mapped[str]                         = ORM.mapped_column(SQLAlchemy.String(16), default = "DND5E", nullable = False)
    InitiativeMode       : ORM.Mapped[str]                         = ORM.mapped_column(SQLAlchemy.String(16), default = "Standard", nullable = False)
    RoundNumber          : ORM.Mapped[int]                         = ORM.mapped_column(SQLAlchemy.Integer, default = 1, nullable = False)
    ActiveCombatantIndex : ORM.Mapped[int]                         = ORM.mapped_column(SQLAlchemy.Integer, default = 0, nullable = False)
    Combatants           : ORM.Mapped[list[dict[str, Typing.Any]]] = ORM.mapped_column(PostgreSQL.JSONB, default = list, nullable = False)
    RemainingInRound     : ORM.Mapped[list[str]]                   = ORM.mapped_column(PostgreSQL.JSONB, default = list, nullable = False)
    ActiveEffects        : ORM.Mapped[list[dict[str, Typing.Any]]] = ORM.mapped_column(PostgreSQL.JSONB, default = list, nullable = False)
    IsActive             : ORM.Mapped[bool]                        = ORM.mapped_column(SQLAlchemy.Boolean, default = True, nullable = False, index = True)
    CreatedAt            : ORM.Mapped[DateTime.datetime]           = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    UpdatedAt            : ORM.Mapped[DateTime.datetime]           = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), onupdate = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)

import datetime                       as DateTime
import enum                           as Enumeration
import sqlalchemy                     as SQLAlchemy
import sqlalchemy.dialects.postgresql as PostgreSQL
import sqlalchemy.orm                 as ORM
import uuid                           as UUID
import Server.Database                as Database
import Server.Models.Character        as Character

class StoryMembershipStatus(str, Enumeration.Enum):
    Requested = "Requested"
    Invited   = "Invited"
    Active    = "Active"
    Rejected  = "Rejected"

class Story(Database.Base):
    __tablename__                                       = "Stories"
    ID           : ORM.Mapped[UUID.UUID]                = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), primary_key = True, default = UUID.uuid7, server_default = SQLAlchemy.text("uuidv7()"))
    GameMasterID : ORM.Mapped[UUID.UUID]                = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), SQLAlchemy.ForeignKey("Users.ID", ondelete = "CASCADE"), nullable = False, index = True)
    Title        : ORM.Mapped[str]                      = ORM.mapped_column(SQLAlchemy.String(200), nullable = False, index = True)
    Description  : ORM.Mapped[str]                      = ORM.mapped_column(SQLAlchemy.Text, default = "", nullable = False)
    GameSystem   : ORM.Mapped[Character.GameSystemType] = ORM.mapped_column(SQLAlchemy.Enum(Character.GameSystemType, name = "GameSystemType"), nullable = False, index = True)
    IsPublic     : ORM.Mapped[bool]                     = ORM.mapped_column(SQLAlchemy.Boolean, default = True, nullable = False, index = True)
    IsArchived   : ORM.Mapped[bool]                     = ORM.mapped_column(SQLAlchemy.Boolean, default = False, nullable = False, index = True)
    CreatedAt    : ORM.Mapped[DateTime.datetime]        = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    UpdatedAt    : ORM.Mapped[DateTime.datetime]        = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), onupdate = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    GameMaster                                          = ORM.relationship("User", back_populates = "ManagedStories")
    Members                                             = ORM.relationship("StoryMember", back_populates = "Story", cascade = "all, delete-orphan")

class StoryMember(Database.Base):
    __tablename__                                        = "StoryMembers"
    ID               : ORM.Mapped[UUID.UUID]             = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), primary_key = True, default = UUID.uuid7, server_default = SQLAlchemy.text("uuidv7()"))
    StoryID          : ORM.Mapped[UUID.UUID]             = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), SQLAlchemy.ForeignKey("Stories.ID", ondelete = "CASCADE"), nullable = False, index = True)
    UserID           : ORM.Mapped[UUID.UUID]             = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), SQLAlchemy.ForeignKey("Users.ID", ondelete = "CASCADE"), nullable = False, index = True)
    CharacterID      : ORM.Mapped[UUID.UUID | None]      = ORM.mapped_column(PostgreSQL.UUID(as_uuid = True), SQLAlchemy.ForeignKey("Characters.ID", ondelete = "SET NULL"), nullable = True, index = True)
    MembershipStatus : ORM.Mapped[StoryMembershipStatus] = ORM.mapped_column(SQLAlchemy.Enum(StoryMembershipStatus, name = "StoryMembershipStatus"), default = StoryMembershipStatus.Requested, nullable = False)
    CreatedAt        : ORM.Mapped[DateTime.datetime]     = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    UpdatedAt        : ORM.Mapped[DateTime.datetime]     = ORM.mapped_column(SQLAlchemy.DateTime(timezone = True), default = lambda: DateTime.datetime.now(DateTime.UTC), onupdate = lambda: DateTime.datetime.now(DateTime.UTC), nullable = False)
    Story                                                = ORM.relationship("Story", back_populates = "Members")
    User                                                 = ORM.relationship("User", back_populates = "StoryMemberships")
    Character                                            = ORM.relationship("Character", back_populates = "StoryMemberships")

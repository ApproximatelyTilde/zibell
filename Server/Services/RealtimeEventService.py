import asyncio as AsyncIOBuiltin
import typing  as Typing
import uuid    as UUID

MAX_SUBSCRIBER_QUEUE_SIZE: int = 32

class RealtimeEventService:
    def __init__(self) -> None:
        self.Subscribers: dict[str, set[AsyncIOBuiltin.Queue[dict[str, Typing.Any] | None]]] = {}

    def Subscribe(self, UserID: UUID.UUID | str) -> AsyncIOBuiltin.Queue[dict[str, Typing.Any] | None]:
        UserKey    : str                                                 = str(UserID)
        EventQueue : AsyncIOBuiltin.Queue[dict[str, Typing.Any] | None]  = AsyncIOBuiltin.Queue(maxsize = MAX_SUBSCRIBER_QUEUE_SIZE)
        if UserKey not in self.Subscribers:
            self.Subscribers[UserKey] = set()

        self.Subscribers[UserKey].add(EventQueue)
        return EventQueue

    def Unsubscribe(self, UserID: UUID.UUID | str, EventQueue: AsyncIOBuiltin.Queue[dict[str, Typing.Any] | None]) -> None:
        UserKey       : str                                                            = str(UserID)
        ExistingQueue : set[AsyncIOBuiltin.Queue[dict[str, Typing.Any] | None]] | None = self.Subscribers.get(UserKey)
        if ExistingQueue is None:
            return

        ExistingQueue.discard(EventQueue)
        if not ExistingQueue:
            del self.Subscribers[UserKey]

    def Publish(self, UserID: UUID.UUID | str, EventName: str, Data: dict[str, Typing.Any] | None = None) -> None:
        UserKey    : str                                                            = str(UserID)
        QueueGroup : set[AsyncIOBuiltin.Queue[dict[str, Typing.Any] | None]] | None = self.Subscribers.get(UserKey)
        if not QueueGroup:
            return

        Payload: dict[str, Typing.Any] = {
            "Event": EventName,
            "Data" : Data if (Data is not None) else ({})
        }
        for EventQueue in list(QueueGroup):
            try:
                EventQueue.put_nowait(Payload)

            except AsyncIOBuiltin.QueueFull:
                try:
                    _ = EventQueue.get_nowait()
                    EventQueue.put_nowait(Payload)

                except (AsyncIOBuiltin.QueueEmpty, AsyncIOBuiltin.QueueFull):
                    continue

    def CloseAll(self) -> None:
        for QueueGroup in list(self.Subscribers.values()):
            for EventQueue in list(QueueGroup):
                try:
                    EventQueue.put_nowait(None)

                except AsyncIOBuiltin.QueueFull:
                    continue

        self.Subscribers.clear()

GLOBAL_REALTIME_EVENT_SERVICE: RealtimeEventService = RealtimeEventService()

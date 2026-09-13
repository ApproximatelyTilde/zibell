import typing                               as Typing
import httpx2                               as HTTPClient
import Server.Services.RealtimeEventService as RealtimeEvent

class TestMailRouter:
    async def TestMailStatusAnonymousReturnsZero(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response          = await AsyncTestClient.get("/_Internal/Mail/Status")
        assert (ResponseInstance.status_code == 200)

        JSONContent     : Typing.Dict[str, Typing.Any] = ResponseInstance.json()
        assert (JSONContent.get("HasUnread") is False)
        assert (JSONContent.get("UnreadCount") == 0)

    async def TestMailStatusAuthenticated(self, AsyncTestClient: HTTPClient.AsyncClient, RegularUserToken: str) -> None:
        ResponseInstance: HTTPClient.Response          = await AsyncTestClient.get("/_Internal/Mail/Status", headers = {"Authorization": f"Bearer {RegularUserToken}"})
        assert (ResponseInstance.status_code == 200)

        JSONContent     : Typing.Dict[str, Typing.Any] = ResponseInstance.json()
        assert ("HasUnread" in JSONContent)
        assert ("UnreadCount" in JSONContent)

    async def TestMailPlaceholderPartial(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Mail/Placeholder/Partial")
        assert (ResponseInstance.status_code == 200)
        assert ("text/html" in ResponseInstance.headers.get("content-type", ""))

    async def TestMailStreamAnonymousReturnsNoContent(self, AsyncTestClient: HTTPClient.AsyncClient) -> None:
        ResponseInstance: HTTPClient.Response = await AsyncTestClient.get("/_Internal/Mail/Stream")
        assert (ResponseInstance.status_code == 204)

    async def TestRealtimeEventServicePubSubLifecycle(self) -> None:
        EventHub   : RealtimeEvent.RealtimeEventService = RealtimeEvent.RealtimeEventService()
        EventQueue                                      = EventHub.Subscribe("user-alpha")
        EventHub.Publish(UserID = "user-alpha", EventName = "MailUpdated", Data = {"Action": "Created"})
        Payload = EventQueue.get_nowait()
        assert (Payload is not None)
        assert (Payload["Event"] == "MailUpdated")
        assert (Payload["Data"]["Action"] == "Created")

        EventHub.Unsubscribe("user-alpha", EventQueue)
        assert ("user-alpha" not in EventHub.Subscribers)

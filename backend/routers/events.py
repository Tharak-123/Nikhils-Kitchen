from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from lib.events import event_bus

router = APIRouter()


@router.get("/events/stream")
async def stream_events():
    """Server-Sent Events stream for instant order, menu, and kitchen status updates."""
    return StreamingResponse(
        event_bus.stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )

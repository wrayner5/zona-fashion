from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.assistant.schemas import AssistantChatRequest, AssistantChatResponse
from zona_api.features.assistant.service import AssistantService
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole

router = APIRouter()
StaffUser = Annotated[
    User,
    Depends(require_roles(UserRole.ADMIN, UserRole.CASHIER)),
]


@router.post("/chat", response_model=AssistantChatResponse)
def assistant_chat(
    payload: AssistantChatRequest,
    current_user: StaffUser,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    messages = [message.model_dump() for message in payload.messages]
    return AssistantService(db, current_user).chat(messages)

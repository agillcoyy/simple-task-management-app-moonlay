from pydantic import BaseModel, Field, field_validator


class ChatRequest(BaseModel):
    """User prompt sent to POST /chat."""

    message: str = Field(..., min_length=1, max_length=2000)

    @field_validator("message")
    @classmethod
    def message_must_not_be_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Pesan tidak boleh kosong.")
        return stripped


class ChatResponse(BaseModel):
    """AI assistant reply returned by POST /chat."""

    reply: str
    tools_used: list[str] = []

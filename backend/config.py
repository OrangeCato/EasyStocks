
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")


class Settings:
    LLM_BASE_URL = os.getenv(
        "LLM_BASE_URL",
        "https://api.openai.com/v1"
    ).rstrip("/")

    LLM_API_KEY = os.getenv("LLM_API_KEY", "")
    LLM_MODEL = os.getenv("LLM_MODEL", "")

    CMC_API_KEY = os.getenv("COINMARKETCAP_API_KEY", "")

    MAX_AGENT_STEPS = int(
        os.getenv("MAX_AGENT_STEPS", "8")
    )

    MAX_TOOL_CALLS = int(
        os.getenv("MAX_TOOL_CALLS", "12")
    )

    MAX_HISTORY_MESSAGES = int(
        os.getenv("MAX_HISTORY_MESSAGES", "20")
    )

    REQUEST_TIMEOUT = 90


settings = Settings()

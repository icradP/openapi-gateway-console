"""Minimal Python check for the OpenAI-compatible gateway endpoint.

Requires: pip install openai
"""

import os
from openai import OpenAI

# Local dev defaults when running outside docker-compose
client = OpenAI(
    base_url=os.getenv(
        "OPENAI_BASE_URL",
        "https://detection-karate-exceeding.ngrok-free.dev/v1",
    ),
    api_key=os.getenv(
        "OPENAI_API_KEY",
        "sk-2K3WW2KfcCrazyDay4VMe50QuicklyADfsdxCVX",
    ),
)

MODEL = os.getenv("DEFAULT_MODEL", "gpt-6.2-sol")


def main() -> None:
    models = client.models.list()
    print(f"Loaded {len(models.data)} models")

    stream = client.chat.completions.create(
        model=MODEL,
        messages=[{"role": "user", "content": "Say hello in one sentence."}],
        stream=True,
    )
    for chunk in stream:
        delta = chunk.choices[0].delta if chunk.choices else None
        if delta and delta.content:
            print(delta.content, end="", flush=True)
    print()


if __name__ == "__main__":
    main()

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://agropulse:change_me@db:5432/agropulse"
    app_name: str = "AgroPulse AI"


settings = Settings()

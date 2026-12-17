import json
import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, Optional
from dotenv import load_dotenv

try:
    import boto3
    from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError
except ImportError:
    boto3 = None
    BotoCoreError = Exception
    ClientError = Exception
    NoCredentialsError = Exception

load_dotenv()

logger = logging.getLogger("ecoraee.trazabilidad.sns")

SERVICE_NAME = "trazabilidad"


def _get_sns_config() -> Dict[str, Any]:
    return {
        "region": os.getenv("AWS_REGION", "us-east-1").strip(),
        "topic_arn": os.getenv("SNS_TOPIC_ARN", "").strip(),
        "endpoint_url": os.getenv("SNS_ENDPOINT_URL", "").strip(),
        "access_key_id": os.getenv("AWS_ACCESS_KEY_ID", "").strip(),
        "secret_access_key": os.getenv("AWS_SECRET_ACCESS_KEY", "").strip(),
        "session_token": os.getenv("AWS_SESSION_TOKEN", "").strip(),
    }


def get_sns_status() -> Dict[str, Any]:
    cfg = _get_sns_config()
    return {
        "enabled": bool(cfg["topic_arn"]),
        "topic_configured": bool(cfg["topic_arn"]),
        "region": cfg["region"],
        "auth_mode": "explicit_keys" if cfg["access_key_id"] else "ecs_iam_task_role",
    }


def get_sns_client():
    if boto3 is None:
        raise RuntimeError("boto3 no está instalado.")

    cfg = _get_sns_config()
    client_kwargs: Dict[str, Any] = {"region_name": cfg["region"]}
    if cfg["endpoint_url"]:
        client_kwargs["endpoint_url"] = cfg["endpoint_url"]
    if cfg["access_key_id"] and cfg["secret_access_key"]:
        client_kwargs["aws_access_key_id"] = cfg["access_key_id"]
        client_kwargs["aws_secret_access_key"] = cfg["secret_access_key"]
        if cfg["session_token"]:
            client_kwargs["aws_session_token"] = cfg["session_token"]

    return boto3.client("sns", **client_kwargs)


def publish_event(
    event_type: str,
    subject: str,
    payload: Dict[str, Any],
) -> Optional[str]:
    """Publica un evento de dominio en Amazon SNS de forma síncrona (best-effort)."""
    cfg = _get_sns_config()
    topic_arn = cfg["topic_arn"]
    if not topic_arn:
        logger.debug("SNS_TOPIC_ARN no configurado; evento '%s' omitido.", event_type)
        return None

    message_body = {
        "service": SERVICE_NAME,
        "event_type": event_type,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "data": payload,
    }
    safe_subject = (subject or f"EcoRAEE - {event_type}")[:100]

    try:
        sns_client = get_sns_client()
        response = sns_client.publish(
            TopicArn=topic_arn,
            Subject=safe_subject,
            Message=json.dumps(message_body, ensure_ascii=False, default=str),
            MessageAttributes={
                "service": {"DataType": "String", "StringValue": SERVICE_NAME},
                "event_type": {"DataType": "String", "StringValue": event_type},
            },
        )
        message_id = response.get("MessageId")
        logger.info("Evento SNS '%s' publicado (MessageId=%s)", event_type, message_id)
        return message_id
    except (BotoCoreError, ClientError, NoCredentialsError, RuntimeError) as exc:
        logger.warning("No se pudo publicar evento SNS '%s': %s", event_type, exc)
        return None

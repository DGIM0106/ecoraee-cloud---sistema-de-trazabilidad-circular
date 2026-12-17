import logging
import os
import uuid
from typing import Any, BinaryIO, Dict, Optional, Tuple
from urllib.parse import urlparse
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

logger = logging.getLogger("ecoraee.trazabilidad.s3")

ALLOWED_EXTENSIONS = {
    ".pdf": "PDF",
    ".jpg": "JPG",
    ".jpeg": "JPG",
    ".png": "PNG",
    ".docx": "DOCX",
}


def _get_s3_config() -> Dict[str, Any]:
    return {
        "region": os.getenv("AWS_REGION", "us-east-1").strip(),
        "bucket": os.getenv("AWS_BUCKET_EVIDENCIAS", "").strip(),
        "prefix": os.getenv("S3_PREFIX", "evidencias").strip().strip("/"),
        "cloudfront_url": (
            os.getenv("CLOUDFRONT_EVIDENCIAS_URL", "").strip().rstrip("/")
            or os.getenv("S3_PUBLIC_BASE_URL", "").strip().rstrip("/")
        ),
        "use_presigned": os.getenv("S3_USE_PRESIGNED_URLS", "true").lower() == "true",
        "presigned_expiration": int(os.getenv("S3_PRESIGNED_EXPIRATION", "86400")),
        "endpoint_url": os.getenv("S3_ENDPOINT_URL", "").strip(),
        "access_key_id": os.getenv("AWS_ACCESS_KEY_ID", "").strip(),
        "secret_access_key": os.getenv("AWS_SECRET_ACCESS_KEY", "").strip(),
        "session_token": os.getenv("AWS_SESSION_TOKEN", "").strip(),
    }


def get_storage_status() -> Dict[str, Any]:
    cfg = _get_s3_config()
    return {
        "mode": "aws_s3",
        "bucket": cfg["bucket"] or None,
        "region": cfg["region"],
        "prefix": cfg["prefix"],
        "auth_mode": "explicit_keys" if cfg["access_key_id"] else "ecs_iam_task_role",
        "presigned_urls": cfg["use_presigned"],
        "cloudfront_enabled": bool(cfg["cloudfront_url"]),
    }


def get_s3_client():
    if boto3 is None:
        raise RuntimeError("boto3 no está instalado.")

    cfg = _get_s3_config()
    client_kwargs: Dict[str, Any] = {"region_name": cfg["region"]}
    if cfg["endpoint_url"]:
        client_kwargs["endpoint_url"] = cfg["endpoint_url"]
    if cfg["access_key_id"] and cfg["secret_access_key"]:
        client_kwargs["aws_access_key_id"] = cfg["access_key_id"]
        client_kwargs["aws_secret_access_key"] = cfg["secret_access_key"]
        if cfg["session_token"]:
            client_kwargs["aws_session_token"] = cfg["session_token"]

    return boto3.client("s3", **client_kwargs)


def detect_tipo_archivo(filename: str) -> Tuple[str, str]:
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(
            f"Extensión '{ext}' no permitida. Solo se aceptan PDF, JPG, PNG, DOCX."
        )
    return ALLOWED_EXTENSIONS[ext], ext


def build_s3_key(unique_filename: str, id_dispositivo: Optional[str] = None) -> str:
    cfg = _get_s3_config()
    parts = [p for p in [cfg["prefix"], id_dispositivo, unique_filename] if p]
    return "/".join(parts)


def build_public_or_presigned_url(s3_key: str, s3_client=None) -> str:
    cfg = _get_s3_config()
    bucket = cfg["bucket"]

    if cfg["use_presigned"]:
        client = s3_client or get_s3_client()
        return client.generate_presigned_url(
            "get_object",
            Params={"Bucket": bucket, "Key": s3_key},
            ExpiresIn=cfg["presigned_expiration"],
        )

    if cfg["cloudfront_url"]:
        return f"{cfg['cloudfront_url']}/{s3_key}"

    return f"https://{bucket}.s3.{cfg['region']}.amazonaws.com/{s3_key}"


def extract_s3_key(file_url_or_key: str) -> str:
    if not file_url_or_key:
        return ""
    parsed = urlparse(file_url_or_key)
    if not parsed.scheme:
        return file_url_or_key.lstrip("/")
    if parsed.scheme == "s3":
        return parsed.path.lstrip("/")

    clean_path = parsed.path.lstrip("/")
    cfg = _get_s3_config()
    bucket = cfg["bucket"]
    if bucket and clean_path.startswith(f"{bucket}/"):
        return clean_path[len(bucket) + 1 :]
    return clean_path


def _is_managed_s3_reference(file_url_or_key: str, cfg: Dict[str, Any]) -> bool:
    if not file_url_or_key:
        return False
    parsed = urlparse(file_url_or_key)
    if not parsed.scheme or parsed.scheme == "s3":
        return True

    host = (parsed.netloc or "").lower()
    bucket = (cfg["bucket"] or "").lower()
    cloudfront_host = urlparse(cfg["cloudfront_url"]).netloc.lower() if cfg["cloudfront_url"] else ""

    if cloudfront_host and host == cloudfront_host:
        return True
    if bucket and (host.startswith(f"{bucket}.s3") or parsed.path.lstrip("/").lower().startswith(f"{bucket}/")):
        return True
    return False


def resolve_evidence_url(file_url_or_key: str, s3_client=None) -> str:
    if not file_url_or_key:
        return ""

    cfg = _get_s3_config()
    if not cfg["bucket"] or not _is_managed_s3_reference(file_url_or_key, cfg):
        return file_url_or_key

    s3_key = extract_s3_key(file_url_or_key)
    if not s3_key:
        return file_url_or_key

    try:
        return build_public_or_presigned_url(s3_key, s3_client=s3_client)
    except (BotoCoreError, ClientError, NoCredentialsError, RuntimeError) as exc:
        logger.warning("No se pudo resolver URL de acceso S3 para '%s': %s", s3_key, exc)
        return file_url_or_key


def upload_evidence_file(
    file_obj: BinaryIO,
    filename: str,
    content_type: str,
    id_dispositivo: Optional[str] = None,
) -> Tuple[str, str, str, str]:
    cfg = _get_s3_config()
    bucket = cfg["bucket"]
    if not bucket:
        raise RuntimeError(
            "AWS_BUCKET_EVIDENCIAS no está configurado en las variables de entorno."
        )

    tipo_archivo, ext = detect_tipo_archivo(filename)
    unique_filename = f"evidencia_{uuid.uuid4()}{ext}"
    s3_key = build_s3_key(unique_filename, id_dispositivo)

    file_obj.seek(0)
    s3_client = get_s3_client()
    try:
        s3_client.upload_fileobj(
            file_obj,
            bucket,
            s3_key,
            ExtraArgs={"ContentType": content_type or "application/octet-stream"},
        )
    except (BotoCoreError, ClientError, NoCredentialsError) as exc:
        raise RuntimeError(
            f"Error al subir evidencia a Amazon S3 ({bucket}/{s3_key}): {exc}"
        ) from exc

    try:
        access_url = build_public_or_presigned_url(s3_key, s3_client=s3_client)
    except (BotoCoreError, ClientError, NoCredentialsError) as exc:
        raise RuntimeError(
            f"Archivo subido pero falló la generación de URL en S3 ({bucket}/{s3_key}): {exc}"
        ) from exc

    return unique_filename, tipo_archivo, s3_key, access_url


def get_evidence_access_info(file_url_or_key: str) -> Dict[str, Any]:
    cfg = _get_s3_config()
    bucket = cfg["bucket"]
    s3_key = extract_s3_key(file_url_or_key)

    if not bucket or not s3_key:
        return {
            "url_acceso": file_url_or_key,
            "disponible_s3": False,
            "content_type": None,
            "tamano_bytes": None,
        }

    s3_client = get_s3_client()
    try:
        meta = s3_client.head_object(Bucket=bucket, Key=s3_key)
        access_url = build_public_or_presigned_url(s3_key, s3_client=s3_client)
        return {
            "url_acceso": access_url,
            "disponible_s3": True,
            "content_type": meta.get("ContentType"),
            "tamano_bytes": meta.get("ContentLength"),
        }
    except ClientError as exc:
        error_code = exc.response.get("Error", {}).get("Code", "")
        if error_code in ("404", "NoSuchKey", "NotFound"):
            return {
                "url_acceso": file_url_or_key,
                "disponible_s3": False,
                "content_type": None,
                "tamano_bytes": None,
            }
        raise RuntimeError(f"Error al consultar evidencia en S3 ({bucket}/{s3_key}): {exc}") from exc
    except (BotoCoreError, NoCredentialsError) as exc:
        raise RuntimeError(f"Error de conexión con S3 ({bucket}/{s3_key}): {exc}") from exc


def delete_evidence_file(file_url: str) -> bool:
    if not file_url:
        return False

    cfg = _get_s3_config()
    bucket = cfg["bucket"]
    s3_key = extract_s3_key(file_url)
    if not bucket or not s3_key:
        return False

    try:
        s3_client = get_s3_client()
        s3_client.delete_object(Bucket=bucket, Key=s3_key)
        return True
    except (BotoCoreError, ClientError, NoCredentialsError) as exc:
        logger.warning("Error al eliminar objeto de S3 (%s/%s): %s", bucket, s3_key, exc)
        return False


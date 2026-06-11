import json
import logging
from functools import lru_cache

import boto3
from botocore.exceptions import ClientError

logger = logging.getLogger(__name__)


class SecretsService:
    """AWS Secrets Manager integration for secrets management.

    Usage in production:
        - Set AWS_SECRETS_PREFIX env var (e.g., 'petshop/prod')
        - Uses boto3 default credential chain (IAM role in EKS, env vars locally)
        - Secrets are cached in-memory to reduce API calls
    """

    _client = None

    @classmethod
    def _get_client(cls, region: str = "us-east-1"):
        if cls._client is None:
            cls._client = boto3.client("secretsmanager", region_name=region)
        return cls._client

    @staticmethod
    @lru_cache(maxsize=64)
    def get_secret(secret_name: str, region: str = "us-east-1") -> str | None:
        """Get a secret value from AWS Secrets Manager.

        Args:
            secret_name: Name or ARN of the secret
            region: AWS region

        Returns:
            The secret value or None if not found
        """
        try:
            client = SecretsService._get_client(region)
            response = client.get_secret_value(SecretId=secret_name)
            return response.get("SecretString")
        except ClientError as e:
            logger.error(f"Failed to get secret '{secret_name}': {e}")
            return None

    @staticmethod
    def get_secret_json(secret_name: str, region: str = "us-east-1") -> dict | None:
        """Get a JSON secret and parse it into a dict."""
        value = SecretsService.get_secret(secret_name, region)
        if value:
            try:
                return json.loads(value)
            except json.JSONDecodeError:
                logger.error(f"Secret '{secret_name}' is not valid JSON")
        return None

    @staticmethod
    def set_secret(secret_name: str, value: str, region: str = "us-east-1") -> bool:
        """Create or update a secret in AWS Secrets Manager.

        Args:
            secret_name: Name of the secret
            value: Secret value to store
            region: AWS region

        Returns:
            True if successful, False otherwise
        """
        try:
            client = SecretsService._get_client(region)
            try:
                client.put_secret_value(SecretId=secret_name, SecretString=value)
            except ClientError:
                client.create_secret(Name=secret_name, SecretString=value)
            SecretsService.get_secret.cache_clear()
            return True
        except ClientError as e:
            logger.error(f"Failed to set secret '{secret_name}': {e}")
            return False

    @staticmethod
    def delete_secret(secret_name: str, region: str = "us-east-1") -> bool:
        """Delete a secret from AWS Secrets Manager."""
        try:
            client = SecretsService._get_client(region)
            client.delete_secret(SecretId=secret_name, ForceDeleteWithoutRecovery=False)
            SecretsService.get_secret.cache_clear()
            return True
        except ClientError as e:
            logger.error(f"Failed to delete secret '{secret_name}': {e}")
            return False

    @staticmethod
    def list_secrets(region: str = "us-east-1") -> list[str]:
        """List all secret names."""
        try:
            client = SecretsService._get_client(region)
            paginator = client.get_paginator("list_secrets")
            names = []
            for page in paginator.paginate():
                names.extend(s["Name"] for s in page.get("SecretList", []))
            return names
        except ClientError as e:
            logger.error(f"Failed to list secrets: {e}")
            return []


def load_secrets_to_config(app, secret_name: str, mapping: dict[str, str]) -> None:
    """Load secrets from AWS Secrets Manager into Flask app config.

    Expects a single JSON secret containing multiple key-value pairs.

    Args:
        app: Flask application instance
        secret_name: The Secrets Manager secret name (e.g., 'petshop/prod/config')
        mapping: Dict mapping JSON key -> config_key
                 e.g., {"db-connection-string": "SQLALCHEMY_DATABASE_URI"}

    Usage in create_app():
        if app.config.get("AWS_SECRETS_NAME"):
            load_secrets_to_config(app, app.config["AWS_SECRETS_NAME"], {
                "db-connection-string": "SQLALCHEMY_DATABASE_URI",
                "jwt-secret-key": "JWT_SECRET_KEY",
                "redis-url": "REDIS_URL",
                "s3-bucket": "AWS_S3_BUCKET",
                "sns-topic-arn": "AWS_SNS_TOPIC_ARN",
            })
    """
    region = app.config.get("AWS_REGION", "us-east-1")
    secrets = SecretsService.get_secret_json(secret_name, region)
    if not secrets:
        logger.warning(f"Could not load secrets from '{secret_name}'")
        return

    for secret_key, config_key in mapping.items():
        value = secrets.get(secret_key)
        if value:
            app.config[config_key] = value
            logger.info(f"Loaded secret '{secret_key}' into config['{config_key}']")
        else:
            logger.warning(f"Key '{secret_key}' not found in secret '{secret_name}'")

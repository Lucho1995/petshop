import logging
from functools import lru_cache

from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient

logger = logging.getLogger(__name__)


class KeyVaultService:
    """Azure Key Vault integration for secrets management.

    Usage in production:
        - Set AZURE_KEYVAULT_URL env var to your vault URL
        - Uses DefaultAzureCredential (Managed Identity in AKS, CLI locally)
        - Secrets are cached in-memory to reduce API calls
    """

    _client: SecretClient | None = None

    @classmethod
    def _get_client(cls, vault_url: str) -> SecretClient:
        if cls._client is None:
            credential = DefaultAzureCredential()
            cls._client = SecretClient(vault_url=vault_url, credential=credential)
        return cls._client

    @staticmethod
    @lru_cache(maxsize=64)
    def get_secret(vault_url: str, secret_name: str) -> str | None:
        """Get a secret value from Azure Key Vault.

        Args:
            vault_url: The Key Vault URL (e.g., https://petshop-kv.vault.azure.net/)
            secret_name: Name of the secret to retrieve

        Returns:
            The secret value or None if not found
        """
        try:
            client = KeyVaultService._get_client(vault_url)
            secret = client.get_secret(secret_name)
            return secret.value
        except Exception as e:
            logger.error(f"Failed to get secret '{secret_name}': {e}")
            return None

    @staticmethod
    def set_secret(vault_url: str, secret_name: str, value: str) -> bool:
        """Set a secret in Azure Key Vault.

        Args:
            vault_url: The Key Vault URL
            secret_name: Name of the secret
            value: Secret value to store

        Returns:
            True if successful, False otherwise
        """
        try:
            client = KeyVaultService._get_client(vault_url)
            client.set_secret(secret_name, value)
            # Invalidate cache
            KeyVaultService.get_secret.cache_clear()
            return True
        except Exception as e:
            logger.error(f"Failed to set secret '{secret_name}': {e}")
            return False

    @staticmethod
    def delete_secret(vault_url: str, secret_name: str) -> bool:
        """Delete a secret from Azure Key Vault."""
        try:
            client = KeyVaultService._get_client(vault_url)
            client.begin_delete_secret(secret_name)
            KeyVaultService.get_secret.cache_clear()
            return True
        except Exception as e:
            logger.error(f"Failed to delete secret '{secret_name}': {e}")
            return False

    @staticmethod
    def list_secrets(vault_url: str) -> list[str]:
        """List all secret names in the vault."""
        try:
            client = KeyVaultService._get_client(vault_url)
            return [s.name for s in client.list_properties_of_secrets()]
        except Exception as e:
            logger.error(f"Failed to list secrets: {e}")
            return []


def load_secrets_to_config(app, vault_url: str, mapping: dict[str, str]) -> None:
    """Load secrets from Key Vault into Flask app config.

    Args:
        app: Flask application instance
        vault_url: The Key Vault URL
        mapping: Dict mapping secret_name -> config_key
                 e.g., {"db-connection-string": "SQLALCHEMY_DATABASE_URI"}

    Usage in create_app():
        if app.config.get("AZURE_KEYVAULT_URL"):
            load_secrets_to_config(app, app.config["AZURE_KEYVAULT_URL"], {
                "db-connection-string": "SQLALCHEMY_DATABASE_URI",
                "jwt-secret-key": "JWT_SECRET_KEY",
                "redis-url": "REDIS_URL",
                "azure-storage-connection": "AZURE_STORAGE_CONNECTION_STRING",
                "servicebus-connection": "AZURE_SERVICEBUS_CONNECTION_STRING",
            })
    """
    for secret_name, config_key in mapping.items():
        value = KeyVaultService.get_secret(vault_url, secret_name)
        if value:
            app.config[config_key] = value
            logger.info(f"Loaded secret '{secret_name}' into config['{config_key}']")
        else:
            logger.warning(f"Secret '{secret_name}' not found in Key Vault")

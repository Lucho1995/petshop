import uuid
from io import BytesIO

from flask import current_app
from azure.storage.blob import BlobServiceClient, ContentSettings
from azure.identity import DefaultAzureCredential


class StorageService:
    """Azure Blob Storage service for file uploads."""

    @staticmethod
    def _get_client() -> BlobServiceClient:
        conn_str = current_app.config.get("AZURE_STORAGE_CONNECTION_STRING")
        if conn_str:
            return BlobServiceClient.from_connection_string(conn_str)
        # Fallback to DefaultAzureCredential (Managed Identity, etc.)
        account_url = current_app.config.get("AZURE_STORAGE_ACCOUNT_URL")
        return BlobServiceClient(account_url, credential=DefaultAzureCredential())

    @staticmethod
    def _get_container_name(category: str = "general") -> str:
        base = current_app.config.get("AZURE_STORAGE_CONTAINER", "petshop-images")
        containers = {
            "products": f"{base}",
            "avatars": f"{base}-avatars",
            "stores": f"{base}-stores",
            "general": base,
        }
        return containers.get(category, base)

    @staticmethod
    def upload_file(
        file_data: bytes,
        filename: str,
        content_type: str = "image/jpeg",
        category: str = "products",
    ) -> str:
        """Upload a file to Azure Blob Storage and return the public URL."""
        client = StorageService._get_client()
        container_name = StorageService._get_container_name(category)

        container_client = client.get_container_client(container_name)
        try:
            container_client.get_container_properties()
        except Exception:
            container_client.create_container(public_access="blob")

        ext = filename.rsplit(".", 1)[-1] if "." in filename else "jpg"
        blob_name = f"{category}/{uuid.uuid4().hex}.{ext}"

        blob_client = container_client.get_blob_client(blob_name)
        blob_client.upload_blob(
            BytesIO(file_data),
            overwrite=True,
            content_settings=ContentSettings(content_type=content_type),
        )

        return blob_client.url

    @staticmethod
    def delete_file(blob_url: str) -> bool:
        """Delete a file from Azure Blob Storage given its URL."""
        try:
            client = StorageService._get_client()
            # Parse the blob URL to get container and blob name
            # URL format: https://<account>.blob.core.windows.net/<container>/<blob>
            parts = blob_url.split(".blob.core.windows.net/")
            if len(parts) != 2:
                return False
            path = parts[1]
            container_name = path.split("/")[0]
            blob_name = "/".join(path.split("/")[1:])

            container_client = client.get_container_client(container_name)
            blob_client = container_client.get_blob_client(blob_name)
            blob_client.delete_blob()
            return True
        except Exception:
            return False

    @staticmethod
    def upload_product_image(file_data: bytes, filename: str, content_type: str = "image/jpeg") -> str:
        return StorageService.upload_file(file_data, filename, content_type, category="products")

    @staticmethod
    def upload_avatar(file_data: bytes, filename: str, content_type: str = "image/jpeg") -> str:
        return StorageService.upload_file(file_data, filename, content_type, category="avatars")

    @staticmethod
    def upload_store_logo(file_data: bytes, filename: str, content_type: str = "image/jpeg") -> str:
        return StorageService.upload_file(file_data, filename, content_type, category="stores")

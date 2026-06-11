import uuid
from io import BytesIO

import boto3
from flask import current_app


class StorageService:
    """AWS S3 service for file uploads."""

    @staticmethod
    def _get_client():
        region = current_app.config.get("AWS_REGION", "us-east-1")
        return boto3.client("s3", region_name=region)

    @staticmethod
    def _get_bucket() -> str:
        return current_app.config.get("AWS_S3_BUCKET", "petshop-images")

    @staticmethod
    def _get_key_prefix(category: str = "general") -> str:
        prefixes = {
            "products": "products",
            "avatars": "avatars",
            "stores": "stores",
            "general": "general",
        }
        return prefixes.get(category, "general")

    @staticmethod
    def upload_file(
        file_data: bytes,
        filename: str,
        content_type: str = "image/jpeg",
        category: str = "products",
    ) -> str:
        """Upload a file to S3 and return the public URL."""
        s3 = StorageService._get_client()
        bucket = StorageService._get_bucket()
        prefix = StorageService._get_key_prefix(category)

        ext = filename.rsplit(".", 1)[-1] if "." in filename else "jpg"
        key = f"{prefix}/{uuid.uuid4().hex}.{ext}"

        s3.put_object(
            Bucket=bucket,
            Key=key,
            Body=BytesIO(file_data),
            ContentType=content_type,
        )

        region = current_app.config.get("AWS_REGION", "us-east-1")
        return f"https://{bucket}.s3.{region}.amazonaws.com/{key}"

    @staticmethod
    def delete_file(file_url: str) -> bool:
        """Delete a file from S3 given its URL."""
        try:
            s3 = StorageService._get_client()
            bucket = StorageService._get_bucket()
            # URL format: https://<bucket>.s3.<region>.amazonaws.com/<key>
            prefix = f"https://{bucket}.s3."
            if not file_url.startswith(prefix):
                return False
            # Extract key after .amazonaws.com/
            key = file_url.split(".amazonaws.com/", 1)[-1]
            s3.delete_object(Bucket=bucket, Key=key)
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

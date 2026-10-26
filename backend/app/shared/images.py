import io
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError

from app.shared.errors import AppError

MAX_PIXELS = 40_000_000  # ~ 8000x5000: refuse "decompression bombs"


def sanitize_photo(data: bytes, max_side: int = 1200) -> bytes:
    """Re-encode an uploaded photo as WebP without any metadata.

    - Applies the EXIF orientation first, so phone photos aren't sideways.
    - Drops EXIF entirely: phone photos usually carry the GPS location of the
      owner's home.
    - Re-encoding also neutralises files that are an image *and* something else.
    """
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            img = Image.open(io.BytesIO(data))
            if img.width * img.height > MAX_PIXELS:
                raise AppError("Image is too large")
            img.load()
    except (UnidentifiedImageError, Image.DecompressionBombError, Image.DecompressionBombWarning, OSError):
        raise AppError("File content is not a valid image")

    img = ImageOps.exif_transpose(img)
    img = img.convert("RGBA" if img.mode in ("RGBA", "LA", "P") else "RGB")
    img.thumbnail((max_side, max_side))

    out = io.BytesIO()
    img.save(out, format="WEBP", quality=82, method=4)
    return out.getvalue()

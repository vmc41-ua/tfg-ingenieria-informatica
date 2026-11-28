using ArteInfantil.Domain;
using SkiaSharp;

namespace ArteInfantil.Api
{
    internal static class PhotoPreviewRenderer
    {
        private static readonly SemaphoreSlim _slots = new(2);

        public static async Task<byte[]?> RenderAsync(Stream source, ArtworkPhoto photo, CancellationToken cancellationToken, int maximumDimension = 1600)
        {
            await _slots.WaitAsync(cancellationToken);
            try
            {
                cancellationToken.ThrowIfCancellationRequested();
                byte[]? result = Render(source, photo, maximumDimension);
                cancellationToken.ThrowIfCancellationRequested();
                return result;
            }
            finally { _slots.Release(); }
        }

        public static async Task<(byte[] Content, string MediaType)?> NormalizePortraitAsync(IFormFile photo, CancellationToken ct)
        {
            if (photo.Length is <= 0 or > 2 * 1024 * 1024)
            {
                return null;
            }

            using MemoryStream buffer = new(); await photo.CopyToAsync(buffer, ct); buffer.Position = 0;
            using SKCodec? codec = SKCodec.Create(buffer);
            if (codec is null || codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png) ||
                codec.Info.Width <= 0 || codec.Info.Height <= 0 || (long)codec.Info.Width * codec.Info.Height > 16_000_000)
            {
                return null;
            }

            string mediaType = codec.EncodedFormat == SKEncodedImageFormat.Png ? "image/png" : "image/jpeg";
            using MemoryStream source = new(buffer.ToArray());
            byte[]? result = await RenderAsync(source, new ArtworkPhoto(Guid.NewGuid(), "portrait", mediaType, codec.Info.Width, codec.Info.Height), ct, 384);
            return result is null || result.Length > 512 * 1024 ? null : (result, mediaType);
        }

        private static byte[]? Render(Stream source, ArtworkPhoto photo, int maximumDimension)
        {
            using SKCodec? codec = SKCodec.Create(source);
            if (codec is null)
            {
                return null;
            }

            float scale = Math.Min(1f, (float)maximumDimension / Math.Max(codec.Info.Width, codec.Info.Height));
            SKSizeI size = codec.GetScaledDimensions(scale);
            using SKBitmap decoded = new(new SKImageInfo(size.Width, size.Height, SKColorType.Bgra8888, SKAlphaType.Premul));
            if (codec.GetPixels(decoded.Info, decoded.GetPixels()) != SKCodecResult.Success)
            {
                return null;
            }

            using SKBitmap normalized = NormalizeOrientation(decoded, codec.EncodedOrigin, maximumDimension);
            int left = (int)Math.Floor(photo.CropX * normalized.Width);
            int top = (int)Math.Floor(photo.CropY * normalized.Height);
            int right = Math.Min(normalized.Width, (int)Math.Ceiling((photo.CropX + photo.CropWidth) * normalized.Width));
            int bottom = Math.Min(normalized.Height, (int)Math.Ceiling((photo.CropY + photo.CropHeight) * normalized.Height));
            int width = right - left;
            int height = bottom - top;
            bool swapped = photo.QuarterTurns % 2 == 1;
            using SKBitmap result = new(swapped ? height : width, swapped ? width : height);
            using (SKCanvas canvas = new(result))
            {
                canvas.Clear(SKColors.Transparent);
                canvas.Translate(result.Width / 2f, result.Height / 2f);
                canvas.RotateDegrees(photo.QuarterTurns * 90);
                using SKColorFilter color = SKColorFilter.CreateColorMatrix(ColorMatrix(photo));
                using SKPaint paint = new() { ColorFilter = color };
                canvas.DrawBitmap(normalized, new SKRect(left, top, right, bottom), new SKRect(-width / 2f, -height / 2f, width / 2f, height / 2f), new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.None), paint);
            }

            using SKImage image = SKImage.FromBitmap(result);
            using SKData data = image.Encode(photo.MediaType == "image/png" ? SKEncodedImageFormat.Png : SKEncodedImageFormat.Jpeg, 90);
            return data?.ToArray();
        }

        private static float[] ColorMatrix(ArtworkPhoto photo)
        {
            float saturation = photo.Filter == 3 ? .85f : 1f;
            float contrast = 1f + photo.Contrast / 100f + (photo.Filter == 1 ? .08f : photo.Filter == 3 ? -.04f : 0f);
            float light = photo.Brightness * 1.5f + (photo.Filter == 1 ? 5f : photo.Filter == 2 ? 3f : 0f);
            float warmth = photo.Warmth * .5f + (photo.Filter == 2 ? 6f : 0f);
            float offset = 128f * (1f - contrast) + light;
            float r = .2126f * (1f - saturation) * contrast;
            float g = .7152f * (1f - saturation) * contrast;
            float b = .0722f * (1f - saturation) * contrast;
            float diagonal = saturation * contrast;
            return [r + diagonal, g, b, 0, (offset + warmth) / 255f,
                    r, g + diagonal, b, 0, offset / 255f,
                    r, g, b + diagonal, 0, (offset - warmth) / 255f,
                    0, 0, 0, 1, 0];
        }

        private static SKBitmap NormalizeOrientation(SKBitmap source, SKEncodedOrigin origin, int maximumDimension)
        {
            int width = source.Width;
            int height = source.Height;
            bool swapped = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
            float scale = Math.Min(1f, (float)maximumDimension / Math.Max(width, height));
            SKBitmap result = new(Math.Max(1, (int)Math.Round((swapped ? height : width) * scale)),
                Math.Max(1, (int)Math.Round((swapped ? width : height) * scale)));
            SKMatrix transform = origin switch
            {
                SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, width, 0, 1, 0, 0, 0, 1),
                SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, width, 0, -1, height, 0, 0, 1),
                SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, height, 0, 0, 1),
                SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
                SKEncodedOrigin.RightTop => new SKMatrix(0, -1, height, 1, 0, 0, 0, 0, 1),
                SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, height, -1, 0, width, 0, 0, 1),
                SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, width, 0, 0, 1),
                _ => SKMatrix.Identity,
            };
            using SKCanvas canvas = new(result);
            canvas.Clear(SKColors.Transparent);
            canvas.Scale(scale);
            canvas.Concat(transform);
            canvas.DrawBitmap(source, 0, 0, new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.None));
            return result;
        }
    }
}

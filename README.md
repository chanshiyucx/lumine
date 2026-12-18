# Lumine

Lumine is a personal photo gallery with two parts:

- `pipeline/` is a Rust program that reads your photos, creates web-friendly images and thumbnails, and writes a `manifest.json` file.
- `web/` is a Next.js app that reads the manifest and displays the photos as a gallery, albums, photo pages, and a map.

The basic flow is:

```text
Photo folders -> Rust pipeline -> Generated media folder -> Next.js gallery
```

## Requirements

- macOS (the image pipeline uses the macOS `sips` tool)
- Rust and Cargo
- Node.js 24 or newer
- pnpm

## 1. Prepare your photos

Put photos inside album folders. Album folder names must use the format `YYYYMMDD-Name`:

```text
photos/
  20260820-Berlin/
    IMG_0001.jpg
    IMG_0002.heic
  20260901-Paris/
    IMG_0003.png
```

Supported source formats are JPEG, PNG, WebP, HEIF, HEIC, and HIF.

## 2. Run the backend pipeline

Create the pipeline configuration:

```bash
cd pipeline
cp pipeline.toml.example pipeline.toml
```

Open `pipeline.toml` and update the paths:

```toml
source_path = "/absolute/path/to/photos"
target_path = "/absolute/path/to/lumine-output"

originals_dir = "gallery"
thumbnails_dir = "thumbnails"
thumbnail_width = 960
thumbnail_format = "webp"
thumbnail_quality = 92
avif_quality = 95
avif_speed = 6

# Use [] to publish every supported image without a private tag.
# Use ["Aether"] to publish only files with that macOS Finder tag.
[public]
dir = "public"
tags = []

# Files with any of these Finder tags are built into the private tree,
# even if they also carry a public tag.
[private]
dir = "private"
tags = ["Private"]
```

Run the pipeline from the `pipeline/` directory:

```bash
./build.sh
```

The first run may take a while because Cargo needs to download and compile the Rust dependencies. The generated folder will look like this:

```text
lumine-output/
  public/
    gallery/       # Full-size AVIF images
    thumbnails/    # Smaller preview images
    manifest.json  # Photo data used by the frontend
  private/         # Same layout, for photos with a private tag
  state.json       # Source file sizes and modification times
```

The pipeline keeps the album folder structure in both trees and extracts useful EXIF data when available, such as the capture time, camera settings, and GPS location. Manifest URLs are relative to their own tree, so a private photo shares its album with the public photos of the same folder. Later runs reuse unchanged files. If a source photo is changed, removed, or no longer has a selected Finder tag, the generated output is updated automatically. When a photo moves between public and private, its existing images are moved to the other tree instead of being re-encoded.

AVIF images and thumbnails are generated independently from the source photos. To refresh AVIF encoding, delete the relevant files under `gallery/`; to refresh thumbnails, delete the relevant files under `thumbnails/`. To refresh metadata extraction or the ThumbHash algorithm, delete `manifest.json`. Run `./build.sh` afterward; existing images are reused when rebuilding the manifest. Encoding settings apply to newly generated images.

`state.json` stores only source file sizes and modification times. If it is missing, the pipeline keeps usable images and establishes a new source baseline. When adopting this state format, delete the old `state.json` once before building. For a complete rebuild, delete both image directories, `manifest.json`, and `state.json`.

See [the build design](docs/pipeline/009-增量构建与手动重建方案.md) for the update and recovery rules.

> Keep `source_path` and `target_path` separate. Neither directory may be inside the other.

## 3. Make the generated media available

The frontend needs to access the `public/` tree over HTTP. For a quick local test, start a static file server in a second terminal:

```bash
python3 -m http.server 8080 --directory /absolute/path/to/lumine-output/public
```

Your manifest should now be available at [http://localhost:8080/manifest.json](http://localhost:8080/manifest.json).

For production, set `MEDIA_BASE_URL` to the published `public/` directory, for example `https://cloud.example.com/public/`. Keep `state.json` local. It lists every source file, including private ones.

### Private photos on R2

Keep `public/` and `private/` in the same bucket. **Before uploading private files**, disable the R2 development URL and enforce a WAF allowlist on every public bucket domain. Block all paths outside `/public/`. Verify that the public domain denies `/private/manifest.json` and private images. A signed URL cannot protect an object accessible through another public endpoint.

Set the six private-mode variables in [web/.env.example](web/.env.example) before building. Use dedicated **Object Read Only** S3 credentials scoped to this bucket. Allow cross-origin GETs from the gallery origin in the bucket CORS policy. Next.js checks the session and reads the private manifest server-side. The browser loads originals and thumbnails directly from R2 using signed GET URLs. Anyone with a complete URL can reuse it until the original three-day session expires, even after a password change. Private images bypass the public CDN.

See the [deployment checklist](docs/web/059-隐私照片方案.md#7-r2-访问与跨域配置). Run `node --test tests/private-r2.test.mjs` from `web/` to test signing without credentials.

> **Caching and updated photos.** The production media host serves images with `Cache-Control: max-age=31536000` (one year). Image URLs are derived from the source path and carry no content version, so when a source photo changes, the pipeline overwrites the files at the same URL. Visitors who already viewed the old image may keep seeing it from their browser cache for up to a year; purging the CDN only refreshes the edge, not browsers. This risk is accepted because photos are rarely re-exported. If you need a changed photo to show up reliably, rename the source file (which produces a new URL), or switch to versioned URLs as described in [the Viewer evaluation](docs/web/053-Viewer性能与代码规范优化评估.md#41-p0让一年缓存和同路径更新一致). Do not cache `manifest.json` for long; the frontend revalidates it every 30 seconds.

## 4. Run the frontend

In a new terminal:

```bash
cd web
pnpm install
cp .env.example .env.local
```

For the local media server above, set `web/.env.local` to:

```dotenv
MEDIA_BASE_URL=http://localhost:8080
```

Then start Next.js:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Useful pages include:

- `/` - photo gallery
- `/albums` - album list
- `/map` - albums placed on a map

## Optional: enable the map page

The map page also reads `map.json` from `MEDIA_BASE_URL`. Create it in `public/` next to `manifest.json` and add coordinates for any albums you want to show:

```json
{
  "version": 1,
  "locations": {
    "20260820-Berlin": {
      "lat": 52.52,
      "lng": 13.405,
      "timeZone": "Europe/Berlin"
    },
    "20260901-Paris": {
      "lat": 48.8566,
      "lng": 2.3522,
      "timeZone": "Europe/Paris"
    }
  }
}
```

Album keys must exactly match the album folder names.

The optional `timeZone` uses an IANA name for the shooting location. Photo details, gallery dates, and photo share images display `takenAt` in this zone, including daylight saving time. Without it, they preserve the recorded date and offset. Keep the original `takenAt` offset accurate; the display conversion does not correct camera clock errors. An absent `map.json` (HTTP 404) leaves the gallery usable and the map empty.

## Everyday workflow

After the first setup, the normal workflow is short:

1. Add or edit photos inside `source_path`.
2. Run `cd pipeline && ./build.sh`.
3. Upload or serve the updated output folder.
4. Refresh the website. The frontend checks the manifest for updates every 30 seconds.

## Useful frontend commands

Run these inside `web/`:

```bash
pnpm lint        # Check code style
pnpm type-check  # Check TypeScript
pnpm build       # Create a production build
pnpm start       # Run the production build
```

## Troubleshooting

- **The gallery is empty:** check `public.tags`. Use `[]` for all photos without a private tag, or add the configured Finder tag to your files.
- **An album name causes an error:** use the `YYYYMMDD-Name` format, for example `20260820-Berlin`.
- **The frontend cannot load photos:** open `MEDIA_BASE_URL/manifest.json` in a browser and confirm that the image paths in it resolve under the same base URL.
- **The pipeline rejects the paths:** use two separate, non-nested directories for `source_path` and `target_path`.

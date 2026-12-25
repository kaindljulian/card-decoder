"""Downloads, converts and uploads the card images that the bucket is missing."""

import os
import time

import boto3
import cv2
from cardinfo import RESOURCES
from dotenv import load_dotenv
from tqdm import tqdm

BUCKET = "small-world-cards"
REQUEST_RATE = 2  # max downloads per second

RAW_DIR = RESOURCES / "raw_images"
FULL_DIR = RESOURCES / "processed_images"
CROPPED_DIR = RESOURCES / "cropped_images"

IMAGE_WIDTH = 813
CROP_TOP = 216
CROP_SIZE = (619, 619)
CROP_SIZE_PENDULUM = (706, 520)


def make_s3_client():
    load_dotenv()
    return boto3.client(
        service_name="s3",
        endpoint_url=f"https://{os.environ['ACCOUNT_ID']}.r2.cloudflarestorage.com",
        aws_access_key_id=os.environ["ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["SECRET_ACCESS_KEY"],
        region_name="auto",
    )


def list_uploaded(s3, folder):
    pages = s3.get_paginator("list_objects_v2").paginate(Bucket=BUCKET, Prefix=f"{folder}/")
    return {
        obj["Key"].removeprefix(f"{folder}/").removesuffix(".webp")
        for page in pages
        for obj in page.get("Contents", [])
    }


def download_image(session, card, path):
    images = card["card_images"]
    url = next((i for i in images if i["id"] == card["id"]), images[0])["image_url"]
    response = session.get(url, timeout=30)
    response.raise_for_status()
    path.write_bytes(response.content)


def crop_image(img, card):
    is_pendulum = "pendulum" in card["frameType"]
    width, height = CROP_SIZE_PENDULUM if is_pendulum else CROP_SIZE
    left = (IMAGE_WIDTH - width) // 2
    return img[CROP_TOP : CROP_TOP + height, left : left + width]


def downscale_image(img, max_size=252):
    height, width = img.shape[:2]
    scale = max_size / max(height, width)
    if scale >= 1:
        return img
    size = (int(width * scale), int(height * scale))
    return cv2.resize(img, size, interpolation=cv2.INTER_AREA)


def upload_image(s3, path, folder):
    s3.upload_file(
        str(path), BUCKET, f"{folder}/{path.name}", ExtraArgs={"ContentType": "image/webp"}
    )


def sync_image(session, s3, card):
    raw_path = RAW_DIR / f"{card['id']}.jpg"
    if not raw_path.exists():
        download_image(session, card, raw_path)
        time.sleep(1 / REQUEST_RATE)

    img = cv2.imread(str(raw_path))
    if img is None:
        raw_path.unlink()
        raise ValueError("unreadable image, deleted so the next run downloads it again")

    full_path = FULL_DIR / f"{card['id']}.webp"
    cropped_path = CROPPED_DIR / f"{card['id']}.webp"
    cv2.imwrite(str(full_path), img, [cv2.IMWRITE_WEBP_QUALITY, 80])
    cropped = downscale_image(crop_image(img, card))
    cv2.imwrite(str(cropped_path), cropped, [cv2.IMWRITE_WEBP_QUALITY, 50])
    upload_image(s3, full_path, "full")
    upload_image(s3, cropped_path, "cropped")


def sync_images(session, cards, confirm=None):
    for folder in (RAW_DIR, FULL_DIR, CROPPED_DIR):
        folder.mkdir(parents=True, exist_ok=True)

    s3 = make_s3_client()
    uploaded = list_uploaded(s3, "full") & list_uploaded(s3, "cropped")
    missing = [card for card in cards if str(card["id"]) not in uploaded]
    if not missing:
        print("All images are uploaded.")
        return
    if confirm:
        confirm(f"Ready to download and upload images for {len(missing)} cards. Proceed?")

    failed = 0
    for card in tqdm(missing, unit="card", desc="Syncing images"):
        try:
            sync_image(session, s3, card)
        except Exception as e:
            failed += 1
            tqdm.write(f"Error on {card['id']} {card['name']}: {e}")
    print(f"Synced {len(missing) - failed} images, {failed} failed.")

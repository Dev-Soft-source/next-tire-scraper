from bs4 import BeautifulSoup
from pathlib import Path
import cloudscraper
import requests
import random
import time
import re
import csv
import logging

CSV_FILE = Path("tires.csv")
REQUEST_DELAY = (5.5, 7.0)  # seconds
BASE_URL = "https://www.muchoneumatico.com/neumaticos/buscar/-/-/-/-/-/" 

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
# ------------------------
# Helpers
# ------------------------
def parse_price(text: str | None) -> float | None:
    if not text:
        return None
    return parse_mixed_number(text)

def parse_mixed_number(text: str) -> float | None:
    """
    Safely parse numbers like:
    1.923,05 -> 1923.05
    1.158.96 -> 1158.96
    1,158.96 -> 1158.96
    1158.96  -> 1158.96
    """
    if not text:
        return None

    text = text.strip()
    # Keep only digits, dots, commas
    text = ''.join(c for c in text if c.isdigit() or c in '.,')

    # Find last separator (decimal)
    last_dot = text.rfind('.')
    last_comma = text.rfind(',')

    decimal_pos = max(last_dot, last_comma)

    if decimal_pos == -1:
        # Pure integer
        try:
            return float(text)
        except ValueError:
            return None

    integer_part = text[:decimal_pos].replace('.', '').replace(',', '')
    decimal_part = text[decimal_pos + 1:]

    normalized = f"{integer_part}.{decimal_part}"

    try:
        return float(normalized)
    except ValueError:
        return None

def extract_size(size_text: str) -> dict:
    if not size_text:
        return {
            "width": None,
            "profile": None,
            "diameter": None,
            "load_speed_index": None,
        }

    raw_text = size_text.strip()
    numeric_value = parse_mixed_number(raw_text)

    match = re.search(
        r"""
        (?P<width>\d{1,3}(?:\.\d{1,2})?)  # width, e.g., 175 or 2.00
        (?:/)?                             # optional slash
        (?P<profile>\d{1,3})?              # optional profile
        [R-]?                              # R or '-' separator
        (?P<diameter>\d{1,2})              # diameter
        \s*
        (?P<load_speed>[A-Z\d/]{1,6})?    # load + speed
        """,
        raw_text,
        re.VERBOSE | re.IGNORECASE
    )

    if not match:
        return {
            "width": None,
            "profile": None,
            "diameter": None,
            "load_speed_index": None,
            "numeric_value": numeric_value,
        }

    width = float(match.group("width")) if match.group("width") else None
    profile = int(match.group("profile")) if match.group("profile") else None
    diameter = int(match.group("diameter")) if match.group("diameter") else None
    load_speed_index = match.group("load_speed") if match.group("load_speed") else None

    return {
        "width": width,
        "profile": profile,
        "diameter": diameter,
        "load_speed_index": load_speed_index,
        "numeric_value": numeric_value,
    }

# ------------------------
# Main Scraper
# ------------------------

def extract_tires( html: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    container = soup.select(".page_result-cont_div")

    if not container:
        logger.info(f"✓ page_result-cont_div not found")
        raise RuntimeError("page_result-cont_div not found")
    # rows = container.select(":scope > div > .row")
    logger.info(f"✓ Rows found: {len(container)}")
    tires = []
    for ele in container:
        for row in ele.select(":scope > div > .row"):
            veh = row.select_one(".p2_div_show")
            season, vehicle, *rest = [span.get("title") for span in veh.select(".sprite_show") if span.get("title")]

            checkbox = row.select_one("input.to_compare")
            product_id = checkbox["data-id"] if checkbox else None

            brand_img = row.select_one(".img_logo_div_result img")
            brand = brand_img["alt"] if brand_img else None

            name_el = row.select_one(".title_h5_div_result")
            size_el = row.select_one(".title_p1_div_result")

            name = name_el.get_text(strip=True) if name_el else None

            size_text = size_el.get_text(strip=True) if size_el else ""
            size_data = extract_size(size_text)
 
            price_el = row.select_one(".precio-nuevo")
            price = parse_price(price_el.get_text()) if price_el else None

            stock_el = row.select_one(".uds-en-stock span.text-success, .uds-en-stock span.text-warning")
            in_stock = stock_el.get_text(strip=True) if stock_el else None

            stock_input = row.select_one("input[id^='totalStock']")
            stock_value = (
                str(stock_input["value"]) if stock_input and "value" in stock_input.attrs else None
            )
            stock_qty = int(stock_value) if stock_value is not None and str(stock_value).isdigit() else None

            product_img = row.select_one(".col-neumatico_img picture source[type='image/webp']")
            image_url = product_img.get("srcset") if product_img else None

            link_el = row.select_one("a[href*='/neumaticos/']")
            product_url = link_el["href"] if link_el else None

            db_span = row.select_one("span.text-dB")
            noise_db = db_span.get_text(strip=True) if db_span else None
            noise = int(noise_db.replace("dB", "")) if noise_db else None

            fuel = None
            wet = None

            for block in row.select("div.p_result_p4_div_result"):
                i = 0
                for span in block.select("span"):
                    cls = span.get("class")
                    if not cls:
                        continue

                    # only count ef* spans
                    if cls[0].startswith("ef"):
                        i += 1

                        if i == 1:
                            fuel = cls[0][-1]   # efD -> D
                        elif i == 2:
                            wet = cls[0][-1]    # efC -> C
                            i = 0
            tires.append({
                "product_id": product_id,
                "brand": brand,
                "model": name,
                "size": size_text,
                # "width": size_data["width"],
                # "profile": size_data["profile"],
                # "diameter": size_data["diameter"],
                # "load_speed": size_data["load_speed_index"],
                #"season": season,
                "vehicle": vehicle,
                "price": price,
                "tire_type": season,                
                "in_stock": in_stock,
                "stock_available": stock_qty,                
                "fuel_rating": fuel,
                "wet_performance": wet,
                "noise_rating": noise,
                "product_url": product_url,
                "image_url": image_url,
            })
    return tires
# ------------------------
# CSV Export
# ------------------------

def write_csv(data: list[dict], csv_path: Path):
    if not data:
        print("No data to write")
        return

    fieldnames = data[0].keys()

    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=fieldnames,
            delimiter=",",
            quotechar='"',
            quoting=csv.QUOTE_MINIMAL,
        )
        writer.writeheader()
        writer.writerows(data)

def scrape_all_pages(brand, backoff_base=1.5, max_retries=8) -> list[dict]:
#    brands = ["LANVIGATOR", "ROADCRUZA", "COMFORSER", "RADAR", "ANTARES"]
    all_tires = []

    for attempt in range(max_retries):
        try:
            scraper = cloudscraper.create_scraper()
            url = f"{BASE_URL}{brand}/"
            print(brand, " and ", url)
            resp = scraper.get(url)
            time.sleep(random.uniform(7.0, 10.0))
            if resp.status_code != 200:
                time.sleep(backoff_base ** attempt)
                continue

            tires = extract_tires(resp.text)
            print(f"✅ Extracted {len(tires)} tires")

            if tires:  # only return if data is found
                all_tires.extend(tires)
                break
            else:
                print("No tires found, retrying...")
                time.sleep(backoff_base ** attempt)
            
        except Exception as e:
            print("Retry error:", e)
            time.sleep(backoff_base ** attempt)

    return all_tires

def get_last_page(soup):
    pages = soup.select(".pagination a")
    if not pages: return 1
    nums = [int(a.get_text()) for a in pages if a.get_text().isdigit()]
    return max(nums) if nums else 1


# ------------------------
# Page scraper with retries
# ------------------------
def scrape_page(url: str, max_retries=8, backoff_base=1.5):
    all_tires = []
    scraper = cloudscraper.create_scraper()
    for attempt in range(max_retries):
        try:
            time.sleep(random.uniform(*REQUEST_DELAY))
            resp = scraper.get(url)
            if resp.status_code != 200:
                time.sleep(backoff_base ** attempt)
                continue

            tires = extract_tires(resp.text)
            print(f"✅ Extracted {len(tires)} tires")

            if tires:  # only return if data is found
                logger.info(f"Succeeded to scrape {url}")
                all_tires.extend(tires)
                break
            else:
                print("No tires found, retrying...")
                time.sleep(backoff_base ** attempt)
            print(f"No container found on {url}, retrying...")
            time.sleep(backoff_base ** attempt)
        except Exception as e:
            time.sleep(backoff_base ** attempt)
            print(f"Failed to scrape {e}")
    if not all_tires:
        scrape_page(url)
    return all_tires

# ------------------------
# Main scraper
# ------------------------
def scrape_all() -> list[dict]:
    all_tires = []

    for attempt in range(3):
        try:
            scraper = cloudscraper.create_scraper()
                        
            first_soup = scraper.get(BASE_URL)
            time.sleep(random.uniform(7.0, 10.0))
            
            if first_soup.status_code != 200:
                time.sleep(1.5 ** attempt)
                continue

            tires = extract_tires(first_soup.text)
            if tires:  # only return if data is found
                all_tires.extend(tires)
                break;
            else:
                print("No tires found, retrying...")
                time.sleep(1.5 ** attempt)

        except Exception as e:
            print("Retry error:", e)
            time.sleep(1.5 ** attempt)

    # Loop through remaining pages
    for page_num in range(2, 200):
        page_url = f"{BASE_URL}/{page_num}?orden=discounted_price%3Aasc"
        retries = 3
        if(page_num == 6):
            break
        while retries > 0:
            try:
                print(f"🔄 Scraping page {page_num}")
                scraper = cloudscraper.create_scraper()
                response = scraper.get(page_url)
                time.sleep(random.uniform(7.0, 10.0))

                if response.status_code == 200:
                    tires = extract_tires(response.text)  # <-- pass .text
                    all_tires.extend(tires)
                    print(f"✅ Extracted {len(tires)} tires")
                    break  # Success, move to next page
                else:
                    retries -= 1
            except Exception as e:
                retries -= 1
                print(f"❌ Failed page {page_num}, retries left: {retries}. Error: {e}")
                time.sleep(2 + random.random() * 3)

    return all_tires


# ------------------------
# Run
# ------------------------

# if __name__ == "__main__":
#     brand = ['BRIDGESTONE']
#     tires = scrape_all_pages(brand)
#     write_csv(tires, CSV_FILE)

#     print(f"✅ Extracted {len(tires)} tires")
#     print(f"📄 CSV written to: {CSV_FILE.resolve()}")

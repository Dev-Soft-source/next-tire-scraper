from fastapi import FastAPI, APIRouter, HTTPException, Query, Depends
from fastapi.responses import StreamingResponse
from fastapi import BackgroundTasks
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, Column, String, Integer, Float, DateTime, Boolean, Text, ForeignKey, Index, tuple_
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session, relationship

from scraper import scrape_all_pages, write_csv, scrape_page

import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from apscheduler.schedulers.background import BackgroundScheduler
from bs4 import BeautifulSoup
import requests
import time
import csv
import io
import re
import locale

# Set locale to Spanish (Spain)
locale.setlocale(locale.LC_ALL, 'es_ES.UTF-8')

CSV_FILE = Path("tires.csv")

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# PostgreSQL connection
DATABASE_URL = os.environ.get('DATABASE_URL', 'postgresql://postgres_user:dZTzXgxmYnrGZE51Bj2xxbKmJ18pBkzI@dpg-d50ei18gjchc73caqlo0-a.oregon-postgres.render.com/tire_monitoring_eba0')
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

scraper_status = {"running_loop": False}
# Database Models
class Brand(Base):
    __tablename__ = 'brands'
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    tires = relationship('Tire', back_populates='brand_rel')

class TireType(Base):
    __tablename__ = 'tire_types'
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    tires = relationship('Tire', back_populates='type_rel')

class Tire(Base):
    __tablename__ = 'tires'
    id = Column(Integer, primary_key=True, index=True)
    brand_id = Column(Integer, ForeignKey('brands.id'))
    tire_type_id = Column(Integer, ForeignKey('tire_types.id'))
    model = Column(String(200), nullable=False)
    vehicle = Column(String(50), nullable=False)
    size = Column(String(50), nullable=False, index=True)
    price = Column(Float, nullable=True)
    previous_price = Column(Float, nullable=True)
    stock_available = Column(Integer, default=0)
    fuel_rating = Column(String(10), nullable=True)
    wet_performance = Column(String(10), nullable=True)
    noise_rating = Column(String(10), nullable=True)
    image_url = Column(Text, nullable=True)
    product_url = Column(Text, nullable=True)
    #technical_attributes = Column(Text, nullable=True)
    last_updated = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    brand_rel = relationship('Brand', back_populates='tires')
    type_rel = relationship('TireType', back_populates='tires')
    
    __table_args__ = (
        Index('idx_tire_size', 'size'),
        Index('idx_tire_brand', 'brand_id'),
    )

class RefreshConfig(Base):
    __tablename__ = 'refresh_config'
    id = Column(Integer, primary_key=True, index=True)
    tire_size = Column(String(50), unique=True, nullable=False)
    is_priority = Column(Boolean, default=False)
    refresh_interval_days = Column(Integer, default=7)
    last_refresh = Column(DateTime, nullable=True)
    next_refresh = Column(DateTime, nullable=True)

class JobLog(Base):
    __tablename__ = 'job_logs'
    id = Column(Integer, primary_key=True, index=True)
    job_type = Column(String(50), nullable=False)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=True)
    records_inserted = Column(Integer, default=0)
    records_updated = Column(Integer, default=0)
    errors = Column(Text, nullable=True)
    status = Column(String(20), default='running')

# Create tables
Base.metadata.create_all(bind=engine)

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Pydantic Models
class TireResponse(BaseModel):
    id: int
    brand: Optional[str] = None
    tire_type: Optional[str] = None
    model: str
    size: str
    vehicle: str
    price: Optional[float] = None
    previous_price: Optional[float] = None
    stock_available: int
    fuel_rating: Optional[str] = None
    wet_performance: Optional[str] = None
    noise_rating: Optional[str] = None
    image_url: Optional[str] = None
    product_url: Optional[str] = None
    #technical_attributes: Optional[str] = None
    last_updated: datetime
    price_drop_percentage: Optional[float] = None

class DashboardStats(BaseModel):
    total_tires: int
    updated_today: int
    updated_this_week: int
    all_scrapeing: bool
    last_job_status: Optional[str] = None
    last_job_time: Optional[datetime] = None

class JobLogResponse(BaseModel):
    id: int
    job_type: str
    start_time: datetime
    end_time: Optional[datetime] = None
    records_inserted: int
    records_updated: int
    errors: Optional[str] = None
    status: str

class RefreshConfigResponse(BaseModel):
    id: int
    tire_size: str
    is_priority: bool
    refresh_interval_days: int
    last_refresh: Optional[datetime] = None
    next_refresh: Optional[datetime] = None

class RefreshConfigCreate(BaseModel):
    tire_size: str
    is_priority: bool = False
    refresh_interval_days: int = 7

class UserCreate(BaseModel):
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class PasswordChange(BaseModel):
    old_password: str
    new_password: str

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")


@app.get("/")
async def root():
    """Deployment health: GET / should return 200 (not 404)."""
    return {
        "service": "tire-scraper-api",
        "docs": "/docs",
        "health": "/api/health",
    }

def scrap_all_tire_data(db: Session) -> dict:
    try:
        brands = db.query(Brand).all()
        brand_map = {b.name: b for b in brands}
        for element in brands:
            tires = scrape_all_pages(brand_map)

        return {'success': True, 'tires': tires, 'count': len(tires)}
    except Exception as e:
        return {'success': False, 'error': str(e), 'tires': [], 'count': 0}

import re

def extract_size(size_text: str) -> dict:
    size_text = size_text.replace(",", ".").strip()

    match = re.search(
        r"""
        (?P<width>\d{1,3}(?:\.\d{1,2})?)  # width: 175 or 250.3
        (?:/)?                            
        (?P<profile>\d{1,3})?             
        [R-]?                             
        (?P<diameter>\d{1,2})             
        \s*
        (?P<load_speed>[A-Z\d/]{1,6})?
        """,
        size_text,
        re.VERBOSE | re.IGNORECASE
    )

    if not match:
        return {
            "width": None,
            "profile": None,
            "diameter": None,
            "load_speed_index": None,
        }

    raw_width = match.group("width")

    width = (
        int(raw_width)
        if raw_width and raw_width.isdigit()
        else float(raw_width) if raw_width else None)

    profile = int(match.group("profile")) if match.group("profile") else None
    diameter = int(match.group("diameter")) if match.group("diameter") else None
    load_speed_index = match.group("load_speed")

    return {
        "width": width,
        "profile": profile,
        "diameter": diameter,
        "load_speed_index": load_speed_index,
    }

# Scraping Functions
def scrape_tire_data(tire_size: str, db: Session) -> dict:
    """Scrape tire data from muchoneumatico.com"""
    try:
        size_data = extract_size(tire_size)

        print(size_data)

        url = f"https://www.muchoneumatico.com/neumaticos/buscar/{size_data["width"]}/{size_data["profile"]}/{size_data["diameter"]}/-/-/-/"

        mock_tires = scrape_page(url)
        
        return {'success': True, 'tires': mock_tires, 'count': len(mock_tires)}
    except Exception as e:
        return {'success': False, 'error': str(e), 'tires': [], 'count': 0}

def proc_all_data(db: Session):
    job_log = JobLog(
        job_type="All scraping",
        start_time=datetime.now(timezone.utc),
        status="running"
    )
    db.add(job_log)
    db.commit()

    total_inserted = 0
    total_updated = 0
    had_errors = False

    try:
        brands = db.query(Brand).all()

        for brand in brands:
            try:
                tires = scrape_all_pages(brand.name)
                if not tires:
                    continue

                inserted, updated = import_tire_data_bulk(tires, db)
                total_inserted += inserted
                total_updated += updated

            except Exception as e:
                had_errors = True
                db.rollback()
                logging.exception(f"Failed scraping brand {brand.name}")

        job_log.end_time = datetime.now(timezone.utc)
        job_log.records_inserted = total_inserted
        job_log.records_updated = total_updated
        job_log.status = "partial_success" if had_errors else "success"
        db.commit()

    except Exception as e:
        db.rollback()
        job_log.end_time = datetime.now(timezone.utc)
        job_log.errors = str(e)
        job_log.status = "failed"
        db.commit()

        logging.exception("Scraping job failed completely")

    finally:
        scraper_status["running_loop"] = False

def import_tire_data_bulk(tires: list[dict], db: Session) -> tuple[int, int]:
    inserted = 0
    updated = 0

    if not tires:
        return 0, 0

    # -------------------------
    # 1️⃣ Preload Brands
    # -------------------------
    brand_names = {t["brand"] for t in tires if t.get("brand")}
    brands = db.query(Brand).filter(Brand.name.in_(brand_names)).all()
    brand_map = {b.name: b for b in brands}

    for name in brand_names:
        if name not in brand_map:
            b = Brand(name=name)
            db.add(b)
            db.flush()
            brand_map[name] = b

    # -------------------------
    # 2️⃣ Preload Tire Types
    # -------------------------
    type_names = {t["tire_type"] for t in tires if t.get("tire_type")}
    types = db.query(TireType).filter(TireType.name.in_(type_names)).all()
    type_map = {t.name: t for t in types}

    for name in type_names:
        if name not in type_map:
            tt = TireType(name=name)
            db.add(tt)
            db.flush()
            type_map[name] = tt

    # -------------------------
    # 3️⃣ Preload Existing Tires
    # -------------------------
    keys = {
        (brand_map[t["brand"]].id, t["model"], t["size"])
        for t in tires
    }

    existing = db.query(Tire).filter(
        tuple_(Tire.brand_id, Tire.model, Tire.size).in_(keys)
    ).all()

    existing_map = {
        (t.brand_id, t.model, t.size): t
        for t in existing
    }

    # -------------------------
    # 4️⃣ Prepare Inserts / Updates
    # -------------------------
    new_objects = []

    for t in tires:
        brand_id = brand_map[t["brand"]].id
        type_id = type_map[t["tire_type"]].id
        key = (brand_id, t["model"], t["size"])

        if key in existing_map:
            et = existing_map[key]
            et.previous_price = et.price
            et.price = t["price"]
            et.stock_available = t["stock_available"]
            et.fuel_rating = t.get("fuel_rating")
            et.vehicle = t.get("vehicle")
            et.wet_performance = t.get("wet_performance")
            et.noise_rating = t.get("noise_rating")
            et.image_url = t.get("image_url")
            et.product_url = t.get("product_url")
            et.last_updated = datetime.now(timezone.utc)
            updated += 1
        else:
            new_objects.append(
                Tire(
                    brand_id=brand_id,
                    tire_type_id=type_id,
                    model=t["model"],
                    size=t["size"],
                    price=t["price"],
                    previous_price=t["price"],
                    stock_available=t["stock_available"],
                    vehicle=t.get("vehicle"),
                    fuel_rating=t.get("fuel_rating"),
                    wet_performance=t.get("wet_performance"),
                    noise_rating=t.get("noise_rating"),
                    image_url=t.get("image_url"),
                    product_url=t.get("product_url"),
                )
            )

    if new_objects:
        db.bulk_save_objects(new_objects)
        inserted = len(new_objects)

    db.commit()
    return inserted, updated
    
def run_scraping_job(db: Session):
    """Background job to scrape tire data"""
    job_log = JobLog(
        job_type='scraping',
        start_time=datetime.now(timezone.utc),
        status='running'
    )
    db.add(job_log)
    db.commit()
    
    try:
        # Get all tire sizes from refresh config
        configs = db.query(RefreshConfig).all()
        total_inserted = 0
        total_updated = 0
        
        for config in configs:
            tire_data = scrape_tire_data(config.tire_size, db)
            if tire_data['success']:
                inserted, updated = import_tire_data_bulk(tire_data, db)
                total_inserted += inserted
                total_updated += updated
                
                config.last_refresh = datetime.now(timezone.utc)
                db.commit()
            
            time.sleep(2)  # Rate limiting
        
        job_log.end_time = datetime.now(timezone.utc)
        job_log.records_inserted = total_inserted
        job_log.records_updated = total_updated
        job_log.status = 'success'
        db.commit()
    except Exception as e:
        job_log.end_time = datetime.now(timezone.utc)
        job_log.errors = str(e)
        job_log.status = 'failed'
        db.commit()
        logging.error(f"Scraping job failed: {e}")

def scheduled_scrape():
    db = SessionLocal()
    try:
        run_scraping_job(db)
    finally:
        db.close()

def schedule_refresh_job(config: RefreshConfig):
    job_id = f"tire_scrape_{config.id}"

    if scheduler.get_job(job_id):
        return
    scheduler.add_job(
        scheduled_scrape,
        trigger="interval",
        days=config.refresh_interval_days,
        id=job_id,
        replace_existing=True,
    )

    logger.info(
        f"Scheduled job {job_id} "
        f"(every {config.refresh_interval_days} days)"
    )

def reschedule_refresh_job(config: RefreshConfig):
    job_id = f"tire_scrape_{config.id}"

    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)

    schedule_refresh_job(config)

def delete_refresh_job(config_id: int):
    job_id = f"tire_scrape_{config_id}"

    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)

# API Routes
@api_router.get("/health")
async def api_health():
    """Quick check that `/api` routes are mounted (use this to debug 404s)."""
    return {"status": "ok"}


@api_router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats(db: Session = Depends(get_db)):
    """Get dashboard statistics"""
    total_tires = db.query(Tire).count()
    all_scrapeing=scraper_status["running_loop"]
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=7)
    
    updated_today = db.query(Tire).filter(Tire.last_updated >= today_start).count()
    updated_this_week = db.query(Tire).filter(Tire.last_updated >= week_start).count()
    
    last_job = db.query(JobLog).order_by(JobLog.start_time.desc()).first()

    
    return DashboardStats(
        total_tires=total_tires,
        updated_today=updated_today,
        updated_this_week=updated_this_week,
        all_scrapeing=all_scrapeing,
        last_job_status=last_job.status if last_job else None,
        last_job_time=last_job.start_time if last_job else None,
        
    )

@api_router.get("/tires", response_model=List[TireResponse])
async def get_tires(
    width: Optional[str] = None,
    profile: Optional[str] = None,
    diameter: Optional[str] = None,
    load_index: Optional[str] = None,
    speed_index: Optional[str] = None,
    brand: Optional[str] = None,
    vehicle:  Optional[str] = None,
    season:  Optional[str] = None,
    price_drop_threshold: float = Query(10.0, description="Price drop percentage threshold"),
    skip: int = 0,
    db: Session = Depends(get_db)
):
    """Get all tires with optional filtering"""
    query = db.query(Tire)
    if width:
        query = query.filter(Tire.size.like(f"{width}/%"))
    if profile:
        query = query.filter(Tire.size.like(f"%/{profile}R%"))
    if diameter:
        query = query.filter(Tire.size.like(f"%R{diameter}%"))
    if load_index:
        query = query.filter(Tire.size.like(f"%{load_index}%"))
    if speed_index:
        query = query.filter(Tire.size.like(f"%{speed_index}%"))
    if season:
        if isinstance(season, str):
            season = [season]
        rows = (
            db.query(TireType.id).filter(TireType.name.in_(season)).all()
        )
        type_ids = [r[0] for r in rows]
        if type_ids:
            query = query.filter(Tire.tire_type_id.in_(type_ids))
    if brand:
        query = query.join(Brand).filter(Brand.name == brand)
    tires = query.offset(skip).all()
    
    result = []
    for tire in tires:
        price_drop = None
        if tire.previous_price and tire.price and tire.previous_price > 0:
            price_drop = ((tire.previous_price - tire.price) / tire.previous_price) * 100
        
        result.append(TireResponse(
            id=tire.id,
            brand=tire.brand_rel.name if tire.brand_rel else None,
            tire_type=tire.type_rel.name if tire.type_rel else None,
            model=tire.model,
            size=tire.size,
            price=tire.price,
            vehicle=tire.vehicle,
            previous_price=tire.previous_price,
            stock_available=tire.stock_available,
            fuel_rating=tire.fuel_rating,
            wet_performance=tire.wet_performance,
            noise_rating=tire.noise_rating,
            image_url=tire.image_url,
            product_url=tire.product_url,
            #technical_attributes=tire.technical_attributes,
            last_updated=tire.last_updated,
            price_drop_percentage=price_drop
        ))
    
    return result

@api_router.get("/tires/price-drops", response_model=List[TireResponse])
async def get_price_drops(
    threshold: float = Query(10.0, description="Minimum price drop percentage"),
    limit: int = 50,
    db: Session = Depends(get_db)
):
    """Get tires with significant price drops"""
    tires = db.query(Tire).filter(
        Tire.previous_price.isnot(None),
        Tire.price.isnot(None)
    ).all()
    
    result = []
    for tire in tires:
        if tire.previous_price > 0:
            price_drop = ((tire.previous_price - tire.price) / tire.previous_price) * 100
            if price_drop >= threshold:
                result.append(TireResponse(
                    id=tire.id,
                    brand=tire.brand_rel.name if tire.brand_rel else None,
                    tire_type=tire.type_rel.name if tire.type_rel else None,
                    model=tire.model,
                    size=tire.size,
                    price=tire.price,
                    vehicle=tire.vehicle,
                    previous_price=tire.previous_price,
                    stock_available=tire.stock_available,
                    fuel_rating=tire.fuel_rating,
                    wet_performance=tire.wet_performance,
                    noise_rating=tire.noise_rating,
                    image_url=tire.image_url,
                    product_url=tire.product_url,
                    #technical_attributes=tire.technical_attributes,
                    last_updated=tire.last_updated,
                    price_drop_percentage=price_drop
                ))
    
    result.sort(key=lambda x: x.price_drop_percentage or 0, reverse=True)
    return result[:limit]

@api_router.get("/job-logs", response_model=List[JobLogResponse])
async def get_job_logs(limit: int = 20, db: Session = Depends(get_db)):
    """Get job execution logs"""
    logs = db.query(JobLog).order_by(JobLog.start_time.desc()).limit(limit).all()
    return logs

@api_router.get("/refresh-config", response_model=List[RefreshConfigResponse])
async def get_refresh_configs(db: Session = Depends(get_db)):
    """Get all refresh configurations"""
    configs = db.query(RefreshConfig).all()
    return configs

@api_router.post("/refresh-config", response_model=RefreshConfigResponse)
async def create_refresh_config(config: RefreshConfigCreate, db: Session = Depends(get_db)):
    """Create or update refresh configuration for a tire size"""
    existing = db.query(RefreshConfig).filter(RefreshConfig.tire_size == config.tire_size).first()
    
    if existing:
        existing.is_priority = config.is_priority
        existing.refresh_interval_days = config.refresh_interval_days
        db.commit()
        db.refresh(existing)
        return existing
    
    new_config = RefreshConfig(
        tire_size=config.tire_size,
        is_priority=config.is_priority,
        refresh_interval_days=config.refresh_interval_days
    )
    db.add(new_config)
    db.commit()
    db.refresh(new_config)

    reschedule_refresh_job(new_config)
    return new_config

@api_router.delete("/refresh-config/{config_id}", status_code=204)
def soft_delete_refresh_config(
    config_id: int,
    db: Session = Depends(get_db)
):
    config = (db.query(RefreshConfig).filter(RefreshConfig.id == config_id).first())

    if not config:
        raise HTTPException(status_code=404, detail="Config not found")

    db.delete(config)
    delete_refresh_job(config_id)
    db.commit()

@api_router.post("/scrape/scrape_start")
async def scrape_start(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    scraper_status["running_loop"] = True
    background_tasks.add_task(proc_all_data, db)
    return {"message": "All Tire Scraping started"}

@api_router.post("/scrape/manual")
async def trigger_manual_scrape(db: Session = Depends(get_db)):
    """Automatically trigger scraping job"""
    db = SessionLocal()
    try:
        # 1️⃣ Seed default configs if table is empty
        configs = db.query(RefreshConfig).all()

        if not configs:
            default_sizes = ['205/55R16']
            for size in default_sizes:
                db.add(
                    RefreshConfig(
                        tire_size=size,
                        is_priority=True,
                        refresh_interval_days=1
                    )
                )
            db.commit()
            logger.info("Added default refresh configs")

            configs = db.query(RefreshConfig).all()

        # 2️⃣ Create / update scheduler jobs per config
        for config in configs:
            job_id = f"tire_scrape_{config.id}"

            if not scheduler.get_job(job_id):
                scheduler.add_job(
                    scheduled_scrape,
                    trigger="interval",
                    days=config.refresh_interval_days,
                    id=job_id,
                    replace_existing=True,
                )

                logger.info(
                    f"Scheduled job {job_id} "
                    f"(size={config.tire_size}, every={config.refresh_interval_days} days)"
                )

    finally:
        db.close()

    # 3️⃣ Start scheduler once
    if not scheduler.running:
        scheduler.start()
        run_scraping_job(db)
        logger.info("Scheduler started")

def getPvp(price: float) -> str:
    result = price + 10
    return locale.format_string("%.2f", result, grouping=True).replace('.', ',')

@api_router.get("/export/csv")
async def export_to_csv(db: Session = Depends(get_db)):
    """Export tire data to CSV"""
    tires = db.query(Tire).all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow([
        'ID', 'Brand', 'Type', 'Model', 'Size', 'vehicle', 'Previous Price', 'Price', 'Pvp', 
        'Stock Available', 'Fuel Rating', 'Wet Performance', 'Noise Rating',
        'Image URL', 'Product URL', 'Technical Attributes', 'Last Updated'
    ])
    
    # Write data
    for tire in tires:
        writer.writerow([
            tire.id,
            tire.brand_rel.name if tire.brand_rel else '',
            tire.type_rel.name if tire.type_rel else '',
            tire.model,
            tire.size,
            tire.vehicle,
            getPvp(tire.previous_price),
            getPvp(tire.price),
            getPvp(tire.price),            
            tire.stock_available,
            tire.fuel_rating,
            tire.wet_performance,
            tire.noise_rating,
            tire.image_url,
            tire.product_url,
            #tire.technical_attributes,
            tire.last_updated.isoformat() if tire.last_updated else ''
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=tire_data.csv"}
    )

@api_router.get("/tire-sizes")
async def get_tire_sizes(db: Session = Depends(get_db)):
    """Get all unique tire sizes"""
    sizes = db.query(Tire.size).distinct().all()
    return [size[0] for size in sizes]

@api_router.get("/vehicles")
async def get_vehicles(db: Session = Depends(get_db)):
    """Get all unique vehicles"""
    vehicles = db.query(Tire.vehicle).distinct().all()
    return [vehicle[0] for vehicle in vehicles]

@api_router.get("/brands")
async def get_brands(db: Session = Depends(get_db)):
    """Get all brands"""
    brands = db.query(Brand).all()
    return [{"id": b.id, "name": b.name} for b in brands]

# Include the router in the main app
app.include_router(api_router)

origins = [
    "http://localhost:3000",
    #"https://tire-scraper.onrender.com",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,  # or only your ngrok frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Initialize scheduler
scheduler = BackgroundScheduler()

@app.on_event("startup")
async def startup_event():
    logger.info("Application starting up...")

@app.on_event("shutdown")
async def shutdown_event():
    if scheduler.running:
        scheduler.shutdown()
    logger.info("Application shutting down...")

"""Add sample locations and lockers: python -m scripts.seed

The records are FICTIONAL demonstration data. The places exist, but these storage services do not.
The command is idempotent: existing records are never changed or duplicated.
No users, administrators or rentals are created.
"""

from decimal import Decimal

from app import crud
from app.database import SessionLocal
from app.schemas import LocationCreate, LockerCreate

# name, city, address, description, locker prefix, hourly rates (small, medium, large)
LOCATIONS = [
    (
        "Almaty International Airport",
        "Almaty",
        "Mailin St 2",
        "Arrivals hall, next to the currency exchange. Open 24 hours.",
        "A",
        (400, 600, 900),
    ),
    (
        "Almaty-2 Railway Station",
        "Almaty",
        "Abylai Khan Ave 1",
        "Ground floor, left of the main entrance. Open 24 hours.",
        "R",
        (250, 400, 600),
    ),
    (
        "Dostyk Plaza",
        "Almaty",
        "Samal-2 microdistrict 111",
        "Parking level P1, by the elevators. Open 10:00 to 22:00.",
        "D",
        (200, 350, 500),
    ),
    (
        "MEGA Alma-Ata",
        "Almaty",
        "Rozybakiev St 247A",
        "First floor, near the ice rink. Open 10:00 to 22:00.",
        "M",
        (200, 350, 550),
    ),
    (
        "Astana International Airport",
        "Astana",
        "Kabanbay Batyr Ave 119",
        "Terminal 1, domestic arrivals. Open 24 hours.",
        "T",
        (450, 650, 950),
    ),
    (
        "Nurly Zhol Railway Station",
        "Astana",
        "Mynzhyldyk Alley 1",
        "Second floor, opposite the ticket offices. Open 24 hours.",
        "N",
        (300, 450, 650),
    ),
    (
        "Shymkent Railway Station",
        "Shymkent",
        "Kabanbay Batyr Ave 1",
        "Waiting hall, near platform 1. Open 06:00 to 23:00.",
        "S",
        (200, 300, 450),
    ),
]
SIZES = ["SMALL", "SMALL", "SMALL", "SMALL", "MEDIUM", "MEDIUM", "MEDIUM", "LARGE", "LARGE"]


def main() -> None:
    added_locations = added_lockers = 0
    with SessionLocal() as db:
        for name, city, address, description, prefix, rates in LOCATIONS:
            location = crud.find_location(db, name, city)
            if location is None:
                location = crud.create_location(
                    db, LocationCreate(name=name, city=city, address=address, description=description)
                )
                added_locations += 1

            price_by_size = dict(zip(("SMALL", "MEDIUM", "LARGE"), rates))
            for index, size in enumerate(SIZES, start=101):
                number = f"{prefix}-{index}"
                if crud.find_locker(db, location.id, number) is None:
                    crud.create_locker(
                        db,
                        LockerCreate(
                            location_id=location.id,
                            number=number,
                            size=size,
                            hourly_rate=Decimal(price_by_size[size]),
                        ),
                    )
                    added_lockers += 1
    print(f"Seed finished: {added_locations} locations and {added_lockers} lockers added")


if __name__ == "__main__":
    main()

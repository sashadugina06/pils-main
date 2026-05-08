from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from .repository import ReminderRepository
from .schemas import ReminderBase
from .scheduler import start_scheduler

load_dotenv()

app = FastAPI(title="Meds Reminder API")

repo = ReminderRepository()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/reminders")
def get_reminders():
    return repo.all()


@app.post("/api/reminders")
def create_reminder(data: ReminderBase):
    return repo.create(data)


@app.delete("/api/reminders/{reminder_id}")
def delete_reminder(reminder_id: int):
    repo.delete(reminder_id)
    return {"message": "deleted"}


@app.patch("/api/reminders/{reminder_id}/status")
def update_status(reminder_id: int, status: str):
    updated = repo.update_status(reminder_id, status)
    if not updated:
        raise HTTPException(status_code=404, detail="Not found")
    return updated


start_scheduler(repo)
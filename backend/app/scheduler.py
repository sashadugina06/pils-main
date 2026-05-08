from apscheduler.schedulers.asyncio import AsyncIOScheduler
from datetime import datetime
from .email_service import send_email


scheduler = AsyncIOScheduler()


def start_scheduler(repo):
    @scheduler.scheduled_job("interval", minutes=1)
    async def check_reminders():
        today = datetime.utcnow().date().isoformat()

        for reminder in repo.all():
            if (
                reminder.date == today
                and reminder.userEmail
                and reminder.status == "pending"
            ):
                await send_email(reminder.userEmail, reminder)
                reminder.lastNotificationDate = today

    scheduler.start()
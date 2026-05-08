import os
import aiosmtplib
from email.message import EmailMessage


async def send_email(to_email: str, reminder):
    msg = EmailMessage()
    msg["From"] = os.getenv("SMTP_USER")
    msg["To"] = to_email
    msg["Subject"] = f"Напоминание: принять {reminder.name}"

    msg.set_content(
        f"""
Лекарство: {reminder.name}
Дата: {reminder.date}
Время: {reminder.time}
"""
    )

    await aiosmtplib.send(
        msg,
        hostname=os.getenv("SMTP_HOST", "smtp.gmail.com"),
        port=int(os.getenv("SMTP_PORT", 587)),
        username=os.getenv("SMTP_USER"),
        password=os.getenv("SMTP_PASS"),
        start_tls=True,
    )
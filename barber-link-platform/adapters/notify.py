"""Notification adapter layer.

Phase 1 writes every message to the outbox table. A sender for SMS or
WhatsApp reads rows with sent_at empty, delivers them, then sets sent_at.
Add a sender by implementing Sender.send and calling flush_outbox.
"""

from datetime import datetime, timezone


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class Sender:
    channel = "sms"

    def send(self, recipient, body):
        raise NotImplementedError


def enqueue(conn, channel, recipient, body):
    conn.execute(
        "INSERT INTO outbox (channel, recipient, body, created_at) VALUES (?,?,?,?)",
        (channel, recipient, body, now_iso()),
    )


def flush_outbox(conn, sender):
    rows = conn.execute(
        "SELECT id, recipient, body FROM outbox WHERE sent_at IS NULL AND channel = ? ORDER BY id",
        (sender.channel,),
    ).fetchall()
    for row in rows:
        sender.send(row["recipient"], row["body"])
        conn.execute("UPDATE outbox SET sent_at = ? WHERE id = ?", (now_iso(), row["id"]))
    return len(rows)

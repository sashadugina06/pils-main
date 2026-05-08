import type { Reminder } from '../types'

interface ReminderItemProps {
  reminder: Reminder
  onOpen: (r: Reminder) => void
}

export function ReminderItem({ reminder, onOpen }: ReminderItemProps) {
  return (
    <tr
      className="reminders-list-row"
      onClick={() => onOpen(reminder)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen(reminder)
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Открыть ${reminder.name}`}
    >
      <td>{reminder.date}</td>
      <td>{reminder.time}</td>
      <td className="reminders-list-cell-name">{reminder.name}</td>
      <td>{reminder.status === 'taken' ? 'принято' : 'ожидает'}</td>
      <td className="reminders-list-cell-muted">{reminder.intake || '—'}</td>
    </tr>
  )
}

export type ReminderStatus = 'pending' | 'taken' | 'missed'

export interface Reminder {
  id: number
  name: string
  date: string
  time: string
  dosage?: string
  intake?: string
  reminder?: string
  userEmail?: string
  status: ReminderStatus
  createdAt: string
  updatedAt: string
}
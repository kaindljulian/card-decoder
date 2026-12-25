/** What each daily login adds. */
export const ATTEMPTS_PER_DAY = 4
export const HINTS_PER_DAY = 1

/** Attempts and hints both carry over between days and between target cards. */
export interface Stock {
  attempts: number
  hints: number
  /** Daily logins still to come before the event ends. */
  loginsLeft: number
}

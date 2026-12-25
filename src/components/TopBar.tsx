import { ATTEMPTS_PER_DAY, HINTS_PER_DAY, type Stock } from '../domain/event.ts'
import { claimDailyLogin, resetSession, setStock, stock } from '../state/session.ts'
import { Link } from './Link.tsx'

function StockField({ label, field }: { label: string; field: keyof Stock }) {
  return (
    <label class="flex items-baseline gap-1.5" title="Click the number to change it">
      <span class="text-sm">{label}</span>
      <input
        type="number"
        min={0}
        max={99}
        class="stock-number"
        value={stock.value[field]}
        onChange={(event) => {
          const value = Math.trunc(event.currentTarget.valueAsNumber)
          if (value >= 0) setStock({ [field]: value })
          else event.currentTarget.value = String(stock.value[field])
        }}
      />
    </label>
  )
}

/** Title and the player's stock. */
export function TopBar() {
  return (
    <header class="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2.5">
      <h1 class="mr-auto text-2xl font-bold">
        <Link to="/">Card Decoder Companion</Link>
      </h1>
      <StockField label="Attempts" field="attempts" />
      <StockField label="Hints" field="hints" />
      <StockField label="Logins left" field="loginsLeft" />
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="btn btn-sm btn-primary"
          title={`Adds ${ATTEMPTS_PER_DAY} attempts and ${HINTS_PER_DAY} hint`}
          disabled={stock.value.loginsLeft === 0}
          onClick={claimDailyLogin}
        >
          Add daily login
        </button>
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          onClick={() => {
            if (confirm('Clear the history and start over at challenge 1?')) resetSession()
          }}
        >
          Reset
        </button>
      </div>
    </header>
  )
}

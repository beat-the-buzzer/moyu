import { useEffect, useMemo, useState } from 'react'
import bg from './assets/bg.jpg'
import './App.css'

const DAY_SECONDS = 24 * 60 * 60
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

type WorkStatus = 'invalid' | 'idle' | 'working' | 'done'

const STATUS_TEXT: Record<WorkStatus, string> = {
  invalid: '请先设置时间',
  idle: '还没上班',
  working: '摸鱼进行中',
  done: '今日已下班',
}

function parseTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 3600 + minutes * 60
}

function secondsOfDay(date: Date) {
  return (
    date.getHours() * 3600 +
    date.getMinutes() * 60 +
    date.getSeconds() +
    date.getMilliseconds() / 1000
  )
}

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.floor(seconds))
  const h = String(Math.floor(total / 3600)).padStart(2, '0')
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
}

function formatMoney(value: number, digits = 2) {
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function formatClock(date: Date) {
  return date.toLocaleTimeString('zh-CN', { hour12: false })
}

/** 逐位滚动的数字，模拟机械计数器 */
function RollingNumber({ text }: { text: string }) {
  return (
    <span className="roll">
      {Array.from(text).map((char, index) =>
        /\d/.test(char) ? (
          <span className="reel" key={index}>
            <span
              className="reel-track"
              style={{ transform: `translateY(${-Number(char)}em)` }}
            >
              {DIGITS.map((digit) => (
                <span key={digit}>{digit}</span>
              ))}
            </span>
          </span>
        ) : (
          <span className="roll-char" key={index}>
            {char}
          </span>
        ),
      )}
    </span>
  )
}

function App() {
  const [dailySalary, setDailySalary] = useState(500)
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('18:00')
  const [now, setNow] = useState(() => new Date())
  const [showSettings, setShowSettings] = useState(false)

  useEffect(() => {
    let frame = 0
    let last = 0
    const loop = (time: number) => {
      if (time - last >= 50) {
        last = time
        setNow(new Date())
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  const stats = useMemo(() => {
    const start = parseTime(startTime)
    const end = parseTime(endTime)
    const salary = Math.max(0, dailySalary || 0)

    if (start === null || end === null) {
      return {
        status: 'invalid' as WorkStatus,
        salary,
        duration: 0,
        elapsed: 0,
        earned: 0,
        progress: 0,
        hourly: 0,
        perSecond: 0,
      }
    }

    // 下班时间早于上班时间视为跨天夜班
    const duration = end > start ? end - start : DAY_SECONDS - start + end
    const nowSeconds = secondsOfDay(now)
    const rawElapsed =
      end > start
        ? nowSeconds - start
        : nowSeconds >= start
          ? nowSeconds - start
          : nowSeconds + DAY_SECONDS - start
    const elapsed = Math.min(Math.max(rawElapsed, 0), duration)
    const progress = duration > 0 ? elapsed / duration : 0
    const status: WorkStatus =
      elapsed >= duration ? 'done' : elapsed <= 0 ? 'idle' : 'working'

    return {
      status,
      salary,
      duration,
      elapsed,
      earned: salary * progress,
      progress,
      hourly: duration > 0 ? salary / (duration / 3600) : 0,
      perSecond: duration > 0 ? salary / duration : 0,
    }
  }, [dailySalary, startTime, endTime, now])

  const moneyText = formatMoney(stats.earned, 3)
  const percent = stats.progress * 100

  return (
    <div className="page" style={{ backgroundImage: `url(${bg})` }}>
      <main className="panel">
        <header className="panel-head">
          <div>
            <p className="eyebrow">今天也在努力摸鱼</p>
            <h1>时间换钱面板</h1>
          </div>
          <div className="clock">
            <span className="clock-time">{formatClock(now)}</span>
            <div className="clock-meta">
              <span className={`badge badge--${stats.status}`}>
                {STATUS_TEXT[stats.status]}
              </span>
              <button
                type="button"
                className="settings-btn"
                aria-expanded={showSettings}
                onClick={() => setShowSettings((open) => !open)}
              >
                {showSettings ? '收起' : '设置'}
              </button>
            </div>
          </div>
        </header>

        <section className="amount">
          <span className="amount-label">当前已赚</span>
          <div
            className="amount-value"
            aria-label={`当前已赚 ${moneyText} 元`}
          >
            <span className="currency" aria-hidden="true">
              ¥
            </span>
            <span aria-hidden="true">
              <RollingNumber text={moneyText} />
            </span>
          </div>
          <span className="amount-total">
            日薪 ¥{formatMoney(stats.salary)} · 时薪 ¥{formatMoney(stats.hourly)}
          </span>
        </section>

        <section className="progress">
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${percent}%` }}
            ></div>
          </div>
          <div className="progress-meta">
            <span>{startTime || '--:--'}</span>
            <span>{percent.toFixed(1)}%</span>
            <span>{endTime || '--:--'}</span>
          </div>
        </section>

        <section className="stats">
          <div>
            <span>每秒进账</span>
            <strong>¥{stats.perSecond.toFixed(4)}</strong>
          </div>
          <div>
            <span>每分钟进账</span>
            <strong>¥{(stats.perSecond * 60).toFixed(2)}</strong>
          </div>
          <div>
            <span>已工作时长</span>
            <strong>{formatDuration(stats.elapsed)}</strong>
          </div>
          <div>
            <span>距离下班</span>
            <strong>{formatDuration(stats.duration - stats.elapsed)}</strong>
          </div>
        </section>

        {showSettings && (
          <section className="form">
            <label>
              <span>日薪（元）</span>
              <input
                type="number"
                min={0}
                step={50}
                value={dailySalary}
                onChange={(event) => setDailySalary(Number(event.target.value))}
              />
            </label>
            <label>
              <span>上班时间</span>
              <input
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </label>
            <label>
              <span>下班时间</span>
              <input
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
              />
            </label>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
